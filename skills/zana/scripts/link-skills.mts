import { lstatSync, mkdirSync, readdirSync, realpathSync, symlinkSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"

class InputError extends Error {}

function stat(path: string) {
  try {
    return lstatSync(path)
  } catch {
    return undefined
  }
}

function link(path: string) {
  return stat(path)?.isSymbolicLink() ?? false
}

function linkedTo(target: string, source: string) {
  try {
    const left = realpathSync(target)
    const right = realpathSync(source)
    return process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right
  } catch {
    return false
  }
}

function main() {
  const root = resolve(process.env.MISE_CONFIG_ROOT ?? join(import.meta.dirname, "../.."), "skills")
  const rootStat = stat(root)
  if (!rootStat?.isDirectory() || rootStat.isSymbolicLink()) {
    throw new InputError(`Expected a local skills directory: ${root}`)
  }
  const dest = join(homedir(), ".agents", "skills")
  for (const parent of [join(homedir(), ".agents"), dest]) {
    const parentStat = stat(parent)
    if (parentStat && (parentStat.isSymbolicLink() || !parentStat.isDirectory())) {
      throw new InputError(`Expected a real directory: ${parent}`)
    }
  }

  const pending: { source: string; target: string }[] = []
  for (const name of readdirSync(root).sort()) {
    const source = join(root, name)
    const sourceStat = stat(source)
    if (!sourceStat) continue
    if (sourceStat.isSymbolicLink()) throw new InputError(`Expected a local skill directory: ${source}`)
    if (!sourceStat.isDirectory()) continue
    const manifest = join(source, "SKILL.md")
    const manifestStat = stat(manifest)
    if (!manifestStat?.isFile() || manifestStat.isSymbolicLink()) {
      throw new InputError(`Expected a local SKILL.md: ${source}`)
    }
    const target = join(dest, name)
    if (stat(`${target}.md`) || link(`${target}.md`)) {
      throw new InputError(`Skill already exists: ${target}.md`)
    }
    if (link(target) && linkedTo(target, source)) continue
    if (stat(target) || link(target)) throw new InputError(`Skill already exists elsewhere: ${target}`)
    pending.push({ source, target })
  }

  if (!pending.length) return
  mkdirSync(dest, { recursive: true })
  for (const { source, target } of pending) {
    symlinkSync(source, target, process.platform === "win32" ? "junction" : "dir")
  }
}

try {
  main()
} catch (error) {
  console.error(error instanceof InputError ? error.message : "Check the local skills directory, its permissions and ~/.agents/skills.")
  process.exitCode = 1
}
