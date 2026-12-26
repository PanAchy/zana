# Set up a machine

For a new setup ask **Which repositories would you like to start with?** Accept names, links, folders or “just the tools.” Use answers already given. For skills only, run preflight and go straight to [link skills](#link-skills).

## Preflight

1. Check OS, architecture, shell, Git and [mise](https://mise.jdx.dev/installing-mise.html). Ask before installing missing prerequisites using official instructions. Preserve the login shell. On Windows, use PowerShell 7 (WinGet package `Microsoft.PowerShell`) and Git for Windows, which includes Git LFS; install mise with its official PowerShell script.
2. From home check `mise --version`, `mise config ls` and `mise dot status`. Resolve custom XDG, mise or Zsh paths, linked parents, unexpected hooks, services or unrelated history before proceeding.
3. For a profile, ask about private settings history **before writing defaults**. If it exists, continue with [restore](sync.md#restore) instead of seeding.
4. For public defaults or skill links, [locate the checkout](#locate-the-checkout). Inspect `$ZANA/mise.toml` and the files it uses for this request. Show the intended changes. Ask before running `mise trust mise.toml` in the checkout. Check merged global and ancestor configuration for unexpected tasks or side effects.

## Locate the checkout

Resolve the real path of the installed `skills/zana/SKILL.md` to find the checkout root. Otherwise reuse a verified checkout without pulling, or ask before cloning `https://github.com/PanAchy/zana.git` into an unused `~/repos/zana`. Check for Git URL rewrites first. Verify the origin, clean tree and revision. Keep that absolute root as `ZANA` and return to the requesting step. Using the repository helper alone requires neither mise trust nor skill links.

## Seed public defaults

Use the applicable dotfile mappings and their source files to identify destinations, packages, tools, updates and bootstrap actions. Show these changes to the user. Resolve platform prerequisites where the package declarations don't apply. On Arch-based systems, have the user fully upgrade (`pacman -Syu`) before applying packages; a partial upgrade can leave the system inconsistent. Mise skips package managers unavailable on the host, so check the preview names the host's manager (e.g. pacman, not apt, on Arch; winget on Windows). On Windows, the profile is PowerShell 7's `profile.ps1`; when Documents is redirected to OneDrive, `OneDrive` selects the target under `OneDrive\Documents\PowerShell`, else `~/Documents/PowerShell`. On macOS and Linux, Bash line editing follows the same split: the starter loader activates Flyline when present (the per-user Omarchy copy first, then a system loadable), and packages provide it on Arch. If Flyline is absent on a non-Arch machine and the user wants Bash suggestions, offer the upstream installer (https://flyline.sh/install) in the user's terminal, then verify in a fresh Bash session (`type -t flyline` prints `builtin`). Check `git config --get core.excludesFile` and resolve custom LFS filters before changing global Git behavior.

Compare targets including symlinks. Report missing, identical or different paths without printing private contents. A create-if-missing preview can silently skip differences. Pause on conflicts; agree on backups and manual merges outside shared history. Never force replacement.

Run commands separately and stop on failure. In the checkout:

```sh
mise bootstrap --only dotfiles --dry-run
```

Check the preview against the mappings. A warning about an untrusted, **not yet present** global config can occur on first preview; inspect its source and recheck after copying. Investigate other warnings. After approval:

```sh
mise bootstrap --only dotfiles
cd "$HOME"
mise config ls
mise bootstrap --dry-run
```

Review the effective changes with the user. Even previews may need package metadata from the network. After approval run `mise bootstrap` from home. Leave administrator prompts to the user. On interruption inspect completed steps and retry only the affected phase with `--only`.

## Verify the profile

Start a fresh interactive login session of the shell the profile configures (e.g. `zsh -il` for Zsh or `bash -l` for Bash, even when the login shell is the other one; on Windows open a new PowerShell 7 window). Check `mise doctor`, `mise ls --current` and the configured tools and shell features against the effective profile. On Windows, `mise completion powershell --install` writes `%LOCALAPPDATA%\PowerShell\completions\mise.ps1`, which the profile loads when present. Check Git filters and ignore path if applicable. Offer a Nerd Font for missing prompt glyphs. For [OpenCode sign-in](https://opencode.ai/docs/providers), let the user verify `/connect` and `/models` in the client.

Offer [Rex](https://www.superlogical.com/rex/docs/installation) or its [Linux server](https://www.superlogical.com/rex/docs/linux/installation) separately. Follow the vendor instructions with approval. Verify Superlogical Rex with `rex version` and `rex --autostart=false config check`. On Windows, the Rex config lives at `%AppData%\rex\init.lua`, where `mise.toml` copies it. With permission, reload the correct local server. If the starter actions are installed and the client supports native pickers, check **Find Task…** and **Open Worktree…** in the command palette from a Git checkout.

On Linux the profile turns on Rex's Tailscale link at every server start, so the user's other devices can reach it. Say so before seeding. It applies to a personal server set up with `rex server install` or the Linux package, and admits only the Tailscale account that owns the node. To keep Rex local, delete `~/.config/systemd/user/rex.service.d/tailscale.conf`.

- Run `systemctl --user daemon-reload`. The link starts with the next server start. Restarting now ends every open session, so ask first, or run `rex server tailscale on` until then.
- The first time, `rex server status` shows a sign-in link for the user to open.
- On Windows use `rex server install -- --tailscale`. On macOS `rex server tailscale on` lasts until the server stops.

For [bound bookmarks](repositories.md#bookmark), test `cd <name>` from a fresh shell outside the checkout. Compare `pwd -P` (or `(Get-Location).Path` in PowerShell) with the helper's `resolve` result. Existing `cd` aliases, functions and real directories take priority; on Windows the wrapper replaces only the stock `cd` alias for `Set-Location`. On a machine with older defaults, review and merge the shell startup, `projects.sh` or `projects.ps1`, `repos.mts` and Rex `init.lua` changes together with permission. The helper runs on each checkout host; test **Open Project…** there with a connected Rex client.

[Choose the commit address](#choose-the-commit-address) before the first commit on this machine.

Offer [skill links](#link-skills). For requested projects, continue to [repositories](repositories.md#verify-the-destination) even if links are declined. Defer inaccessible projects individually. Skip projects for tools only.

## Choose the commit address

Every commit shows its author's email to anyone who can read the repository, and removing it later means rewriting history. Check `git config --global user.name` and `user.email`, then ask: **Should your commits show your own email or an anonymous one?** Recommend the anonymous one, and keep an anonymous address that is already set.

- On GitHub it is `ID+LOGIN@users.noreply.github.com`, from `gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'`. Commits still count toward the user's profile.
- Set the answer with `git config --global user.email ADDRESS`, and ask for the name to show if none is set.
- Offer [GitHub's email settings](https://github.com/settings/emails): **Keep my email addresses private** and **Block command line pushes that expose my email**. The second refuses a push that would expose it, so turn it on once no unpushed commit carries the old address.
- Where a repository needs another address, such as one at work or on Azure DevOps, set it only in that checkout with `git config user.email ADDRESS`.

This changes new commits only. Never rewrite existing history as part of setup.

## Link skills

Start with [preflight](#preflight) for skills only if the checkout hasn't been reviewed and trusted. Inspect the packages in `$ZANA/skills/` and compare their names with `~/.agents/skills/` on this host. Show the proposed links. Moving the checkout breaks them; edits and updates there affect active skills.

On upgrade, check `zana-setup` and `zana-repos` with `readlink` (or `Get-Item` on PowerShell), including dangling links and Windows junctions. Report obsolete links pointing into this checkout for separately approved cleanup. Preserve foreign entries. Check for name conflicts in other skill sources too: the client may select just one definition.

```sh
cd "$ZANA"
mise run --skip-tools --no-deps --dry-run link-skills
```

The preview shows the task without executing its checks. After approval run `mise run --skip-tools --no-deps link-skills`. It creates directory junctions on Windows and symbolic links elsewhere. On conflict leave the existing entry in place and resolve it with the user before retrying.

Verify each link resolves to its reviewed directory and `SKILL.md` is readable. Check the **source paths** selected by a fresh client in an unrelated project. If they differ, check the host and [discovery precedence](https://opencode.ai/docs/skills/#precedence). Keep active sessions running.
