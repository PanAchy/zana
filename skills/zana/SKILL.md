---
name: zana
description: Use when the user wants to set up or troubleshoot a Mac, Linux or Windows development environment with Zana, install skills, restore or sync mise settings, bookmark or open repositories, find a Rex workspace, or choose the GitHub or Azure DevOps account for issues, PRs or CI.
---

# Zana

Run commands on the confirmed target host. The user handles account selection, secrets and MFA privately in their terminal or browser.

For repositories, set `helper` to the absolute path of [scripts/repos.mts](scripts/repos.mts) beside this file. If reading online, [locate the checkout](references/setup.md#locate-the-checkout) and use its local skill. Check for Node 24+ LTS and ask before installing it if missing. Run from the directory where Git will operate.

| Request | Start here |
| --- | --- |
| Set up a machine, repair the profile or link skills | [Setup](references/setup.md) |
| Restore or sync private settings | [Private history](references/sync.md) |
| List bookmarks | Run `node "$helper" list` offline and stop. |
| Add, find or open a project | [Verify the destination](references/repositories.md#verify-the-destination) |
| Issue, PR or CI | [Verify the destination](references/repositories.md#verify-the-destination), then [check the API caller](references/providers.md) |
| Focus a verified checkout in Rex | [Select the tab](references/rex.md) |

Report what changed, what was preserved or skipped, and any pending sign-in. Distinguish previews from applied changes.
