import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync,
  symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"

const windows = process.platform === "win32"

function linkDir(target: string, path: string) {
  symlinkSync(target, path, windows ? "junction" : "dir")
}

function samePath(actual: string, expected: string) {
  const left = realpathSync.native(actual)
  const right = realpathSync.native(expected)
  return windows ? left.toLowerCase() === right.toLowerCase() : left === right
}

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
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH, HOME: home, TMPDIR: root, TEMP: root, TMP: root, MISE_OFFLINE: "1",
    GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file",
  }
  if (windows) {
    // On Windows, XDG_CONFIG_HOME makes mise ignore MISE_CONFIG_DIR and read the real profile config.
    Object.assign(env, {
      USERPROFILE: home, SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec, PATHEXT: process.env.PATHEXT,
      APPDATA: file("AppData/Roaming"), LOCALAPPDATA: file("AppData/Local"),
      MISE_TILDE_HOME: home, MISE_CONFIG_DIR: file(".config/mise"), MISE_DATA_DIR: file(".local/share/mise"),
      MISE_CACHE_DIR: file(".cache/mise"), MISE_STATE_DIR: file(".local/state/mise"),
    })
  } else {
    Object.assign(env, {
      XDG_CONFIG_HOME: file(".config"), XDG_CACHE_HOME: file(".cache"),
      XDG_STATE_HOME: file(".local/state"), XDG_DATA_HOME: file(".local/share"),
    })
  }
  for (const key of ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"]) delete env[key]
  const run = (cwd: string, command: string, ...args: string[]) => execFileSync(command, args, {
    cwd, encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"], env,
  })
  run(project, "mise", "trust", "mise.toml")
  const link = (...args: string[]) =>
    run(project, "mise", "run", "--skip-tools", "--no-deps", ...args, "link-skills")
  return { home, project, file, run, link, env }
}

test("preview is inert and rerunning the starter preserves local preferences", (t) => {
  const { home, project, file, run, env } = fixture(t)
  const seed = (...args: string[]) => run(project, "mise", "bootstrap", "--only", "dotfiles", ...args)
  const shellTargets = windows
    ? ["Documents/PowerShell/profile.ps1", ".config/zana/snippets/projects.ps1", "AppData/Roaming/rex/init.lua"]
    : [
      ".zprofile", ".zshrc", ".bash_profile", ".bashrc", ".config/rex/init.lua",
      ".config/zana/snippets/projects.sh",
    ]
  const targets = [
    ".config/starship.toml",
    ".config/git/ignore", ".config/git/config", ".config/opencode/cli.json", ".config/opencode/opencode.jsonc",
    ".config/mise/config.toml", ".config/zana/repos.mts", ...shellTargets,
  ]
  seed("--dry-run")
  assert.ok(targets.every(path => !existsSync(file(path))))
  seed()
  for (const path of targets) assert.ok(lstatSync(file(path)).isFile(), path)
  if (windows) {
    for (const path of [".zprofile", ".zshrc", ".bash_profile", ".bashrc", ".config/zana/snippets/projects.sh"]) {
      assert.ok(!existsSync(file(path)), path)
    }
  } else {
    assert.ok(!existsSync(file("Documents/PowerShell/profile.ps1")))
    assert.ok(!existsSync(file(".config/zana/snippets/projects.ps1")))
  }
  assert.equal(existsSync(file(".config/zana/snippets/macos-profile.zsh")), process.platform === "darwin")
  assert.equal(existsSync(file(".config/zana/snippets/flyline.bash")), process.platform === "linux")
  const rexTailscale = file(".config/systemd/user/rex.service.d/tailscale.conf")
  assert.equal(existsSync(rexTailscale), process.platform === "linux")
  const [global] = JSON.parse(run(home, "mise", "config", "ls", "--json"))
  assert.ok(samePath(global.path, file(".config/mise/config.toml")), global.path)
  assert.deepEqual(global.tools.sort(), [
    "aqua:pnpm/pnpm", "bun", "fzf", "gh", "lsd", "node",
    "npm:@anthropic-ai/claude-code", "npm:@earendil-works/pi-coding-agent",
    "npm:@jmrp.io/libgen-mcp", "npm:@openai/codex", "npm:opencode-drive",
    "npm:wrangler", "opencode", "python", "ruff", "starship", "uv",
  ])
  const os = process.platform === "darwin" ? "macos" : windows ? "windows" : process.platform
  const platform = `${os}-${process.arch}`
  assert.deepEqual(JSON.parse(run(home, "mise", "settings", "get", "lockfile_platforms")), [platform])
  const globalConfig = readFileSync(file(".config/mise/config.toml"), "utf8")
  for (const pkg of ["git-lfs", "zsh", "zsh-autosuggestions", "zsh-syntax-highlighting"]) {
    assert.match(globalConfig, new RegExp(`"apt:${pkg}"`), `apt:${pkg}`)
    assert.match(globalConfig, new RegExp(`"pacman:${pkg}"`), `pacman:${pkg}`)
  }
  assert.match(globalConfig, /"aur:flyline"/, "aur:flyline")
  assert.match(globalConfig, /"winget:Microsoft\.PowerShell"/, "winget:Microsoft.PowerShell")
  const preview = spawnSync("mise", ["bootstrap", "--dry-run", "--skip", "packages,tools"], {
    cwd: home, env, encoding: "utf8",
  })
  assert.equal(preview.status, 0, preview.stderr)
  assert.match(`${preview.stdout}${preview.stderr}`,
    windows ? /mise completion powershell --install/ : /mise completion zsh --install/)

  if (windows) {
    const profile = file("Documents/PowerShell/profile.ps1")
    writeFileSync(profile, "# local edit\n")
    writeFileSync(file("AppData/Roaming/rex/init.lua"), "-- local action\n")
    writeFileSync(file(".config/zana/repos.mts"), "// local helper\n")
    rmSync(file(".config/zana/snippets/projects.ps1"))
    writeFileSync(file(".config/zana/snippets/projects.ps1"), "# local snippet\n")
    seed()
    assert.equal(readFileSync(profile, "utf8"), "# local edit\n")
    assert.equal(readFileSync(file("AppData/Roaming/rex/init.lua"), "utf8"), "-- local action\n")
    assert.equal(readFileSync(file(".config/zana/repos.mts"), "utf8"), "// local helper\n")
    assert.equal(readFileSync(file(".config/zana/snippets/projects.ps1"), "utf8"), "# local snippet\n")
  } else {
    writeFileSync(file(".zshrc"), "local edit\n")
    writeFileSync(file(".config/rex/init.lua"), "-- local action\n")
    writeFileSync(file(".config/zana/repos.mts"), "// local helper\n")
    rmSync(file(".zprofile"))
    writeFileSync(file("mine"), "private\n")
    symlinkSync("mine", file(".zprofile"))
    seed()
    assert.equal(readFileSync(file(".zshrc"), "utf8"), "local edit\n")
    assert.equal(readFileSync(file(".config/rex/init.lua"), "utf8"), "-- local action\n")
    assert.equal(readFileSync(file(".config/zana/repos.mts"), "utf8"), "// local helper\n")
    assert.ok(lstatSync(file(".zprofile")).isSymbolicLink())
    assert.equal(readFileSync(file("mine"), "utf8"), "private\n")
  }
  for (const path of ["repos", ".config/zana/repos.json", ".config/opencode/opencode.json"]) {
    assert.ok(!existsSync(file(path)), path)
  }
  const history = file(".local/state/mise/history/repo.git")
  if (existsSync(history)) {
    assert.equal(run(home, "git", "--git-dir", history, "remote"), "")
    assert.equal(run(home, "git", "--git-dir", history, "rev-list", "--all", "--count").trim(), "0")
  }
})

