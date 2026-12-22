---
name: grill-with-docs
description: Stress-test a product or engineering plan through a one-question-at-a-time interview while maintaining the project's domain glossary and recording only consequential architectural decisions.
---

Run the `$grilling` skill and apply `$domain-modeling` throughout the session.

The goal is shared understanding before specification or implementation.

- Investigate repository facts instead of asking the user.
- Ask the user only for genuine product, design, or trade-off decisions.
- Use canonical domain language.
- Update `CONTEXT.md` when terminology becomes settled.
- Create an ADR only for a costly-to-reverse, non-obvious decision involving a real trade-off.
- Do not implement anything.

Stop only when the relevant decision tree is resolved and the user confirms shared understanding.
