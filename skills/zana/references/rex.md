# Select a Rex tab

Start from a [verified checkout](repositories.md#verify-the-destination). Read `rex skill show` on the target host. Resolve the correct server and invoking Mac client rather than relying on an inherited pane ID.

1. Find candidate sessions with `rex -S "$server" ls --json`. Inspect windows and blocks with `rex -S "$server" session inspect "$session" --json`.
2. Check each candidate terminal's `com.superlogical.terminal.process` and `com.superlogical.terminal.program_status` via `rex -S "$server" api call -s "$session"` with its `block_id`. Keep process details private. Match the OpenCode process, `cwd`, `opencode` status record and containing window ID. A label or shell in the same folder isn't enough.
3. Reuse the verified tab. Ask on multiple matches or an existing workspace without a known entry tab. Never type into an existing program.
4. Only for a missing workspace, create one idle tab with the host's absolute executable: `rex -S "$server" new "$name" --cwd "$checkout" --shell=none --json -- "$opencode"`. Keep `session_id` and initial window and block IDs. Verify the tab as above.

Target the invoking Mac explicitly:

```sh
rex -S "$server" api call client.perform \
  "{\"client_id\":\"$client\",\"action\":\"session.select\",\"args\":{\"session_id\":\"$session\",\"window_id\":\"$window\"}}"
```

Require `performed_by` to match the client ID. Report any Remote Control restriction. An acknowledgment alone doesn't prove visible focus.
