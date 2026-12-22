---
name: domain-modeling
description: Build or sharpen the project's domain language and record durable architectural decisions when terminology, boundaries, or trade-offs are being resolved.
---

Treat domain modeling as an active discipline.

## Before changing the model

1. Look for `CONTEXT-MAP.md`.
2. If present, identify the relevant bounded context and its `CONTEXT.md`.
3. Otherwise use the root `CONTEXT.md` when present.
4. Read relevant ADRs.
5. Cross-check important claims against the code.

## During the discussion

- Challenge terminology that conflicts with the glossary.
- Sharpen vague or overloaded words into canonical project terms.
- Use concrete edge cases to test domain boundaries and relationships.
- Surface contradictions between user descriptions and current behavior.
- Update the appropriate `CONTEXT.md` as soon as terminology is resolved.

`CONTEXT.md` is a domain glossary, not a spec, implementation plan, scratchpad, or list of generic programming terms.

Follow `references/CONTEXT-FORMAT.md`.

## ADRs

Create an ADR only when all three are true:

1. the choice is meaningfully expensive to reverse;
2. it would be surprising without historical context;
3. credible alternatives existed and a real trade-off was resolved.

Follow `references/ADR-FORMAT.md`.