for (const shell of windows ? [] : ["bash", "zsh"]) {
  test(`${shell} resolves new bookmarks, giving native cd and user customizations priority`, t => {
    const error = spawnSync(shell, ["--version"]).error
    if (shell === "zsh" && error && "code" in error && error.code === "ENOENT") {
      return t.skip("Zsh is not installed")
    }
    const { home, project, file, run } = fixture(t)
    run(project, "mise", "bootstrap", "--only", "dotfiles")
    const checkout = file("checkout with spaces")
    run(home, "git", "init", "-q", checkout)
    mkdirSync(file("bin"))
    symlinkSync(process.execPath, file("bin/node"))
    mkdirSync(file("elsewhere/sample"), { recursive: true })
    const flags = shell === "bash" ? ["--noprofile", "--norc"] : ["-f"]
    const interactive = (script: string) => run(home, shell, ...flags, "-ic", `
      PATH="$HOME/bin:/usr/bin:/bin"
      source "$HOME/.${shell}rc"
      ${script}
    `).trim()
    assert.equal(interactive(`
      node "$HOME/.config/zana/repos.mts" bind Sample "$HOME/checkout with spaces" >/dev/null || exit 1
      cd sample || exit 2
      pwd
      cd - >/dev/null || exit 3
      pwd
      cd missing 2>/dev/null && exit 4
      CDPATH="$HOME/elsewhere"
      cd sample >/dev/null || exit 5
      pwd
      unset CDPATH
      cd -P "$HOME" || exit 6
      mkdir sample
      cd sample || exit 7
      pwd
      cd || exit 8
      pwd
    `), [checkout, home, file("elsewhere/sample"), file("sample"), home].join("\n"))
    const local = file(`.${shell}rc.local`)
    writeFileSync(local, "cd() { echo custom; }\n")
    assert.equal(interactive("cd sample"), "custom")
    writeFileSync(local, "alias cd='echo alias'\n")
    assert.equal(interactive("alias cd >/dev/null && ! typeset -f cd >/dev/null && echo preserved"), "preserved")
    rmSync(local)

    const old = file("legacy")
    mkdirSync(old)
    writeFileSync(file(".config/mise/config.toml"), '[tools]\nnode = "24.1.0"\n')
    writeFileSync(join(old, "mise.toml"), '[tools]\nnode = "20.0.0"\n')
    run(home, "mise", "trust", ".config/mise/config.toml")
    run(old, "mise", "trust", "mise.toml")
    for (const [version, binary] of [["24.1.0", process.execPath], ["20.0.0", "/usr/bin/false"]] as const) {
      const bin = file(`.local/share/mise/installs/node/${version}/bin`)
      mkdirSync(bin, { recursive: true })
      symlinkSync(binary, join(bin, "node"))
    }
    const mise = run(home, "/bin/sh", "-c", "command -v mise").trim()
    symlinkSync(mise, file("bin/mise"))
    assert.equal(interactive(`
      cd "$HOME/legacy" || exit 9
      legacy_node=$(mise which node) || exit 10
      test "$(command -v node)" = "$legacy_node" || exit 11
      command node --version >/dev/null && exit 11
      cd sample || exit 12
      pwd
      cd - >/dev/null || exit 13
      test "$(command -v node)" = "$legacy_node" || exit 14
    `), checkout)
  })
}

