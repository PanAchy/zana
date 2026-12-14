# Repositories

## Verify the destination

Use the [Zana helper](../SKILL.md) for each project independently. Resolve a name to one verified bookmark or ask for a folder or clean clone URL. Never guess an organization.

**Existing checkout:** Check `git -C "$folder" rev-parse --show-toplevel`, `git -C "$folder" worktree list` and `git -C "$folder" remote`. Include linked worktrees. Clarify which remote to use if several exist. Before network access run `node "$helper" remote "$folder" "$remote"`. Matching `git remote get-url` results alone can hide a redirect.

**Supplied or bookmarked URL:** Before saving, reading or cloning, compare the original with Git's expansion from the operation's directory. `--get-url` works offline.

```sh
printf '%s\n' "$url" | node "$helper" inspect
git ls-remote --get-url -- "$url" | node "$helper" inspect
```

Require every command in each pipeline to succeed and both results to match exactly. On any check failure, rewrite, fork or ambiguity, stop and clarify the destination. Use the helper's result only if it matches the intended project. Never try another provider on failure.

## Bookmark

“Add Alpha” means bookmark only. After [Git read access](providers.md#git-read) succeeds, confirm the name and exact URL, then save and verify the pair:

```sh
printf '%s\n' "$url" | node "$helper" add "$name"
node "$helper" list
```

Use distinct names for same-named projects. Resolve collisions with the user. Wait for concurrent writers; after interruption verify no writer is active and preserve the catalog and pending file before manual recovery.

## Open on request

Reuse the verified checkout with its current branch and edits. Leave updates, setup, project markers and task starts to explicit requests. If missing, confirm [Git read access](providers.md#git-read) and show `~/repos/<repo>` before asking to clone that URL into an unused path. Stop on partial clones or conflicting names. Verify the new checkout's destination again.

With an attached Rex client, [select the tab](rex.md). Otherwise report the verified path and offer a fresh terminal there.
