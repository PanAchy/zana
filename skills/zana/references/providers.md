# Verify access

Use the [verified destination](repositories.md#verify-the-destination). Group sign-ins by host and account, then verify each project. A settings account doesn't select a project account. A readable repository doesn't prove API identity or push access. Confirm remote changes before making them.

## Git read

In the trusted operation directory, run `git ls-remote --symref "$url" HEAD`. Check exit status; an empty repo may lack `HEAD`. Public reads can be anonymous. Use native credential helpers or SSH and leave stored passwords private.

## GitHub API

Use [GitHub CLI](https://cli.github.com/manual/) on demand. Set `GH_HOST=github.com` per command. Verify the effective user with `gh api --hostname github.com user --jq .login`. Offer browser login if needed; ask before switching accounts. Confirm `nameWithOwner` with `gh repo view` on the verified project. Scope issue, PR and check commands to `--repo "github.com/$owner/$repo"`.

## Azure DevOps API

Use the approved integration for the verified organization. If missing, offer [Azure CLI and its DevOps extension](https://learn.microsoft.com/en-us/azure/devops/cli/get-started) with consent. Prefer Microsoft sign-in. If required, the user enters a PAT privately via `az devops login --organization "$orgUrl"`. Azure resource login is separate.

Verify the effective caller in the **same client and organization** through its identity check or authenticated `GET /_apis/connectionData` (`authenticatedUser` and `authorizedUser`). A PAT can override `az login`; `az account show` isn't proof. Stop if uncertain. Verify the repository ID in the intended organization and project, using `az repos show` for the CLI. Scope work items, PRs and pipelines explicitly.
