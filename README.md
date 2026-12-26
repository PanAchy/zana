# Zana

Set up a Mac, Linux or Windows development machine with a local coding agent. Start with the repositories you work on. The same machine can use GitHub, Azure DevOps, both, or neither.

Give an agent with terminal access this prompt:

> Set up this machine with me using https://github.com/PanAchy/zana.

**Start with [the Zana skill](skills/zana/SKILL.md).** You or your agent can follow its [setup instructions](skills/zana/references/setup.md) directly on a fresh machine. Choose your repositories or just the tools, then review the proposed changes. No private network or existing OpenCode installation is required.

## What you get

- [mise](https://mise.jdx.dev/bootstrap.html) manages [tools, packages and updates](defaults/config.toml). Project pins still apply.
- [Zsh](defaults/zshrc) and [Bash](defaults/bashrc) on macOS and Linux, or [PowerShell 7](defaults/profile.ps1) on Windows, with completions and a Starship prompt. Put machine-specific additions in `~/.zshrc.local`, `~/.bashrc.local` or `~/.profile.local.ps1`.
- OpenCode terminal preferences with native permission prompts, plus its experimental [swarm switch](defaults/opencode.jsonc) so one script can start many agents.
- OpenCode [result badges](defaults/cli.json) for unread completions and errors in supported terminals. [Rex](defaults/init.lua) can also restore OpenCode Native sessions after a restart.
- One set of Git bookmarks for Bash, Zsh, PowerShell and the [native Rex command palette](defaults/init.lua).
- On Linux, a personal Rex server that [your own Tailscale devices can reach](defaults/rex-tailscale.conf) after every restart. Without Tailscale, Rex still works on the machine itself.

The starter copies [missing preferences](mise.toml) once. Your edits stay local unless you enable [private settings sync](skills/zana/references/sync.md) in a separate Git history.

## Jump to a project

Ask your agent to “bookmark this Git checkout as sample” or run this from its root after setup:

```sh
node ~/.config/zana/repos.mts bind sample "$PWD"
```

Bookmarks are local to each machine. Repositories without remotes work too. If the project has several remotes, append the remote name to `bind`. A [URL-only bookmark](skills/zana/references/repositories.md#bookmark) becomes navigable once you bind its checkout.

- **Bash, Zsh or PowerShell:** `cd sample` takes you to the checkout. A real directory takes priority.
- **Rex → Open Project…:** **Open** starts a session with one shell tab. **Switch** returns to the session's last active tab, even in a linked worktree. **Current** marks the session you're in. For a remote project, start from a session on that host.
- **Rex → Open Worktree…:** from a Git checkout, switch to an existing tab or open one for another worktree in this session. **Find Task…** searches across tabs.

## Use Zana from any project

Setup can link the [bundled skills](skills/) into `~/.agents/skills/`. OpenCode and other agents that search this directory can then discover them from any project. Try asking:

- “Add this GitHub repo and my existing work checkout.”
- “Open my app in Rex.”
- “Check CI on this PR using the right account.”
- “Help me restore my private mise settings.”

Adding a bookmark doesn't clone a project. Opening a project doesn't change its branch or start work. The agent performs these actions using native tools; Zana runs no background agent.

**Already have your own settings?** [Link just the skills](skills/zana/references/setup.md#link-skills) without applying the profile. Keep the reviewed checkout in place: existing links follow changes there. Rerun linking to pick up new skills.

## Development

Target platforms: macOS with Homebrew, Debian/Ubuntu with apt, Arch-based systems (including Omarchy) with pacman, and Windows with PowerShell 7 and WinGet. On Windows, `mise.toml` maps the PowerShell profile to `Documents\PowerShell\profile.ps1` (under OneDrive when `OneDrive` is set) and the Rex config to `%AppData%\rex\init.lua`; skills link as directory junctions. Git for Windows includes Git LFS. Tests use Git, Node 24+ LTS and mise (reference: 2026.12.7).

```sh
node --test test/*.test.mts
```

The [CI workflow](.github/workflows/test.yml) runs the same command on macOS, Ubuntu and Windows. Tests use temporary homes and synthetic URLs to exercise real mise deployment, skill links and bookmarks without installing the profile or accessing project accounts.

With Rex installed, run `ZANA_TEST_REX=1 node --test test/rex-projects.test.mts` to exercise session navigation on a disposable server. The test supplies picker choices and checks the requested client selection. Verify visible focus in the app.

### Updating bundled skills

Edit the bundled skills in [`skills/`](skills/) and commit changes here. Running a global updater against live links can replace them with upstream copies.
