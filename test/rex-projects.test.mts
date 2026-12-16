import assert from "node:assert/strict"
import { execFileSync, spawn } from "node:child_process"
import { once } from "node:events"
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test, type TestContext } from "node:test"
import { setTimeout as delay } from "node:timers/promises"

// The CLI has no picker or visible client. Drive those two boundaries in Lua.
const client = `
local round = 0
rex.ui.pick = function(prompt)
  round = round + 1
  local details, selected = {}, nil
  for _, row in ipairs(prompt.items) do
    details[row.title] = row.detail or true
    if row.title == rex.args.choices[round] then selected = row.id end
  end
  print(rex.json.encode(details))
  if not rex.args.choices[round] then return nil, "cancelled" end
  if rex.args.move then
    assert(rex.exec({"mv", rex.args.move, rex.args.move .. ".away"}).ok)
  end
  if rex.args.close then
    assert(rex.call("session.destroy", { session_id = rex.args.close }))
  end
  return assert(selected, "missing picker choice")
end
rex.client.queue = function(action, target)
  print(rex.json.encode({ action, target.session_id, target.window_id }))
end
`

type View = {
  session_id: string
  active_window_id: string
  windows: { window_id: string; focused_block_id: string }[]
}

async function fixture(t: TestContext) {
  const home = mkdtempSync(join(realpathSync(tmpdir()), "rex-"))
  const file = (path: string) => join(home, path)
  const address = `unix://${file("s")}`
  const config = join(import.meta.dirname, "../defaults/init.lua")
  const helper = file(".config/zana/repos.mts")
  mkdirSync(dirname(helper), { recursive: true })
  copyFileSync(join(import.meta.dirname, "../skills/zana/scripts/repos.mts"), helper)
  const env = {
    HOME: home, TMPDIR: home, SHELL: "/bin/bash", PATH: process.env.PATH, ZDOTDIR: home,
    GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file", MISE_OFFLINE: "1",
    XDG_CONFIG_HOME: file(".config"), XDG_CACHE_HOME: file(".cache"),
    XDG_STATE_HOME: file(".local/state"), XDG_DATA_HOME: file(".local/share"),
  }
  for (const profile of [".bash_profile", ".zprofile"]) {
    writeFileSync(file(profile), `export PATH=${JSON.stringify(dirname(process.execPath))}:/usr/bin:/bin\n`)
  }
  const options = { cwd: home, env, timeout: 15_000, encoding: "utf8" } as const
  const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, options)
  const git = (...args: string[]) => run("git", ...args)
  const rex = (...args: string[]) => run("rex", "--autostart=false", "-S", address, ...args)
  const server = spawn("rex", [
    "server", "run", "--listen", address, "--restore=false", "--state-dir", file("state"), "--config", config,
  ], { cwd: home, env, stdio: "ignore" })
  const exited = once(server, "exit")
  t.after(async () => {
    server.kill()
    await exited
    rmSync(home, { recursive: true, force: true })
  })
  await once(server, "spawn")
  for (let i = 0; i < 150 && !existsSync(file("s")) && server.exitCode === null; i++) await delay(20)
  assert.equal(JSON.parse(rex("api", "call", "server.status")).pid, server.pid)
  const sessions = (): string[] =>
    (JSON.parse(rex("ls", "--json")).sessions ?? []).map((s: View) => s.session_id)
  assert.deepEqual(sessions(), [])
  const view = (id: string): View => JSON.parse(rex("session", "inspect", id, "--json"))
  const active = async (id: string) => {
    const { active_window_id, windows } = view(id)
    const block = windows.find(w => w.window_id === active_window_id)!.focused_block_id
    for (let i = 0; i < 40; i++) {
      const proc = JSON.parse(rex("block", "call", "-b", block, "process")).foreground
      if (proc?.cwd && !["login", "rex"].includes(proc.name)) {
        return { count: windows.length, window: active_window_id, cwd: proc.cwd, pid: proc.pid }
      }
      await delay(20)
    }
    assert.fail("The new shell never reported its working directory")
  }
  const create = (name: string, cwd: string): string =>
    JSON.parse(rex("new", name, "--cwd", cwd, "--json")).session_id
  function pick(id: string | undefined, choices: string[], during?: { move?: string; close?: string }) {
    const result = execFileSync("rex", [
      "--autostart=false", "-S", address, "do", ...(id ? ["-s", id] : []),
      "-", "--action", "open_project", "--json", "--args", JSON.stringify({ choices, ...during }),
    ], { ...options, input: client + readFileSync(config, "utf8"), stdio: "pipe" })
    const events: unknown[] = result.trim().split("\n").map(line => JSON.parse(line))
    assert.equal(events.pop(), null)
    return events
  }
  return { file, git, rex, view, active, sessions, create, pick,
    bind: (name: string, path: string) => run(process.execPath, helper, "bind", name, path) }
}

const skip = process.env.ZANA_TEST_REX !== "1"