test("PowerShell resolves new bookmarks, giving native cd and user customizations priority", t => {
  const error = spawnSync("pwsh", ["--version"]).error
  if (error && "code" in error && error.code === "ENOENT") {
    return t.skip("PowerShell is not installed")
  }
  const { home, project, file, run } = fixture(t)
  run(project, "mise", "bootstrap", "--only", "dotfiles")
  const checkout = file("checkout with spaces")
  run(home, "git", "init", "-q", checkout)
  const profile = file("Documents/PowerShell/profile.ps1")
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`
  const interactive = (script: string) => {
    const command = Buffer.from(`. ${quote(profile)}\n${script}\n`, "utf16le").toString("base64")
    return run(home, "pwsh", "-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", command)
      .replaceAll("\r\n", "\n").trim()
  }
  const lines = interactive(`
    & node "$HOME/.config/zana/repos.mts" bind Sample "$HOME/checkout with spaces" | Out-Null
    if ($LASTEXITCODE -ne 0) { exit 1 }
    cd sample
    (Get-Location).Path
    cd -
    (Get-Location).Path
    cd missing 2>$null
    if ($?) { exit 4 }
    New-Item -ItemType Directory sample -Force | Out-Null
    cd sample
    (Get-Location).Path
    cd
    (Get-Location).Path
  `).split("\n")
  assert.equal(lines.length, 4, lines.join("\n"))
  assert.ok(samePath(lines[0], checkout), lines[0])
  assert.ok(samePath(lines[1], home), lines[1])
  assert.ok(samePath(lines[2], file("sample")), lines[2])
  assert.ok(samePath(lines[3], home), lines[3])

  const local = file(".profile.local.ps1")
  writeFileSync(local, "Remove-Item Alias:cd -ErrorAction SilentlyContinue\nfunction cd { 'custom' }\n")
  assert.equal(interactive("cd sample"), "custom")
  writeFileSync(local, "Remove-Item Alias:cd -ErrorAction SilentlyContinue\nSet-Alias cd Get-Date\n")
  assert.equal(interactive("(Get-Alias cd).Definition"), "Get-Date")
  rmSync(local)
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
    assert.ok(samePath(realpathSync(join(target, "SKILL.md")), join(project, "skills", id, "SKILL.md")))
  }
  const old = join(project, "skills/zana-setup")
  linkDir(old, join(skills, "zana-setup"))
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
  linkDir(file("elsewhere"), file(".agents"))
  assert.throws(() => link())
  assert.ok(!existsSync(file("elsewhere/skills")))
  rmSync(file(".agents"))
  mkdirSync(parent, { recursive: true })
  writeFileSync(`${second}.md`, "flat skill")
  assert.throws(() => link())
  assert.equal(readFileSync(`${second}.md`, "utf8"), "flat skill")
  assert.ok(!existsSync(first))
  rmSync(`${second}.md`)
  const missing = file("missing")
  linkDir(missing, second)
  assert.throws(() => link())
  assert.equal(readlinkSync(second), windows ? missing : "missing")
  assert.ok(!existsSync(first))
  rmSync(second)
  linkDir(file("elsewhere"), second)
  assert.throws(() => link())
  assert.ok(samePath(realpathSync(second), file("elsewhere")))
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
  rmSync(join(project, "skills"), { recursive: true, force: true })
  assert.throws(() => link())
  assert.ok(!existsSync(file(".agents")))
})

test("a dangling or external package stops linking before any writes", t => {
  const { project, file, link } = fixture(t)
  linkDir(file("elsewhere"), join(project, "skills/zzz"))
  assert.throws(() => link())
  assert.ok(!existsSync(file(".agents")))
  mkdirSync(file("elsewhere"))
  writeFileSync(file("elsewhere/SKILL.md"), "unreviewed")
  assert.throws(() => link())
  assert.ok(!existsSync(file(".agents")))
})
