---
name: zana-repos
description: Use when the user wants to bookmark, list or open a repository, find an existing checkout or Rex workspace, or identify the GitHub or Azure DevOps account and repository for issues, PRs or CI.
---

# Work with a repository

Confirm the intended machine. Each project has its own Git destination and account. Run commands there; the user handles account selection, secrets and MFA privately in their terminal or browser.

Set `helper` to the **absolute** path of [scripts/repos.mts](scripts/repos.mts) beside this skill. Use the skill's base directory, or the folder containing this file when reading it directly. Keep the working directory where Git will operate. Use Node 24+ LTS.

| Request | Action |
| --- | --- |
| List bookmarks | `node "$helper" list` reads `~/.config/zana/repos.json` on this machine. Missing means `[]`. |
| “Add Alpha to my bookmarks” | Verify the destination and read access, then save locally. No clone, setup or Open. |
| Open | Verify the destination, then reuse the checkout and workspace. |
| Issue, PR or CI | Verify the target and effective API caller. Confirm remote changes before making them. |

## Verify the destination

Handle each repo independently. Resolve a name to a unique verified bookmark or ask for the checkout or clean clone URL. Never guess an organization.

For an existing folder, check `git -C "$folder" rev-parse --show-toplevel`, `git -C "$folder" worktree list` and `git -C "$folder" remote`. Include linked worktrees. Clarify which remote to use if several exist. Before any network access, compare configured and effective fetch and push URLs privately:

```sh
node "$helper" remote "$folder" "$remote"
```

Use the returned `url` only if it matches the intended project. Stop on failure and clarify with the user. Matching `git remote get-url` results alone can hide a rewrite to the same mirror.

For a supplied or bookmarked URL, compare these **before saving, reading or cloning**. Run from the actual operation's directory. `--get-url` expands Git rewrites without connecting.

```sh
printf '%s\n' "$url" | node "$helper" inspect
git ls-remote --get-url -- "$url" | node "$helper" inspect
```

Require both commands in each pipeline to succeed and exactly one matching destination. Stop for missing, multiple, rewritten or conflicting URLs; resolve forks and aliases with the user. Ask for a clean clone URL for web pages, credentials, query strings or unsupported hosts. Never try another provider on failure.

Supported: GitHub HTTPS or SSH, Azure HTTPS (`dev.azure.com/org/project/_git/repo` or `org.visualstudio.com/project/_git/repo`) and Azure SSH (`git@ssh.dev.azure.com:v3/org/project/repo`). Use `%20` for spaces.

## Check access

Group sign-ins by host and account, then verify each repo. Use the inspected values. A settings account doesn't select a project account.

- **Git read:** In a trusted directory after the URL check, use `git ls-remote --symref "$url" HEAD`. Check exit status; an empty repo can lack `HEAD`. Use native credential helpers or SSH. Never extract saved passwords. Public reads can be anonymous; read access doesn't prove API or push access.
- **GitHub API:** Use [GitHub CLI](https://cli.github.com/manual/) on demand (`mise exec gh@latest -- gh …` if needed). Set `GH_HOST=github.com` per command. Check `gh api --hostname github.com user --jq .login`. Offer `gh auth login --hostname github.com --web` if needed; ask before switching. Verify `gh repo view "https://github.com/$owner/$repo" --json nameWithOwner`. Use `--repo "github.com/$owner/$repo"` for issues, PRs and checks.
- **Azure DevOps API:** Use the approved integration for `orgUrl=https://dev.azure.com/ORG`. If missing, offer [Azure CLI and its DevOps extension](https://learn.microsoft.com/en-us/azure/devops/cli/get-started) (`az extension add --name azure-devops` with consent). Prefer Microsoft sign-in. If required, the user enters a PAT privately with `az devops login --organization "$orgUrl"`. Azure resource access is separate.

  Confirm the intended Azure DevOps caller in the **same client and organization** via its identity check or authenticated `GET /_apis/connectionData` (`authenticatedUser` and `authorizedUser`). A PAT can override `az login`; `az account show` or a readable repo isn't proof. Stop if uncertain. Verify `az repos show --organization "$orgUrl" --project "$project" --repository "$repo" --query id` for the CLI. Scope work items, PRs and pipelines explicitly.

## Save a bookmark

After Git read succeeds, confirm the friendly name and exact URL with the user:

```sh
printf '%s\n' "$url" | node "$helper" add "$name"
node "$helper" list
```

Verify the saved pair. Exact retries are safe. Use distinct names for same-named projects. Resolve collisions with the user. Wait for concurrent writers; after interruption, verify no writer is active and preserve the catalog and pending file before manual recovery. Keep bookmarks out of settings sync.

## Open on request

Recheck the bookmark, account, current checkout and worktrees. Reuse the exact checkout with local edits intact. No pull, branch switch, dependency install, project marker actions or task start. If absent, show `~/repos/<repo>` and confirm before cloning just that URL to a new path. Stop for conflicting names, partial clones or uncertain identity. Recheck fetch and push destinations after cloning.

Without an attached Rex client, report the verified path and offer a fresh terminal there. Otherwise read `rex skill show` on the target host. Resolve the correct server and invoking Mac client, not an inherited pane ID. Use `rex -S "$server" ls --json` and `rex -S "$server" session inspect "$session" --json`. Check candidate terminal blocks across windows, keeping process details private:

```sh
rex -S "$server" api call -s "$session" com.superlogical.terminal.process \
  "{\"block_id\":\"$block\",\"args\":{}}"
rex -S "$server" api call -s "$session" com.superlogical.terminal.program_status \
  "{\"block_id\":\"$block\",\"args\":{}}"
```

Match the OpenCode process, its `cwd`, the `opencode` status record and the containing window ID. A matching label or shell in the same folder isn't enough. Reuse the verified tab. Ask on ambiguous matches or an existing workspace without a known entry tab. Never type into an existing program.

Only for a missing workspace, create one idle tab with the host's absolute OpenCode executable:

```sh
rex -S "$server" new "$name" --cwd "$checkout" --shell=none --json -- "$opencode"
```

Keep `session_id` and the initial window and block IDs. Verify the new tab as above. To show a verified tab, target the invoking Mac:

```sh
rex -S "$server" api call client.perform \
  "{\"client_id\":\"$client\",\"action\":\"session.select\",\"args\":{\"session_id\":\"$session\",\"window_id\":\"$window\"}}"
```

Require `performed_by` to match the client ID. Report any Remote Control restriction. An acknowledgment alone doesn't prove visible focus.
