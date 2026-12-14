# Zana

Set up a Mac or Linux development machine with a local coding agent. Start with the repositories you work on. The same machine can use GitHub, Azure DevOps, both, or neither.

Give an agent with terminal access this prompt:

> Set up this machine with me using https://github.com/PanAchy/zana.

**Start with [the setup skill](skills/zana-setup/SKILL.md).** Agents can read that file directly on a fresh machine. It asks which repositories you want and shows you changes before applying them. You can also follow it yourself. No private network or existing OpenCode installation is required.

## What you get

- [mise](https://mise.jdx.dev/bootstrap.html) manages [the tool list](defaults/config.toml), including Node LTS, Python 3 and OpenCode. Global tools update automatically; project pins still apply.
- Zsh with completions, suggestions, syntax highlighting, fuzzy search and a two-line Starship prompt. Put machine-specific additions in `~/.zshrc.local`.
- OpenCode terminal preferences with native permission prompts. On Mac, **⌘J** opens Rex's built-in pane search as **Find Task…**. Linux can host a Rex server.
- Local repository bookmarks. The agent chooses tools per project and asks you to sign in directly when needed.

The starter copies missing preferences once. Your edits stay local unless you enable [private settings sync](skills/zana-setup/SKILL.md#private-settings) in a separate Git history.

## Use Zana from any project

Setup can link [zana-setup](skills/zana-setup/SKILL.md) and [zana-repos](skills/zana-repos/SKILL.md) into `~/.agents/skills/`. OpenCode and other agents that search this directory can then discover them from any project. Try asking:

- “Add this GitHub repo and my existing work checkout.”
- “Open my app in Rex.”
- “Check CI on this PR using the right account.”
- “Help me restore my private mise settings.”

Adding a bookmark doesn't clone a project. Opening a project doesn't change its branch or start work. The agent performs these actions using native tools; Zana runs no background agent.

**Already have your own settings?** [Link just the skills](skills/zana-setup/SKILL.md#link-skills) without applying the profile. Keep the reviewed checkout in place: the skills follow changes there, while copied preferences do not.

## Development

Target platforms: macOS with Homebrew and Debian/Ubuntu with apt. Tests use Git, Node 24+ LTS and mise (reference: 2026.12.7).

```sh
node --test test/*.test.mts
```

The [CI workflow](.github/workflows/test.yml) runs the same command on macOS and Ubuntu. Tests use temporary homes and synthetic URLs to exercise real mise deployment, skill links and bookmarks without installing the profile or accessing project accounts.
