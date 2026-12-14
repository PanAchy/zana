# Private settings history

Use [mise's setup workflow](https://mise.jdx.dev/bootstrap/setup.html) from home with a separate private history. Keep accounts, machine identities, service files, private plugins, bookmarks, skill links and local shell additions out of sync. Never use the public starter as the history remote.

## Restore

Verify the account, private destination and existing history. Stop on unrelated local history. Preview `mise bootstrap --adopt "$privateUrl" --dry-run`. Review conflicts, tasks and services before asking to apply the same command without `--dry-run`. This replaces the public seeding step. [Verify the restored profile](setup.md#verify-the-profile).

## Start a new history

1. Begin with clean local history. Preview each proposed whole file with `mise dot track --dry-run FILE`, including the global mise config. Track only approved files, using `--os macos` for Mac-only targets.
2. Configure `[bootstrap.services.mise-history]` with `builtin = "history-watch"` in the reviewed global config. Run `mise dot save`.
3. Inspect **every reachable revision**. Verify the intended account and an empty private destination. Get explicit approval before `mise dot origin set "$privateUrl" --sync sync`: it publishes the saved history immediately.
4. Review all declared services before enabling the watcher with `mise bootstrap services apply`.

## Verify delivery

Check `mise dot status` and `mise doctor` on both machines. Confirm automatic mode and the arrival of an approved edit in each direction. For an immediate handoff run `mise dot save`, then `mise dot sync` at source; run `mise dot sync --fetch-only`, then `mise dot pull` at destination. Pause on conflicts. Tool changes may need another bootstrap.
