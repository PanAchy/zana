import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync,
  symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"

function fixture(t: TestContext) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "zana-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const home = join(root, "home")
  const project = join(root, "starter checkout")
  mkdirSync(home)
  mkdirSync(project)
  for (const item of ["mise.toml", "defaults", "skills"]) {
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
  const link = (...args: string[]) =>
    run(project, "mise", "run", "--skip-tools", "--no-deps", ...args, "link-skills")
  return { home, project, file, run, link }
}

test("preview is inert and rerunning the starter preserves local preferences", (t) => {
  const { home, project, file, run } = fixture(t)
  const seed = (...args: string[]) => run(project, "mise", "bootstrap", "--only", "dotfiles", ...args)
  const targets = [
    ".zprofile", ".zshrc", ".bash_profile", ".bashrc", ".config/starship.toml",
    ".config/git/ignore", ".config/git/config", ".config/opencode/cli.json",
    ".config/mise/config.toml", ".config/rex/init.lua",
  ]
  seed("--dry-run")
  assert.ok(targets.every(path => !existsSync(file(path))))
  seed()
  for (const path of targets) assert.ok(lstatSync(file(path)).isFile(), path)
  assert.equal(existsSync(file(".config/zana/snippets/macos-profile.zsh")), process.platform === "darwin")
  assert.equal(existsSync(file(".config/zana/snippets/flyline.bash")), process.platform === "linux")
  const [global] = JSON.parse(run(home, "mise", "config", "ls", "--json"))
  assert.equal(global.path, file(".config/mise/config.toml"))
  assert.deepEqual(global.tools.sort(), [
    "aqua:pnpm/pnpm", "bun", "fzf", "gh", "lsd", "node",
    "npm:@anthropic-ai/claude-code", "npm:@earendil-works/pi-coding-agent",
    "npm:@jmrp.io/libgen-mcp", "npm:@openai/codex", "npm:opencode-drive",
    "npm:wrangler", "opencode", "python", "ruff", "starship", "uv",
  ])
  const globalConfig = readFileSync(file(".config/mise/config.toml"), "utf8")
  for (const pkg of ["git-lfs", "zsh", "zsh-autosuggestions", "zsh-syntax-highlighting"]) {
    assert.match(globalConfig, new RegExp(`"apt:${pkg}"`), `apt:${pkg}`)
    assert.match(globalConfig, new RegExp(`"pacman:${pkg}"`), `pacman:${pkg}`)
  }
  assert.match(globalConfig, /"aur:flyline"/, "aur:flyline")
  run(home, "mise", "bootstrap", "--dry-run", "--skip", "packages,tools")

  writeFileSync(file(".zshrc"), "local edit\n")
  writeFileSync(file(".config/rex/init.lua"), "-- local action\n")
  rmSync(file(".zprofile"))
  writeFileSync(file("mine"), "private\n")
  symlinkSync("mine", file(".zprofile"))
  seed()
  assert.equal(readFileSync(file(".zshrc"), "utf8"), "local edit\n")
  assert.equal(readFileSync(file(".config/rex/init.lua"), "utf8"), "-- local action\n")
  assert.ok(lstatSync(file(".zprofile")).isSymbolicLink())
  assert.equal(readFileSync(file("mine"), "utf8"), "private\n")
  for (const path of ["repos", ".config/zana/repos.json", ".config/opencode/opencode.json"]) {
    assert.ok(!existsSync(file(path)), path)
  }
  const history = file(".local/state/mise/history/repo.git")
  if (existsSync(history)) {
    assert.equal(run(home, "git", "--git-dir", history, "remote"), "")
    assert.equal(run(home, "git", "--git-dir", history, "rev-list", "--all", "--count").trim(), "0")
  }
})

test("new skill directories link on rerun without seeding preferences or touching local skills", t => {
  const { project, file, run, link } = fixture(t)
  const other = file("another project")
  mkdirSync(other)
  writeFileSync(file(".zshrc"), "local\n")
  link("--dry-run")
  assert.ok(!existsSync(file(".agents")))
  link()
  const skills = file(".agents/skills")
  const lock = file(".agents/.skill-lock.json")
  writeFileSync(lock, "mine")
  writeFileSync(join(skills, "other.md"), "mine")
  const extra = join(project, "skills/extra")
  mkdirSync(extra)
  writeFileSync(join(extra, "SKILL.md"), "# Extra\n")
  link()
  for (const id of ["extra", "zana"]) {
    const target = join(skills, id)
    assert.ok(lstatSync(target).isSymbolicLink())
    assert.equal(realpathSync(join(target, "SKILL.md")), join(project, "skills", id, "SKILL.md"))
  }
  const old = join(project, "skills/zana-setup")
  symlinkSync(old, join(skills, "zana-setup"))
  link()
  const helper = join(skills, "zana/scripts/repos.mts")
  assert.deepEqual(JSON.parse(run(other, process.execPath, helper, "list")), [])
  assert.equal(readlinkSync(join(skills, "zana-setup")), old)
  assert.equal(readFileSync(lock, "utf8"), "mine")
  assert.equal(readFileSync(join(skills, "other.md"), "utf8"), "mine")
  assert.equal(readFileSync(file(".zshrc"), "utf8"), "local\n")
  assert.ok(!existsSync(file(".config/mise/config.toml")))
  assert.ok(!existsSync(file(".zprofile")))
})

test("a late conflict or linked parent stops the whole batch before writing", t => {
  const { project, file, link } = fixture(t)
  const extra = join(project, "skills/extra")
  mkdirSync(extra)
  writeFileSync(join(extra, "SKILL.md"), "# Extra\n")
  const parent = file(".agents/skills")
  const first = join(parent, "extra")
  const second = join(parent, "zana")
  mkdirSync(file("elsewhere"))
  symlinkSync("elsewhere", file(".agents"))
  assert.throws(() => link())
  assert.ok(!existsSync(file("elsewhere/skills")))
  rmSync(file(".agents"))
  mkdirSync(parent, { recursive: true })
  writeFileSync(`${second}.md`, "flat skill")
  assert.throws(() => link())
  assert.equal(readFileSync(`${second}.md`, "utf8"), "flat skill")
  assert.ok(!existsSync(first))
  rmSync(`${second}.md`)
  symlinkSync("missing", second)
  assert.throws(() => link())
  assert.equal(readlinkSync(second), "missing")
  assert.ok(!existsSync(first))
  rmSync(second)
  symlinkSync(file("elsewhere"), second)
  assert.throws(() => link())
  assert.equal(realpathSync(second), file("elsewhere"))
  assert.ok(!existsSync(first))
  rmSync(second)
  mkdirSync(second)
  writeFileSync(join(second, "SKILL.md"), "local")
  assert.throws(() => link())
  assert.equal(readFileSync(join(second, "SKILL.md"), "utf8"), "local")
  assert.ok(!existsSync(first))
  assert.ok(!existsSync(join(second, "zana")))
})

test("missing skill sources cannot pass as a successful install", t => {
  const { project, file, link } = fixture(t)
  rmSync(join(project, "skills"), { recursive: true })
  assert.throws(() => link())
  assert.ok(!existsSync(file(".agents")))
})

test("a dangling or external package stops linking before any writes", t => {
  const { project, file, link } = fixture(t)
  symlinkSync(file("elsewhere"), join(project, "skills/zzz"))
  assert.throws(() => link())
  assert.ok(!existsSync(file(".agents")))
  mkdirSync(file("elsewhere"))
  writeFileSync(file("elsewhere/SKILL.md"), "unreviewed")
  assert.throws(() => link())
  assert.ok(!existsSync(file(".agents")))
})
