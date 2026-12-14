# Set up this machine with me

Start by asking: **Which repositories would you like to start with?** Accept links, existing folders, names or “just the tools.” Use answers already given. On a return visit for repository work, go straight to [zana-repos](skills/zana-repos/SKILL.md).

Run the commands for the user. Have them complete account selection, secrets and MFA in their own terminal or browser, never in chat. A remote terminal uses the remote machine's files and accounts. Confirm which machine is being set up.

## 1. Preview

1. Identify the OS, shell, architecture, package manager and existing tools. Use Git (Command Line Tools on macOS), [mise](https://mise.jdx.dev/installing-mise.html) and Homebrew on macOS or apt on Debian/Ubuntu. If something is missing, explain and get consent before installing it. Use the official instructions. For other Linux systems, resolve equivalent prerequisites with the user; the apt declarations won't install them. Don't change the login shell automatically.
2. Inspect a clean copy of this starter. Reuse a verified checkout without pulling; otherwise get approval to clone `https://github.com/PanAchy/zana.git` into an unused `~/repos/zana`. Keep the absolute checkout path as `ZANA`. Confirm the origin and revision and inspect `mise.toml`, `defaults/` and `skills/` before trust or execution. The starter itself is the only clone needed here.
3. From home, check `mise --version`, `mise config ls`, `mise dot status`, existing Git LFS filters and `git config --get core.excludesFile`. Check for nonstandard XDG, mise or Zsh paths. Inspect effective global and ancestor setup, including hooks, packages, services and tasks: mise combines these with the project. Stop for unexpected configuration, linked parent directories or unrelated history. Resolve locations before continuing.
4. Ask whether the user has an existing [private settings history](#private-settings). Restore that **instead of** seeding public defaults if applicable. Otherwise compare each applicable target in `mise.toml` with its source, including symlinks. Report paths as missing, identical or different without printing private contents. Pause on differences; preserve local files and agree any manual merge and backup outside shared history. Never force replacement. `create_if_missing` treats even a different existing file or symlink as already applied.
5. Show the user the missing files, tool list, automatic global updates, OS packages, Git LFS global filters and Zsh completion task. Ask before trusting and applying. If access to the selected projects is unclear, defer those projects and proceed with the approved base.

## 2. Seed defaults and bootstrap

Use the reviewed revision throughout. Run each command separately and stop on failure.

```sh
cd "$ZANA"
mise trust mise.toml
mise bootstrap --only dotfiles --dry-run
```

Check the listed destinations against `mise.toml`. On mise 2026.12.7 the first preview can warn that the **not yet present** global `config.toml` isn't trusted. Inspect its source directly and verify the global config after copying. Investigate other warnings. After approval:

```sh
mise bootstrap --only dotfiles
cd "$HOME"
mise config ls
mise bootstrap --dry-run
```

Confirm the effective tools and packages. Check the user is willing to initialize the Git LFS filters; resolve custom filters first. If the preview is as approved, run `mise bootstrap` from home. Missing package metadata can require network access even for a preview. On interruption, inspect the completed steps and rerun the affected part with `--only`. Never accept an unexpected administrator prompt on the user's behalf.

In a new interactive login Zsh, check `mise doctor`, `mise ls --current`, `node --version`, `git lfs version`, `opencode --version` and `whence -w mkcd`. Confirm the prompt, suggestions and menu completion. Offer a Nerd Font if the branch glyph is missing. Check the effective Git ignore path. For [OpenCode sign-in](https://opencode.ai/docs/providers), the user runs `/connect` and `/models` in the client. No paid prompt is needed.

Offer [Rex for Mac](https://www.superlogical.com/rex/docs/installation) or the [Linux server](https://www.superlogical.com/rex/docs/linux/installation) separately. Follow the vendor instructions with approval; verify **Superlogical Rex** via `rex version`, not a similarly named package. On Mac run `rex --autostart=false config check` and, with permission, reload the correct local server and try ⌘J. Keep SSH and host connections local. Without Rex, use the terminal.

For selected projects, follow [zana-repos](skills/zana-repos/SKILL.md) from the reviewed checkout. Skip it for tools only.

## Private settings

Optional. Use [mise's setup workflow](https://mise.jdx.dev/bootstrap/setup.html) with a **separate private history**. Never use this starter as the history remote. Exclude accounts, machine identities, service files, private plugins, repository lists and machine-local shell additions.

- **Restore:** Verify the intended account, private repo and history first. Preview `mise bootstrap --adopt "$privateUrl" --dry-run` from home. Check conflicts, tasks and services with the user before running it without `--dry-run`. Stop on unrelated history. Skip public seeding; verify the restored setup as in step 2.
- **First machine:** Begin with clean local history. Review explicit whole files, including the global mise config, with `mise dot track --dry-run FILE`. Track only approved files, using `--os macos` for Mac-only targets. Configure `[bootstrap.services.mise-history]` with `builtin = "history-watch"` in the reviewed global config. Save with `mise dot save`. Inspect **every reachable revision**, not just today's files. Verify the new destination is empty and private. Get explicit approval before `mise dot origin set "$privateUrl" --sync sync`: this publishes the saved history immediately. Enable the native watcher with `mise bootstrap services apply` after reviewing all declared services.
- **Verify:** Check `mise dot status` and `mise doctor` on both machines. Confirm automatic mode and delivery of an approved edit in each direction. For immediate handoff use `mise dot save`, `mise dot sync` at source, then `mise dot sync --fetch-only`, `mise dot pull` at destination. Pause on conflicts. Tool changes may need another bootstrap.

Finish with what works, which files were kept, which repos were verified or skipped, and any sign-in or follow-up still needed. Never report a dry run as an installation.
