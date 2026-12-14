---
name: zana-setup
description: Use when the user wants to set up a Mac or Linux development environment, install or repair Zana skills, troubleshoot the starter profile, or restore or sync private mise settings.
---

# Set up a development machine

For a new setup ask **Which repositories would you like to start with?** Accept names, links, existing folders or “just the tools.” Use answers already given. Confirm the machine: a remote terminal uses the remote host's files and accounts. Run the commands for the user, who handles account selection, secrets and MFA directly in their terminal or browser.

| Request | Path |
| --- | --- |
| New machine, including “just the tools” | Preflight, choose one profile, verify, then offer the two skill links. For requested projects, continue to [projects](#projects) even if links are declined. |
| “I already have my settings. Just add the skills.” | Preflight and [link skills](#link-skills) only. |
| Restore or sync private settings | Use [private settings](#private-settings) from home. |
| Add or open a project | Use [zana-repos](../zana-repos/SKILL.md) directly. |

## Preflight

1. Check OS, architecture, shell, Git, [mise](https://mise.jdx.dev/installing-mise.html) and existing tools. The public profile uses Homebrew on macOS (Git via Command Line Tools) or apt on Debian/Ubuntu. Resolve equivalents with the user on other Linux systems. Ask before installing missing prerequisites using official instructions. Preserve the login shell.
2. From home check `mise --version`, `mise config ls`, `mise dot status` and nonstandard XDG, mise or Zsh paths. Inspect effective global and ancestor configuration, hooks, tasks and services. Stop for unexpected configuration, linked parent directories or unrelated history.
3. Before seeding or linking, locate a clean, stable Zana checkout. For an installed skill, resolve its actual `SKILL.md` path to find the checkout. Otherwise reuse a verified checkout without pulling, or ask before cloning `https://github.com/PanAchy/zana.git` into an unused `~/repos/zana`. Check Git's effective URL for rewrites before cloning. Verify origin and revision, set `ZANA` to the absolute checkout path and inspect `mise.toml`, `defaults/` and `skills/`. Stay on that reviewed revision.
4. For profile setup, ask about a private settings history **before any seeding**. Restore it instead of applying public defaults. For public seeding or linking, show the intended files and ask before trusting the checkout: run `mise trust mise.toml` from `$ZANA`. Inspect the merged config before running tasks.

## Seed public defaults

Compare each applicable dotfile target in `mise.toml` with its source, including symlinks. Report paths as missing, identical or different without printing private contents. `create_if_missing` silently keeps differences. Stop on conflicts and agree any backup and manual merge outside shared history. Never force replacement.

Show missing files, automatic global tool updates, OS packages, Git LFS global filters and the Zsh completion task. Check existing LFS filters and `git config --get core.excludesFile`. Resolve custom filters first. Run commands separately and stop on failure.

```sh
cd "$ZANA"
mise bootstrap --only dotfiles --dry-run
```

Check the listed destinations against `mise.toml`. On mise 2026.12.7 the first preview can warn that the **not yet present** global `config.toml` isn't trusted. Inspect its source directly and verify the global config after copying. Investigate other warnings. After approval:

```sh
mise bootstrap --only dotfiles
cd "$HOME"
mise config ls
mise bootstrap --dry-run
```

Confirm the effective tools, packages and LFS filters. After approval run `mise bootstrap` from home. Even previews may need network access for package metadata. On interruption, inspect completed steps and retry only the affected part with `--only`. Leave administrator prompts to the user.

## Verify the profile

In a new interactive login Zsh, check `mise doctor`, `mise ls --current`, `node --version`, `git lfs version`, `opencode --version` and `whence -w mkcd`. Confirm the prompt, suggestions and menu completion. Offer a Nerd Font if the branch glyph is missing. Check the effective Git ignore path. For [OpenCode sign-in](https://opencode.ai/docs/providers), the user runs `/connect` and `/models` in the client. No paid prompt is needed.

Offer [Rex for Mac](https://www.superlogical.com/rex/docs/installation) or the [Linux server](https://www.superlogical.com/rex/docs/linux/installation) separately. Follow the vendor instructions with approval; verify **Superlogical Rex** via `rex version`, not a similarly named package. On Mac run `rex --autostart=false config check` and, with permission, reload the correct local server and try ⌘J. Keep SSH and host connections local. Without Rex, use the terminal.

## Link skills

For skills only, start with [preflight](#preflight), then return here. Offer to link just `zana-setup` and `zana-repos` under `~/.agents/skills/`. Explain that moving the checkout breaks the links and edits or updates there change the active skills. Keep these links out of settings sync.

From the reviewed, trusted checkout, compare both destinations with their sources. Check parents and dangling links too. Stop on any conflict, including a symlink to another checkout. Leave it in place for the user. Preview the task, then apply only with approval:

```sh
cd "$ZANA"
mise run --skip-tools --no-deps --dry-run link-skills
mise run --skip-tools --no-deps link-skills
```

Verify both links resolve to the reviewed directories and each `SKILL.md` is readable. Check that a fresh client in an unrelated project lists both skills. If missing, check the active host, broken links, same-name skills and [client discovery rules](https://opencode.ai/docs/skills/). Keep active sessions running.

## Projects

Skip this step for tools only. For requested projects, use `zana-repos`. Before discovery or without a skill loader, read [its instructions](../zana-repos/SKILL.md) from `$ZANA/skills/zana-repos/`. Defer inaccessible projects individually. Report which changes were applied, preserved or skipped and any pending sign-in. A preview isn't an installation.

## Private settings

Optional. Use [mise's setup workflow](https://mise.jdx.dev/bootstrap/setup.html) with a **separate private history**. Never use this starter as the history remote. Exclude accounts, machine identities, service files, private plugins, repository lists and machine-local shell additions.

- **Restore:** Verify the intended account, private repo and history first. Preview `mise bootstrap --adopt "$privateUrl" --dry-run` from home. Check conflicts, tasks and services with the user before running it without `--dry-run`. Stop on unrelated history. Skip public seeding; [verify the profile](#verify-the-profile), then offer to [link skills](#link-skills).
- **First machine:** Begin with clean local history. Review explicit whole files, including the global mise config, with `mise dot track --dry-run FILE`. Track only approved files, using `--os macos` for Mac-only targets. Configure `[bootstrap.services.mise-history]` with `builtin = "history-watch"` in the reviewed global config. Save with `mise dot save`. Inspect **every reachable revision**, not just today's files. Verify the new destination is empty and private. Get explicit approval before `mise dot origin set "$privateUrl" --sync sync`: this publishes the saved history immediately. Enable the native watcher with `mise bootstrap services apply` after reviewing all declared services.
- **Verify:** Check `mise dot status` and `mise doctor` on both machines. Confirm automatic mode and delivery of an approved edit in each direction. For immediate handoff use `mise dot save`, `mise dot sync` at source, then `mise dot sync --fetch-only`, `mise dot pull` at destination. Pause on conflicts. Tool changes may need another bootstrap.
