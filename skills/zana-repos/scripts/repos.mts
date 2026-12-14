import { spawnSync } from "node:child_process"
import {
  closeSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

type Repository =
  | { provider: "github"; owner: string; repo: string; url: string }
  | { provider: "azure-devops"; organization: string; project: string; repo: string; url: string }

class InputError extends Error {}

type Bookmark = { name: string; url: string }
const config = join(homedir(), ".config")
const directory = join(config, "zana")
const file = join(directory, "repos.json")
const githubPages = new Set([
  "account", "apps", "collections", "enterprises", "explore", "features", "issues",
  "login", "marketplace", "notifications", "organizations", "orgs", "pulls",
  "search", "settings", "sponsors", "topics", "users",
])

function inspect(url: string): Repository {
  const invalid = new InputError("Provide one credential-free GitHub or Azure DevOps clone URL on stdin.")
  if (/[\s?#\\]/u.test(url)) throw invalid

  const github = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w-]+)\/([\w.-]+)\/?$/i.exec(url)
  if (github) {
    const owner = github[1]!
    const repo = github[2]!.replace(/\.git$/, "")
    if (githubPages.has(owner.toLowerCase())) throw invalid
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(owner) || !repo || repo === "." || repo === "..") throw invalid
    return { provider: "github", owner, repo, url }
  }

  const azure =
    /^https:\/\/dev\.azure\.com\/([^/]+)\/([^/]+)\/_git\/([^/]+)\/?$/i.exec(url) ??
    /^https:\/\/([^.]+)\.visualstudio\.com\/(?:DefaultCollection\/)?(?!DefaultCollection\/)([^/]+)\/_git\/([^/]+)\/?$/i.exec(url) ??
    /^(?:git@ssh\.dev\.azure\.com:|ssh:\/\/git@ssh\.dev\.azure\.com\/)v3\/([^/]+)\/([^/]+)\/([^/]+)\/?$/i.exec(url)
  if (!azure) throw invalid
  const organization = azure[1]!
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(organization)) throw invalid
  function segment(value: string) {
    if (!/^(?:[\w.-]|%20)+$/.test(value)) throw invalid
    const part = decodeURIComponent(value)
    if (part !== part.trim() || part === "." || part === "..") throw invalid
    return part
  }
  return { provider: "azure-devops", organization, project: segment(azure[2]!), repo: segment(azure[3]!), url }
}

function inspectRemote(folder: string, remote: string): Repository {
  const invalid = new InputError("Check the remote's configured and effective fetch and push URLs.")
  function git(args: string[], fallback?: string) {
    const result = spawnSync("git", args, { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    if (fallback && result.status === 1 && !result.stdout && !result.stderr) return fallback
    if (result.status !== 0) throw invalid
    return result.stdout.replace(/\n$/, "")
  }

  // get-url expands rewrites, so even matching fetch and push URLs can hide a redirect.
  const url = git(["config", "--get-all", `remote.${remote}.url`])
  const repo = inspect(url)
  const push = git(["config", "--get-all", `remote.${remote}.pushurl`], url)
  if (push !== url ||
    git(["remote", "get-url", "--all", "--", remote]) !== url ||
    git(["remote", "get-url", "--push", "--all", "--", remote]) !== url) {
    throw invalid
  }
  return repo
}

function validate(data: unknown): Bookmark[] {
  const invalid = new InputError("Expected a list of local bookmarks with a name and clone URL.")
  if (!Array.isArray(data)) throw invalid
  const names = new Set<string>()
  const projects = new Set<string>()
  return data.map((item: unknown) => {
    if (typeof item !== "object" || !item || !("name" in item) || !("url" in item) || Object.keys(item).length !== 2) {
      throw invalid
    }
    const { name, url } = item
    if (typeof name !== "string" || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(name) || name !== name.trim()) {
      throw new InputError("Use a bookmark name starting with a letter or number, without surrounding spaces.")
    }
    if (typeof url !== "string") throw invalid
    const repo = inspect(url)
    const key = repo.provider === "github"
      ? `github/${repo.owner}/${repo.repo}`
      : `ado/${repo.organization}/${repo.project}/${repo.repo}`
    if (names.has(name.toLowerCase()) || projects.has(key.toLowerCase())) {
      throw new InputError("That bookmark name or repository is already in use. Check the list first.")
    }
    names.add(name.toLowerCase())
    projects.add(key.toLowerCase())
    return { name, url }
  })
}

function checkDirectories() {
  for (const path of [config, directory]) {
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (stat && !stat.isDirectory()) throw new InputError("Bookmark directories must be real directories.")
  }
}

function list(): Bookmark[] {
  checkDirectories()
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return []
  if (!stat.isFile() || stat.nlink !== 1) throw new InputError("Expected an unlinked regular bookmark file.")
  const raw = readFileSync(file, "utf8")
  const entries = validate(JSON.parse(raw))
  // JSON.parse collapses repeated keys. In this flat schema only keys can end in `":`.
  if ((raw.match(/"\s*:/g)?.length ?? 0) !== entries.length * 2) {
    throw new InputError("Duplicate bookmark fields. Repair the catalog before saving.")
  }
  return entries
}

function add(name: string, url: string): void {
  validate([{ name, url }])
  checkDirectories()
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  // The exclusive scratch file also serializes writers. Read only after acquiring it.
  const pending = `${file}.pending`
  const fd = openSync(pending, "wx", 0o600)
  let published = false
  try {
    const prior = list()
    if (prior.some(item => item.name === name && item.url === url)) return
    const next = validate([...prior, { name, url }])
    writeFileSync(fd, `${JSON.stringify(next, null, 2)}\n`, { flush: true })
    renameSync(pending, file)
    published = true
  } finally {
    closeSync(fd)
    if (!published) unlinkSync(pending)
  }
}

function main([command, ...args]: string[]) {
  if (command === "list" && !args.length) return list()
  if (command === "remote" && args.length === 2) return inspectRemote(args[0]!, args[1]!)
  if ((command === "inspect" && !args.length) || (command === "add" && args.length === 1)) {
    const url = readFileSync(0, "utf8").replace(/\r?\n$/, "")
    const repo = inspect(url)
    if (command === "add") add(args[0]!, url)
    return repo
  }
  throw new InputError("Use: node repos.mts inspect | remote FOLDER NAME | add NAME | list")
}

try {
  console.log(JSON.stringify(main(process.argv.slice(2))))
} catch (error) {
  console.error(error instanceof InputError ? error.message : "Check the local catalog, its permissions and any pending save.")
  process.exitCode = 1
}
