import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"

const windows = process.platform === "win32"

function linkDir(target: string, path: string) {
  symlinkSync(target, path, windows ? "junction" : "dir")
}

function fixture(t: TestContext) {
  const home = mkdtempSync(join(realpathSync(tmpdir()), "bookmarks-"))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const directory = join(home, ".config/zana")
  const env: NodeJS.ProcessEnv = { HOME: home, PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file" }
  if (windows) {
    env.USERPROFILE = home
    env.SystemRoot = process.env.SystemRoot
    env.ComSpec = process.env.ComSpec
    env.PATHEXT = process.env.PATHEXT
    env.TEMP = home
    env.TMP = home
    env.APPDATA = join(home, "AppData/Roaming")
    env.LOCALAPPDATA = join(home, "AppData/Local")
  }
  function run(args: string[], input = "", expected = 0) {
    const helper = join(import.meta.dirname, "../skills/zana/scripts/repos.mts")
    const result = spawnSync(process.execPath, [helper, ...args], {
      cwd: home, env, input, encoding: "utf8", timeout: 5000,
    })
    assert.equal(result.status, expected, result.stderr)
    if (expected !== 0) {
      assert.equal(result.stdout, "")
      assert.doesNotMatch(result.stderr, /sensitive|at file:|MODULE_NOT_FOUND|Use: node/)
      return
    }
    assert.equal(result.stderr, "")
    if (args[0] === "resolve") return result.stdout
    return JSON.parse(result.stdout)
  }
  const git = (...args: string[]) => execFileSync("git", args, { cwd: home, env, encoding: "utf8" })
  return { home, env, directory, file: join(directory, "repos.json"), run, git }
}

const github = "git@github.com:sample/app.git"
const azure = "https://dev.azure.com/sample/R%20D/_git/app"

test("Git discovery ignores the caller's ceiling and distinguishes a failed lookup from a nonrepository", t => {
  const { home, env, git, run } = fixture(t)
  const path = join(home, "app")
  const src = join(path, "src")
  git("init", "-q", path)
  git("init", "--bare", "-q", "bare")
  mkdirSync(src)
  run(["bind", "App", path])
  Object.assign(env, { GIT_CEILING_DIRECTORIES: path })
  assert.deepEqual(run(["projects", home, "bare", src]), [{ name: "App", path, matches: [2] }])
  writeFileSync(join(src, ".git"), "gitdir: missing\n")
  run(["projects", src], "", 1)
  run(["projects", join(home, "gone")], "", 1)
})

test("bind follows filesystem components instead of collapsing an invalid path to the current repo", t => {
  const { home, file, git, run } = fixture(t)
  git("init", "-q", ".")
  git("init", "-q", "other")
  mkdirSync(join(home, "other/src"))
  linkDir(join(home, "other/src"), join(home, "link"))
  for (const target of ["", "missing/.."]) {
    run(["bind", "App", target], "", 1)
    assert.ok(!existsSync(file))
  }
  run(["bind", "App", "link/.."])
  assert.equal(run(["resolve", "App"]), `${join(home, "other")}\n`)
})

test("one bookmark resolves the checkout and identifies its linked worktrees, not nested repositories", t => {
  const { home, git, file, run } = fixture(t)
  const root = join(home, "my app")
  const linked = join(home, "linked")
  const nested = join(root, "nested")
  git("init", "-q", "-b", "main", root)
  git("-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-qm", "base")
  git("-C", root, "worktree", "add", "-qb", "topic", linked)
  git("init", "-q", nested)
  mkdirSync(join(linked, "src"))
  linkDir(root, join(home, "alias"))
  run(["bind", "Sample", "alias"])
  assert.deepEqual(run(["list"]), [{ name: "Sample", path: root }])
  assert.equal(run(["resolve", "sample"]), `${root}\n`)
  assert.deepEqual(run(["projects", root, nested, home, join(linked, "src"), linked]), [
    { name: "Sample", path: root, matches: [0, 3, 4] },
  ])
  const saved = readFileSync(file)
  run(["bind", "Sample", root])
  run(["bind", "other", linked], "", 1)
  run(["bind", "sample", nested], "", 1)
  assert.deepEqual(readFileSync(file), saved)
  renameSync(root, join(home, "moved"))
  run(["resolve", "sample"], "", 1)
  assert.deepEqual(run(["projects"]), [])
})

test("only checkout roots can be bound, and stale targets stay out of navigation", t => {
  const { home, git, run, file } = fixture(t)
  git("init", "--bare", "-q", "bare")
  git("init", "-q", "app")
  mkdirSync(join(home, "app/src"))
  mkdirSync(join(home, "folder"))
  for (const path of ["absent", "bare", "folder", "app/src", "app/.git"]) {
    run(["bind", "App", path], "", 1)
    assert.ok(!existsSync(file))
  }
  run(["bind", "App", "app"])
  rmSync(join(home, "app/.git"), { recursive: true, force: true })
  run(["resolve", "App"], "", 1)
  assert.deepEqual(run(["projects"]), [])
  assert.equal(run(["list"]).length, 1)
})

test("binding a URL bookmark requires the right remote and rechecks identity before navigation", t => {
  const { home, git, run, file } = fixture(t)
  const path = join(home, "app")
  git("init", "-q", path)
  git("-C", path, "remote", "add", "origin", github)
  git("-C", path, "remote", "add", "another", azure)
  run(["add", "Sample"], github)
  run(["resolve", "Sample"], "", 1)
  assert.deepEqual(run(["projects"]), [])
  const saved = readFileSync(file)
  run(["bind", "Sample", path], "", 1)
  run(["bind", "Sample", path, "another"], "", 1)
  run(["bind", "Other", path, "origin"], "", 1)
  assert.deepEqual(readFileSync(file), saved)
  run(["bind", "Sample", path, "origin"])
  run(["add", "Sample"], github)
  assert.deepEqual(run(["list"]), [{ name: "Sample", url: github, path, remote: "origin" }])
  assert.deepEqual(run(["projects"]), [{ name: "Sample", path, matches: [] }])
  assert.equal(run(["resolve", "SAMPLE"]), `${path}\n`)
  git("-C", path, "config", "url.https://github.com/mirror/app.insteadOf", github)
  run(["resolve", "Sample"], "", 1)
  assert.deepEqual(run(["projects"]), [])
  git("-C", path, "remote", "set-url", "origin", azure)
  run(["resolve", "Sample"], "", 1)
})

test("automatic single-remote binding and malformed catalog entries cannot bypass URL checks", t => {
  const { home, git, run, file } = fixture(t)
  const path = join(home, "app")
  git("init", "-q", path)
  git("-C", path, "remote", "add", "origin", github)
  run(["bind", "App", path])
  assert.deepEqual(run(["list"]), [{ name: "App", url: github, path, remote: "origin" }])
  for (const bad of [
    JSON.stringify({ name: "App", path, url: github }),
    JSON.stringify({ name: "App", path: "relative" }),
    JSON.stringify({ name: "App", path, extra: 1 }),
    `{"name":"App","path":"sensitive","p\\u0061th":${JSON.stringify(path)}}`,
  ]) {
    writeFileSync(file, `[${bad}]`)
    run(["list"], "", 1)
    run(["bind", "Other", path], "", 1)
    assert.equal(readFileSync(file, "utf8"), `[${bad}]`)
  }
})

test("a checkout must match its configured URLs even if Git rewrites both to one mirror", t => {
  const { home, env, directory, run } = fixture(t)
  const checkout = join(home, "my app")
  mkdirSync(checkout)
  const git = (...args: string[]) => execFileSync("git", args, { cwd: checkout, env, encoding: "utf8" }).trim()
  git("init", "-q")
  git("remote", "add", "origin", github)
  const remote = ["remote", checkout, "origin"]
  assert.deepEqual(run(remote), run(["inspect"], github))

  const mirror = "https://github.com/mirror/app"
  git("config", `url.${mirror}.insteadOf`, github)
  assert.equal(git("remote", "get-url", "origin"), mirror)
  assert.equal(git("remote", "get-url", "--push", "origin"), mirror)
  run(remote, "", 1)

  git("remote", "set-url", "origin", mirror)
  git("remote", "set-url", "--push", "origin", github)
  run(remote, "", 1)
  git("remote", "set-url", "--push", "origin", mirror)
  assert.equal(run(remote).url, mirror)
  git("remote", "set-url", "--add", "origin", azure)
  run(remote, "", 1)
  git("config", "--replace-all", "remote.origin.url", "https://user:sensitive@github.com/sample/app")
  run(remote, "", 1)
  assert.equal(existsSync(directory), false)
})

test("inspect resolves each provider without creating bookmarks", t => {
  const { directory, run } = fixture(t)
  for (const url of [github, "https://github.com/sample/app", "ssh://git@github.com/sample/app.git"]) {
    assert.deepEqual(run(["inspect"], `${url}\n`), { provider: "github", owner: "sample", repo: "app", url })
  }
  for (const url of [azure, "https://sample.visualstudio.com/R%20D/_git/app", "git@ssh.dev.azure.com:v3/sample/R%20D/app"]) {
    assert.deepEqual(run(["inspect"], url), {
      provider: "azure-devops", organization: "sample", project: "R D", repo: "app", url,
    })
  }
  assert.equal(existsSync(directory), false)
})

test("ambiguous and unsafe origins fail without disclosing the input", t => {
  const { run } = fixture(t)
  for (const input of [
    "", "https://github.com/sample", "https://github.com.invalid/sample/app",
    "https://user:sensitive@github.com/sample/app", `${github}?sensitive`, `${azure}#sensitive`,
    `${github}\n${azure}`, "https://dev.azure.com/x/%2e%2e/_git/sample",
    "https://dev.azure.com/x/test/_git/app%2Fother", "git@ssh.dev.azure.com:v3/x/test/%0Asensitive",
  ]) run(["inspect"], input, 1)
})

test("web pages and collection-only URLs cannot become bookmarks", t => {
  const { run } = fixture(t)
  for (const url of [
    "https://github.com/orgs/sample", "https://github.com/topics/app",
    "https://sample.visualstudio.com/DefaultCollection/_git/app",
  ]) {
    run(["inspect"], url, 1)
    run(["add", "App"], url, 1)
  }
  assert.deepEqual(run(["list"]), [])
  assert.equal(run(["inspect"], "https://sample.visualstudio.com/DefaultCollection/R%20D/_git/app").project, "R D")
})

test("same repo name on different providers, exact retries and conflicting aliases", t => {
  const { file, run } = fixture(t)
  assert.deepEqual(run(["list"]), [])
  assert.equal(existsSync(file), false)
  run(["add", "App"], github)
  run(["add", "Other app"], azure)
  const saved = readFileSync(file)
  assert.deepEqual(run(["list"]), [{ name: "App", url: github }, { name: "Other app", url: azure }])
  if (!windows) assert.equal(lstatSync(file).mode & 0o777, 0o600)
  run(["add", "App"], github)
  run(["add", "app"], "https://github.com/sample/another", 1)
  run(["add", "Another"], "https://github.com/Sample/app", 1)
  run(["add", "Other"], "git@ssh.dev.azure.com:v3/sample/R%20D/app", 1)
  run(["add", "Bad"], "https://sensitive@github.com/sample/app", 1)
  assert.deepEqual(readFileSync(file), saved)
})

test("a competing writer or invalid catalog stops a save without losing data", t => {
  const { file, run } = fixture(t)
  run(["add", "App"], github)
  const saved = readFileSync(file)
  writeFileSync(`${file}.pending`, "other writer")
  run(["add", "Other"], azure, 1)
  assert.equal(readFileSync(`${file}.pending`, "utf8"), "other writer")
  assert.deepEqual(readFileSync(file), saved)
  rmSync(`${file}.pending`)
  for (const invalid of ["[", "{}", '[{"name":"Bad","url":"sensitive"}]']) {
    writeFileSync(file, invalid)
    run(["list"], "", 1)
    run(["add", "Other"], azure, 1)
    assert.equal(readFileSync(file, "utf8"), invalid)
  }
})

test("a linked catalog never redirects a read or write", t => {
  const { directory, file, run } = fixture(t)
  mkdirSync(directory, { recursive: true })
  writeFileSync(`${file}.elsewhere`, "[]")
  if (windows) linkSync(`${file}.elsewhere`, file)
  else symlinkSync(`${file}.elsewhere`, file)
  run(["list"], "", 1)
  run(["add", "App"], github, 1)
  if (windows) assert.equal(lstatSync(file).nlink, 2)
  else assert.ok(lstatSync(file).isSymbolicLink())
  assert.equal(readFileSync(`${file}.elsewhere`, "utf8"), "[]")
})

test("a duplicate JSON member cannot silently replace an earlier bookmark URL", t => {
  const { directory, file, run } = fixture(t)
  mkdirSync(directory, { recursive: true })
  const damaged = `[{"name":"App","url":"${github}","u\\u0072l":"${azure}"}]`
  writeFileSync(file, damaged)
  run(["add", "New"], "https://github.com/sample/new", 1)
  assert.equal(readFileSync(file, "utf8"), damaged)
  run(["list"], "", 1)
})
