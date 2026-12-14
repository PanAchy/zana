# Small technical visuals

Pick the smallest view that makes the point clear. Skip preambles and gratuitous
figures. Place the view beside the short text it supports. Keep only the calls,
files, props, states, and boundaries needed for the current question.

## Choose the representation

| What needs explaining | Smallest useful view |
| --- | --- |
| Logic or an algorithm | Pseudocode |
| Runtime call order | A call tree |
| UI composition | A component tree with relevant state and module boundaries |
| File ownership or a broad refactor | A shallow file tree |
| Interactions, branching, or state transitions | Mermaid flowchart, sequence, or state diagram |
| A change to existing behavior or structure | A structural `diff` |
| Mostly new code, essential surrounding context, or a copyable target | The whole small block |

Prefer inline fenced `mermaid` for relationships and flows. OpenCode renders
Mermaid directly in chat. Keep labels short and let the renderer handle styling.
Use pseudocode, a tree, or a diff when it explains the point more directly.

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

A call tree shows order without narrating each function:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

For changes, make the diff match its subject: a component tree for UI composition,
a file tree for layout, a call tree for runtime order, or pseudocode for behavior.
Show a target shape instead when there is no real before-state.

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write content
+  invalidate cache
```

Use a whole block when omissions would hide ownership or order. A UI tree can name
the relevant modules without becoming a source listing:

```tsx
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

## Destination and language

The invoking workflow owns the destination and syntax. Use a portable text sketch
when the host's diagram support is unknown. A PR or ADO field need not become a
second chat artifact.

Use `visual-explainer` only when the user explicitly requests a standalone HTML
visual, rich interactive diagram, substantial visual report, or slide deck.
Generate images only when requested. Otherwise keep the explanation in chat or
the invoking workflow's existing output.

Use ASD-STE100 (Simplified Technical English) principles for prose and labels:

- Write short sentences with one idea each. Use active voice and name the actor.
- Use one term per concept, consistently in text and diagrams.
- Prefer direct, literal words over idioms, metaphors, or filler.
- Preserve real identifiers. Define necessary terms and abbreviations on first use.
- State conditions, uncertainty, cause, and effect precisely. Simplify the wording,
  not the technical meaning.
