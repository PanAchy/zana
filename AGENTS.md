# Maintaining Zana

- Keep first-run instructions readable directly from the README link, before a skill loader or checkout exists. Use the skill directory to locate bundled scripts and the caller's directory to resolve Git destinations.
- Keep decisions and recovery steps in the Zana references. Read defaults, task definitions and helper results from their owners instead of duplicating them in prose.
- Keep public defaults copy-once. Preflight all skill links before creating any. A plain mise symlink entry silently redirects existing symlinks.
- Keep machine identities, bookmarks, private integrations and settings history out of the public profile. Adding a bookmark must not clone; opening a project must preserve its current branch and edits.
- Exercise bootstrap and skill deployment only in disposable homes with isolated Git, mise and XDG state. Never test by applying this profile to the developer's home.
