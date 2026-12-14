# Context-first explanations

Build understanding before explaining implementation. Start with a user task the
reader can recognize. Establish this subsystem's role before introducing
engineering concepts, code identifiers, or a diagram.

## Explanation order

1. **What this part does.** Explain its role in the product and who benefits.
   Name the service or subsystem after establishing its purpose.
2. **How it normally works.** Describe the normal flow in three to five simple
   steps. Define necessary terms when they first appear: for example, "A worker
   is a background program doing this work."
3. **Why this matters.** Give one concrete problem scenario and its observable
   consequence, such as an incorrect status or lost work. Use inspected code or
   user-provided facts; label illustrative scenarios as examples rather than
   implying they occurred.
4. **What changes.** Explain before and after in plain language. Distinguish new
   behavior from existing protection made mandatory. State important behavior
   that stays the same, and whether the change is proposed, implemented, or
   verified.
5. **Why this design helps.** When relevant, give one concrete benefit: what
   future callers no longer need to remember, repeat, or get right.

The explanation is complete when the reader has the purpose, necessary terms,
problem, and change needed to follow this topic. Use only the sections that add
information; the order is a guide, not a required set of headings. Preserve the
invoking workflow's required sections and evidence or confidence labels.

## Presentation

- Keep the first orientation short, usually 150–250 words. Focus on one
  subsystem, refactor, or concept at a time. Explicit terse or structured output
  contracts take precedence.
- Use short sentences and familiar words without talking down to the reader.
  Add code identifiers and file paths only when useful.
- Use an analogy only when it helps, and connect it back to the real behavior.
- Preserve important limits. Protecting an email's delivery status, for example,
  does not guarantee that the email can never be sent twice.

## Ongoing work

Give full orientation for a new subsystem. For later changes in the same
subsystem, briefly recall its purpose, then explain the problem and change.
When the user asks to step back, explain the missing prerequisite instead of
repeating the same explanation with different jargon.

When requested for ongoing refactors, keep this style until the user changes it.
Use established findings; presentation guidance does not authorize another
investigation or expand implementation scope.