test("an inconclusive pane lookup cannot create a duplicate project session", { skip }, async t => {
  const { file, git, active, sessions, create, pick, bind } = await fixture(t)
  const root = file("app")
  const src = file("app/src")
  git("init", "-q", root)
  mkdirSync(src)
  bind("App", root)
  const id = create("Existing", src)
  await active(id)
  writeFileSync(join(src, ".git"), "gitdir: missing\n")
  assert.throws(() => pick(id, ["App"]), /[Cc]heck.*Git/)
  assert.deepEqual(sessions(), [id])
})

test("Open Project selects a new session once and restores its last worktree tab by identity", { skip }, async t => {
  const { file, git, rex, active, sessions, create, pick, bind } = await fixture(t)
  const root = file("Sample project")
  const nested = join(root, "nested")
  const linked = file("second checkout")
  git("init", "-q", "-b", "main", root)
  git("-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base", "--allow-empty")
  git("-C", root, "worktree", "add", "-qb", "topic", linked)
  git("init", "-q", nested)
  bind("Sample", root)
  assert.deepEqual(pick(undefined, []), [{ Sample: "Open" }])
  assert.deepEqual(sessions(), [])
  const other = create("Sample", nested)
  const before = await active(other)
  const events = pick(other, ["Sample"])
  const [, id] = sessions()
  assert.ok(id && id !== other)
  const initial = await active(id)
  assert.equal(initial.cwd, root)
  assert.equal(initial.count, 1)
  assert.deepEqual(events, [{ Sample: "Open" }, ["session.select", id, initial.window]])
  assert.deepEqual(pick(id, ["Sample"]), [{ Sample: "Current" }])
  rex("session", "rename", id, "Renamed")
  rex("window", "new", "-s", id, "topic", "-c", linked, "--json")
  const last = await active(id)
  assert.equal(last.count, 2)
  assert.equal(last.cwd, linked)
  assert.deepEqual(pick(other, ["Sample"]), [{ Sample: "Switch" }, ["session.select", id, last.window]])
  assert.deepEqual(await active(id), last)
  assert.deepEqual(await active(other), before)
  assert.deepEqual(sessions(), [other, id])

  const duplicate = create("Linked", linked)
  const spare = await active(duplicate)
  const choices = pick(other, ["Sample"])
  assert.equal(choices.length, 2)
  assert.deepEqual(Object.keys(choices[1] as object).sort(), ["Linked", "Renamed"])
  assert.deepEqual(pick(other, ["Sample", "Linked"]).at(-1), ["session.select", duplicate, spare.window])
  assert.deepEqual(sessions(), [other, id, duplicate])
  assert.deepEqual(await active(id), last)
})

test("cancelling or losing a checkout during selection creates nothing", { skip }, async t => {
  const { file, git, active, sessions, create, pick, bind } = await fixture(t)
  const root = file("app")
  git("init", "-q", root)
  bind("App", root)
  const id = create("Other", file("."))
  const initial = await active(id)
  assert.deepEqual(pick(id, []), [{ App: "Open" }])
  assert.throws(() => pick(id, ["App"], { move: root }), /no longer available/)
  assert.deepEqual(sessions(), [id])
  assert.deepEqual(await active(id), initial)
})

test("a vanished Switch target requires an explicit Open, even during the retry window", { skip }, async t => {
  const { file, git, active, sessions, create, pick, bind } = await fixture(t)
  const root = file("app")
  git("init", "-q", root)
  bind("App", root)
  const id = create("Other", file("."))
  await active(id)
  pick(id, ["App"])
  for (let i = 0; i < 2; i++) {
    const first = sessions()[1]!
    await active(first)
    assert.throws(() => pick(id, ["App"], { close: first }), /no longer available/)
    assert.deepEqual(sessions(), [id])
    const events = pick(id, ["App"])
    const next = sessions()[1]!
    assert.ok(next && next !== first)
    assert.deepEqual(events, [{ App: "Open" }, ["session.select", next, (await active(next)).window]])
  }
})

test("a cached session now working elsewhere is preserved when reopening the project", { skip }, async t => {
  const { file, git, active, sessions, rex, pick, bind } = await fixture(t)
  const root = file("app")
  const elsewhere = file("other")
  git("init", "-q", root)
  git("init", "-q", elsewhere)
  bind("App", root)
  pick(undefined, ["App"])
  const first = sessions()[0]!
  const initial = await active(first)
  rex("window", "new", "-s", first, "other", "-c", elsewhere, "--json")
  rex("window", "close", "-s", first, initial.window)
  const current = await active(first)
  assert.equal(current.cwd, elsewhere)
  const events = pick(first, ["App"])
  const next = sessions()[1]!
  assert.ok(next && next !== first)
  assert.deepEqual(await active(first), current)
  const opened = await active(next)
  assert.equal(opened.cwd, root)
  assert.deepEqual(events, [{ App: "Open" }, ["session.select", next, opened.window]])
})

test("a multibyte bookmark opens from the local picker before any session exists", { skip }, async t => {
  const { file, git, active, sessions, pick, bind } = await fixture(t)
  const root = file("app")
  const name = "開発".repeat(22)
  git("init", "-q", root)
  bind(name, root)
  const events = pick(undefined, [name])
  const [id] = sessions()
  assert.ok(id)
  const opened = await active(id)
  assert.equal(opened.cwd, root)
  assert.deepEqual(events, [{ [name]: "Open" }, ["session.select", id, opened.window]])
})
