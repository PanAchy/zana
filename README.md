# Zana

Set up a Mac or Linux development machine with a local coding agent. Start with the repositories you work on. The same machine can use GitHub, Azure DevOps, both, or neither.

Give an agent with terminal access this prompt:

> Set up this machine with me using https://github.com/PanAchy/zana. Read SETUP.md first. Ask which repositories I want and show me the changes before applying them.

You can also [follow the guide yourself](SETUP.md). No private network or existing OpenCode installation is required.

## What you get

- [mise](https://mise.jdx.dev/bootstrap.html) manages [the tool list](defaults/config.toml), including Node LTS, Python 3 and OpenCode. Global tools update automatically; project pins still apply.
- Zsh with completions, suggestions, syntax highlighting, fuzzy search and a two-line Starship prompt. Put machine-specific additions in `~/.zshrc.local`.
- OpenCode terminal preferences with native permission prompts. On Mac, **⌘J** opens Rex's built-in pane search as **Find Task…**. Linux can host a Rex server.
- Local repository bookmarks. The agent chooses tools per project and asks you to sign in directly when needed.

The starter copies missing files once. Edits stay yours. Optional [private settings sync](SETUP.md#private-settings) uses a separate Git history. Updating this checkout doesn't update your dotfiles.

## After setup

Ask the agent to use `SETUP.md` again:

- “Add this GitHub repo and my existing work checkout.”
- “Open my app in Rex.”
- “Check CI on this PR.”

Adding a bookmark doesn't clone a project. Opening a project doesn't change its branch or start work. The agent performs these actions using native tools; Zana runs no background agent.

## Development

Target platforms: macOS with Homebrew and Debian/Ubuntu with apt. Tests use Git, Node 24+ LTS and mise (reference: 2026.12.7).

```sh
node --test test/*.test.mts
```

Tests use temporary homes and synthetic URLs. They exercise real mise file deployment and the repository command without installing tools or accessing any project accounts.
