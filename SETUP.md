# Set up this machine with me

Start by asking: **Which repositories would you like to start with?** Accept links, existing folders, names or “just the tools.” Use answers already given. On a return visit, jump to [Add](#add-a-repository), [Open](#open-a-repository) or [Use the right provider](#use-the-right-provider) for the requested action.

Run the commands for the user. Have them complete account selection, secrets and MFA in their own terminal or browser, never in chat. A remote terminal uses the remote machine's files and accounts. Confirm which machine is being set up.

## 1. Preview

1. Identify the OS, shell, architecture, package manager and existing tools. Use Git (Command Line Tools on macOS), [mise](https://mise.jdx.dev/installing-mise.html) and Homebrew on macOS or apt on Debian/Ubuntu. If something is missing, explain and get consent before installing it. Use the official instructions. For other Linux systems, resolve equivalent prerequisites with the user; the apt declarations won't install them. Don't change the login shell automatically.
2. Inspect a clean copy of this starter. Reuse a verified checkout without pulling; otherwise get approval to clone `https://github.com/PanAchy/zana.git` into an unused `~/repos/zana`. Keep the absolute checkout path as `ZANA`. Confirm the origin and revision and inspect `mise.toml`, `defaults/` and `repos.mts` before trust or execution. The starter itself is the only clone needed here.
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

## Add a repository

Process each requested repo independently. No repos means skip this section. Use Node 24+ LTS. `node "$ZANA/repos.mts" list` reads this host's `~/.config/zana/repos.json` (empty if absent). For a bare name, use a unique verified bookmark or ask for a URL or checkout. Never guess an organization or account.

For a local folder verify `git -C "$folder" rev-parse --show-toplevel` and `git -C "$folder" remote`. Include linked worktrees. Confirm the intended remote if there are several. Pipe all effective URLs for that remote to the helper, without logging raw values:

```sh
git -C "$folder" remote get-url --all "$remote" | node "$ZANA/repos.mts" inspect
git -C "$folder" remote get-url --push --all "$remote" | node "$ZANA/repos.mts" inspect
```

Check both command results. Stop on missing, multiple or conflicting destinations; clarify forks and aliases before choosing an account or acting. For a supplied **clean clone URL**:

```sh
printf '%s\n' "$url" | node "$ZANA/repos.mts" inspect
```

Before saving, reading or cloning a URL (including a bookmark), check what Git will actually use **from the directory where the operation will run**. This expands `insteadOf` without connecting:

```sh
git ls-remote --get-url -- "$url" | node "$ZANA/repos.mts" inspect
```

Require one success and an exact match to the confirmed URL. Stop on a rewrite, unsupported destination or mismatch; resolve it with the user before proceeding. Recheck fetch and push destinations inside a new checkout.

Use canonical HTTPS without user info, or Git SSH (`git@github.com:owner/repo.git`, `git@ssh.dev.azure.com:v3/org/project/repo`). Azure HTTPS supports `dev.azure.com/org/project/_git/repo` and `org.visualstudio.com/project/_git/repo`, with `%20` for spaces. For unsupported names or hosts, query strings, web links or embedded credentials, ask for a clean supported clone address. Never try another provider on error.

Verify the intended account and [read access](#use-the-right-provider). Confirm a friendly name and exact destination with the user before saving:

```sh
printf '%s\n' "$url" | node "$ZANA/repos.mts" add "$name"
node "$ZANA/repos.mts" list
```

The same name and URL are safe to repeat. Use distinct labels for same-named projects. Resolve collisions with the user. If a save is pending, wait for the other writer. After an interruption, check that no writer is active and preserve both files before recovering manually. Keep this catalog out of sync. Adding never opens, clones or sets up a checkout.

## Use the right provider

Use the inspected destination for each operation. Group sign-in steps by host and account, then verify each repo separately. A settings account doesn't select a project account. Before issues, PRs or CI, recheck the checkout and target; confirm any change to remote state.

- **Git:** From a trusted directory check `git ls-remote --symref "$url" HEAD` for the selected URL. Check status as well as output; an empty repo can lack `HEAD`. Let the user complete any interactive step in a private terminal via their native credential helper or SSH. Never extract a saved password. Read access alone doesn't prove API or push access.
- **GitHub:** Public reads may need no login. For API access use [GitHub CLI](https://cli.github.com/manual/) on demand (`mise exec gh@latest -- gh …` if needed). Set `GH_HOST=github.com` for each command. Check `gh api --hostname github.com user --jq .login`; offer `gh auth login --hostname github.com --web` if needed. Ask before switching accounts. Verify `gh repo view "https://github.com/$owner/$repo" --json nameWithOwner`. Pass `--repo "github.com/$owner/$repo"` to issue, PR and check commands.
- **Azure DevOps:** Use the user's approved integration for that organization. If API access is needed and none is configured, offer the [Azure DevOps CLI extension](https://learn.microsoft.com/en-us/azure/devops/cli/get-started). `az extension add --name azure-devops` requires Azure CLI and user consent. Prefer Microsoft sign-in; if required, the user can enter a PAT privately via `az devops login --organization "$orgUrl"`. Use `orgUrl=https://dev.azure.com/ORG` with the inspected organization. A repository alone doesn't require Azure resource access.

  Confirm the effective Azure DevOps caller in the **same client and organization** before acting. Use its signed-in identity check or its authenticated `GET /_apis/connectionData` (`authenticatedUser` and `authorizedUser`). Ask the user to confirm the intended identity. A stored PAT can take precedence over `az login`; `az account show` or a readable repo alone is insufficient. Stop if identity is uncertain. For the CLI verify `az repos show --organization "$orgUrl" --project "$project" --repository "$repo" --query id`. Scope work items, PRs and pipeline checks explicitly.

## Open a repository

Only on request, on the intended host, recheck the bookmark, account, [effective Git destinations](#add-a-repository), current checkout and worktrees. Reuse the exact checkout, including local edits, without pulling, switching branches or installing dependencies. If absent, show `~/repos/<repo>` and clone only that URL into a new path after confirmation. Stop on conflicting names, a partial clone or uncertain identity. Recheck the origin after cloning.

With Rex, read `rex skill show` on the target host. Resolve the session's server and the invoking Mac client; don't rely on an inherited pane ID. Inspect `rex -S "$server" ls --json` and `rex -S "$server" session inspect "$session" --json`. For candidate terminal blocks, check the process working directory (`cwd`) against the verified checkout. Use the actual block ID from the session; keep other process details private.

```sh
rex -S "$server" api call -s "$session" com.superlogical.terminal.process \
  "{\"block_id\":\"$block\",\"args\":{}}"
rex -S "$server" api call -s "$session" com.superlogical.terminal.program_status \
  "{\"block_id\":\"$block\",\"args\":{}}"
```

Match the OpenCode process, its directory, the `opencode` status record and the containing window ID. A shell in the same directory isn't a match. Reuse the verified workspace on repeat. Ask on ambiguous matches or an existing workspace without a known entry tab. For a missing workspace, create one idle tab:

```sh
rex -S "$server" new "$name" --cwd "$checkout" --shell=none --json -- "$opencode"
```

Use the absolute OpenCode executable on that host. Keep `session_id` and the initial window and block IDs. Verify the new tab as above. To show a verified tab, send the exact IDs to the invoking Mac:

```sh
rex -S "$server" api call client.perform \
  "{\"client_id\":\"$client\",\"action\":\"session.select\",\"args\":{\"session_id\":\"$session\",\"window_id\":\"$window\"}}"
```

Require `performed_by` to match the client ID. If Remote Control is unavailable, report that restriction. An acknowledgment alone doesn't prove visible focus. Never type into an existing program. Without an attached Rex client, report the verified path and offer a fresh terminal there. Opening doesn't consult project markers or start a task.

## Private settings

Optional. Use [mise's setup workflow](https://mise.jdx.dev/bootstrap/setup.html) with a **separate private history**. Never use this starter as the history remote. Exclude accounts, machine identities, service files, private plugins, repository lists and machine-local shell additions.

- **Restore:** Verify the intended account, private repo and history first. Preview `mise bootstrap --adopt "$privateUrl" --dry-run` from home. Check conflicts, tasks and services with the user before running it without `--dry-run`. Stop on unrelated history. Skip public seeding; verify the restored setup as in step 2.
- **First machine:** Begin with clean local history. Review explicit whole files, including the global mise config, with `mise dot track --dry-run FILE`. Track only approved files, using `--os macos` for Mac-only targets. Configure `[bootstrap.services.mise-history]` with `builtin = "history-watch"` in the reviewed global config. Save with `mise dot save`. Inspect **every reachable revision**, not just today's files. Verify the new destination is empty and private. Get explicit approval before `mise dot origin set "$privateUrl" --sync sync`: this publishes the saved history immediately. Enable the native watcher with `mise bootstrap services apply` after reviewing all declared services.
- **Verify:** Check `mise dot status` and `mise doctor` on both machines. Confirm automatic mode and delivery of an approved edit in each direction. For immediate handoff use `mise dot save`, `mise dot sync` at source, then `mise dot sync --fetch-only`, `mise dot pull` at destination. Pause on conflicts. Tool changes may need another bootstrap.

Finish with what works, which files were kept, which repos were verified or skipped, and any sign-in or follow-up still needed. Never report a dry run as an installation.
