# Zana

Set up a Mac or Linux development machine with a local coding agent. Start with the repositories you work on. The same machine can use GitHub, Azure DevOps, both, or neither.

Give an agent with terminal access this prompt:

> Set up this machine with me using https://github.com/PanAchy/zana.

**Start with [the Zana skill](skills/zana/SKILL.md).** You or your agent can follow its [setup instructions](skills/zana/references/setup.md) directly on a fresh machine. Choose your repositories or just the tools, then review the proposed changes. No private network or existing OpenCode installation is required.

## What you get

- [mise](https://mise.jdx.dev/bootstrap.html) manages [tools, packages and updates](defaults/config.toml). Project pins still apply.
- [Zsh](defaults/zshrc) and [Bash](defaults/bashrc) with completions and a Starship prompt. Put machine-specific additions in `~/.zshrc.local` or `~/.bashrc.local`.
- OpenCode terminal preferences with native permission prompts.
- [Rex actions](defaults/init.lua) for **Find Task…** and **Open Worktree…**. From a terminal in a Git checkout, choose **Open Worktree…** in the command palette. **Current** marks your checkout, **Switch** selects an existing tab in this session, and **Open** creates a tab for that worktree.
- Local repository bookmarks. The agent chooses tools per project and asks you to sign in directly when needed.

The starter copies [missing preferences](mise.toml) once. Your edits stay local unless you enable [private settings sync](skills/zana/references/sync.md) in a separate Git history.

## Use Zana from any project

Setup can link the [bundled skills](skills/) into `~/.agents/skills/`. OpenCode and other agents that search this directory can then discover them from any project. Try asking:

- “Add this GitHub repo and my existing work checkout.”
- “Open my app in Rex.”
- “Check CI on this PR using the right account.”
- “Help me restore my private mise settings.”
- “Grill me on this design.”
- “Show me how a request moves through this app.”

Adding a bookmark doesn't clone a project. Opening a project doesn't change its branch or start work. The agent performs these actions using native tools; Zana runs no background agent.

**Already have your own settings?** [Link just the skills](skills/zana/references/setup.md#link-skills) without applying the profile. Keep the reviewed checkout in place: existing links follow changes there. Rerun linking to pick up new skills.

## Development

Target platforms: macOS with Homebrew, Debian/Ubuntu with apt, and Arch-based systems (including Omarchy) with pacman. Tests use Git, Node 24+ LTS and mise (reference: 2026.12.7).

```sh
node --test test/*.test.mts
```

The [CI workflow](.github/workflows/test.yml) runs the same command on macOS and Ubuntu. Tests use temporary homes and synthetic URLs to exercise real mise deployment, skill links and bookmarks without installing the profile or accessing project accounts.

### Updating bundled skills

Each directory under [`skills/`](skills/) is a default. Git preserves the exact versions you use. [`.skill-lock.json`](.skill-lock.json) records the public commits and folder hashes that the imported skills were adapted from. Keep it in this repo, separate from your personal lock.

Compare upstream changes against the locked commit in a disposable checkout. Preserve local adaptations and update the lockfile when you merge changes here. Running a global updater against live links can replace them with upstream copies.
