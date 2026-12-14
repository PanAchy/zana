import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync,
  symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

test("preview is inert and rerunning the starter preserves local preferences", (t) => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "zana-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const home = join(root, "home")
  const project = join(root, "starter")
  mkdirSync(home)
  mkdirSync(project)
  for (const item of ["mise.toml", "defaults"]) {
    const source = join(import.meta.dirname, "..", item)
    assert.ok(existsSync(source), `missing starter ${item}`)
    cpSync(source, join(project, item), { recursive: true })
  }
  const file = (path: string) => join(home, path)
  const run = (cwd: string, command: string, ...args: string[]) => execFileSync(command, args, {
    cwd, encoding: "utf8", timeout: 30_000, stdio: ["ignore", "pipe", "pipe"],
    env: {
      PATH: process.env.PATH, HOME: home, TMPDIR: root, MISE_OFFLINE: "1",
      GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file",
      XDG_CONFIG_HOME: file(".config"), XDG_CACHE_HOME: file(".cache"),
      XDG_STATE_HOME: file(".local/state"), XDG_DATA_HOME: file(".local/share"),
    },
  })
  run(project, "mise", "trust", "mise.toml")
  const seed = (...args: string[]) => run(project, "mise", "bootstrap", "--only", "dotfiles", ...args)
  const targets = [
    ".zprofile", ".zshrc", ".config/starship.toml", ".config/git/ignore",
    ".config/opencode/cli.json", ".config/mise/config.toml",
  ]
  const rex = file(".config/rex/init.lua")
  seed("--dry-run")
  assert.ok(!existsSync(rex) && targets.every(path => !existsSync(file(path))))
  seed()
  for (const path of targets) assert.ok(lstatSync(file(path)).isFile(), path)
  assert.equal(existsSync(rex), process.platform === "darwin")
  const [global] = JSON.parse(run(home, "mise", "config", "ls", "--json"))
  assert.equal(global.path, file(".config/mise/config.toml"))
  assert.deepEqual(global.tools.sort(), ["bun", "fzf", "lsd", "node", "opencode", "pnpm", "python", "starship", "uv"])
  run(home, "mise", "bootstrap", "--dry-run", "--skip", "packages,tools")

  writeFileSync(file(".zshrc"), "local edit\n")
  rmSync(file(".zprofile"))
  writeFileSync(file("mine"), "private\n")
  symlinkSync("mine", file(".zprofile"))
  seed()
  assert.equal(readFileSync(file(".zshrc"), "utf8"), "local edit\n")
  assert.ok(lstatSync(file(".zprofile")).isSymbolicLink())
  assert.equal(readFileSync(file("mine"), "utf8"), "private\n")
  for (const path of ["repos", ".config/zana", ".config/opencode/opencode.json"]) {
    assert.ok(!existsSync(file(path)), path)
  }
  const history = file(".local/state/mise/history/repo.git")
  if (existsSync(history)) {
    assert.equal(run(home, "git", "--git-dir", history, "remote"), "")
    assert.equal(run(home, "git", "--git-dir", history, "rev-list", "--all", "--count").trim(), "0")
  }
})
