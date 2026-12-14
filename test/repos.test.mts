import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"

function fixture(t: TestContext) {
  const home = mkdtempSync(join(tmpdir(), "bookmarks-"))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const directory = join(home, ".config/zana")
  const env = { HOME: home, PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file" }
  function run(args: string[], input = "", expected = 0) {
    const helper = join(import.meta.dirname, "../skills/zana-repos/scripts/repos.mts")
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
    return JSON.parse(result.stdout)
  }
  return { home, env, directory, file: join(directory, "repos.json"), run }
}

const github = "git@github.com:sample/app.git"
const azure = "https://dev.azure.com/sample/R%20D/_git/app"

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
  assert.equal(lstatSync(file).mode & 0o777, 0o600)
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
  symlinkSync(`${file}.elsewhere`, file)
  run(["list"], "", 1)
  run(["add", "App"], github, 1)
  assert.ok(lstatSync(file).isSymbolicLink())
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
