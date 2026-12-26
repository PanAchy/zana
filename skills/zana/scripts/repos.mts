import { spawnSync } from "node:child_process"
import {
  closeSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { dirname, isAbsolute, join, parse, sep } from "node:path"
import { isDeepStrictEqual } from "node:util"

type Repository =
  | { provider: "github"; owner: string; repo: string; url: string }
  | { provider: "azure-devops"; organization: string; project: string; repo: string; url: string }

class InputError extends Error {}
class OutsideWorktree extends InputError {}

type Bound = { name: string; path: string } | { name: string; path: string; remote: string; url: string }
type Bookmark = { name: string; url: string } | Bound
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

function gitIn(folder: string) {
  const env: NodeJS.ProcessEnv = { ...process.env, LC_ALL: "C" }
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_CEILING_DIRECTORIES", "GIT_DISCOVERY_ACROSS_FILESYSTEM"]) {
    delete env[key]
  }
  return (args: string[], fallback?: string) => {
    const result = spawnSync("git", args, { cwd: folder, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    if (fallback && result.status === 1 && !result.stdout && !result.stderr) return fallback
    // Git also exits 128 for unreadable or broken checkouts. Only a definite miss is safe to skip.
    if (args[0] === "rev-parse" && result.status === 128 && (
      result.stderr === "fatal: not a git repository (or any of the parent directories): .git\n" ||
      result.stderr.startsWith("fatal: not a git repository (or any parent up to mount point ") ||
      result.stderr === "fatal: this operation must be run in a work tree\n"
    )) throw new OutsideWorktree("Expected a Git working tree.")
    if (result.status !== 0) throw new InputError("Check the Git checkout and its remote configuration.")
    return result.stdout.replace(/\n$/, "")
  }
}

function inspectRemote(folder: string, remote: string): Repository {
  const invalid = new InputError("Check the remote's configured and effective fetch and push URLs.")
  const git = gitIn(folder)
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

function checkout(folder: string) {
  const [root, common, ...extra] = gitIn(folder)([
    "rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir",
  ]).split("\n")
  if (!root || !common || extra.length || !isAbsolute(root) || !isAbsolute(common)) {
    throw new InputError("Expected a Git working tree.")
  }
  return { root: realpathSync(root), common: realpathSync(common) }
}

function commonDirectory(folder: string) {
  try {
    return checkout(folder).common
  } catch (error) {
    if (error instanceof OutsideWorktree) return undefined
    throw error
  }
}

// Resolve one component at a time, as POSIX realpath does. Windows collapses "missing/.."
// lexically before resolving, which would accept a path that does not exist.
function realPath(folder: string): string {
  const absolute = isAbsolute(folder) ? folder : `${process.cwd()}${sep}${folder}`
  const { root } = parse(absolute)
  const separator = process.platform === "win32" ? /[\\/]+/ : /\/+/
  let current = realpathSync.native(root)
  for (const part of absolute.slice(root.length).split(separator)) {
    if (!part || part === ".") continue
    if (part === "..") {
      current = dirname(current)
      continue
    }
    const next = join(current, part)
    lstatSync(next)
    current = realpathSync.native(next)
  }
  return current
}

function binding(name: string, folder: string, remote?: string): { entry: Bound; common: string } {
  if (!folder) throw new InputError("Provide a Git checkout root.")
  const path = realPath(folder)
  const { root, common } = checkout(path)
  if (path !== root) throw new InputError("Bookmark the root of a Git checkout.")
  const remotes = gitIn(path)(["remote"]).split("\n").filter(Boolean)
  if (remote === undefined && !remotes.length) return { entry: { name, path }, common }
  if (remote === undefined && remotes.length === 1) remote = remotes[0]
  if (!remote || !remotes.includes(remote)) throw new InputError("Choose one of this checkout's Git remotes.")
  return { entry: { name, path, remote, url: inspectRemote(path, remote).url }, common }
}

function verified(entry: Bound) {
  const actual = binding(entry.name, entry.path, "remote" in entry ? entry.remote : undefined)
  if (!isDeepStrictEqual(actual.entry, entry)) throw new InputError("The bookmarked checkout or remote changed.")
  return actual.common
}

function bookmark(item: unknown): Bookmark {
  const invalid = new InputError("Expected a repository bookmark with a name and URL or checkout.")
  if (typeof item !== "object" || !item || !("name" in item)) throw invalid
  const { name } = item
  if (typeof name !== "string" || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(name) || name !== name.trim()) {
    throw new InputError("Use a bookmark name starting with a letter or number, without surrounding spaces.")
  }
  const size = Object.keys(item).length
  if (size === 2 && "url" in item && typeof item.url === "string") return { name, url: item.url }
  if (!("path" in item) || typeof item.path !== "string" || !isAbsolute(item.path) || /[\0\r\n]/.test(item.path)) throw invalid
  const path = item.path
  if (size === 2) return { name, path }
  if (size !== 4 || !("url" in item) || typeof item.url !== "string" ||
      !("remote" in item) || typeof item.remote !== "string" || !item.remote || /[\0\r\n]/.test(item.remote)) throw invalid
  return { name, path, remote: item.remote, url: item.url }
}

function validate(data: unknown): Bookmark[] {
  if (!Array.isArray(data)) throw new InputError("Expected a list of repository bookmarks.")
  const names = new Set<string>()
  const projects = new Set<string>()
  const paths = new Set<string>()
  const duplicate = new InputError("That bookmark name or repository is already in use. Check the list first.")
  const entries = data.map(bookmark)
  for (const entry of entries) {
    const name = entry.name.toLowerCase()
    if (names.has(name)) throw duplicate
    names.add(name)
    if ("path" in entry) {
      if (paths.has(entry.path)) throw duplicate
      paths.add(entry.path)
    }
    if (!("url" in entry)) continue
    const repo = inspect(entry.url)
    const key = repo.provider === "github"
      ? `github/${repo.owner}/${repo.repo}`
      : `ado/${repo.organization}/${repo.project}/${repo.repo}`
    if (projects.has(key.toLowerCase())) throw duplicate
    projects.add(key.toLowerCase())
  }
  return entries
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
  // Count JSON keys, skipping quoted values: JSON.parse collapses repeated members.
  const members = raw.match(/"(?:[^"\\]|\\.)*"\s*:?/g)?.filter(token => token.endsWith(":")).length ?? 0
  if (members !== entries.reduce((sum, entry) => sum + Object.keys(entry).length, 0)) {
    throw new InputError("Duplicate bookmark fields. Repair the catalog before saving.")
  }
  return entries
}

function save(entry: Bookmark, common?: string): void {
  validate([entry])
  checkDirectories()
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  // The exclusive scratch file also serializes writers. Read only after acquiring it.
  const pending = `${file}.pending`
  const fd = openSync(pending, "wx", 0o600)
  let published = false
  try {
    const prior = list()
    const index = prior.findIndex(item => item.name === entry.name)
    const same = prior[index]
    if (isDeepStrictEqual(same, entry)) return
    if (common && prior.some(item => "path" in item && lstatSync(item.path, { throwIfNoEntry: false }) &&
        commonDirectory(item.path) === common)) {
      throw new InputError("This repository already has a bookmark.")
    }
    if (same && "url" in same && "url" in entry && same.url === entry.url && !("path" in entry)) return
    if (same && !("path" in same) && "url" in entry && same.url === entry.url) prior[index] = entry
    else prior.push(entry)
    const next = validate(prior)
    writeFileSync(fd, `${JSON.stringify(next, null, 2)}\n`, { flush: true })
    renameSync(pending, file)
    published = true
  } finally {
    closeSync(fd)
    if (!published) unlinkSync(pending)
  }
}

function projects(folders: string[]) {
  const matches = new Map<string, number[]>()
  for (const [index, folder] of folders.entries()) {
    const common = commonDirectory(folder)
    if (!common) continue
    const indices = matches.get(common) ?? []
    indices.push(index)
    matches.set(common, indices)
  }
  return list().flatMap(entry => {
    if (!("path" in entry)) return []
    try {
      return [{ name: entry.name, path: entry.path, matches: matches.get(verified(entry)) ?? [] }]
    } catch {
      return []
    }
  })
}

function main([command, ...args]: string[]) {
  if (command === "list" && !args.length) return list()
  if (command === "bind" && (args.length === 2 || args.length === 3)) {
    const { entry, common } = binding(args[0]!, args[1]!, args[2])
    save(entry, common)
    return entry
  }
  if (command === "projects") return projects(args)
  if (command === "resolve" && args.length === 1) {
    const entry = list().find(item => item.name.toLowerCase() === args[0]!.toLowerCase())
    if (!entry || !("path" in entry)) throw new InputError("No local checkout for that bookmark.")
    verified(entry)
    return entry.path
  }
  if (command === "remote" && args.length === 2) return inspectRemote(args[0]!, args[1]!)
  if ((command === "inspect" && !args.length) || (command === "add" && args.length === 1)) {
    const url = readFileSync(0, "utf8").replace(/\r?\n$/, "")
    const repo = inspect(url)
    if (command === "add") save({ name: args[0]!, url })
    return repo
  }
  throw new InputError("Use: node repos.mts inspect | remote FOLDER NAME | add NAME | list | bind NAME ROOT [REMOTE] | resolve NAME | projects [CWD ...]")
}

try {
  const result = main(process.argv.slice(2))
  console.log(typeof result === "string" ? result : JSON.stringify(result))
} catch (error) {
  console.error(error instanceof InputError ? error.message : "Check the local catalog, its permissions and any pending save.")
  process.exitCode = 1
}
