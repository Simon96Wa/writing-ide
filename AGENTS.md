# Agent development guardrails

For implementation work, prefer the existing architecture and make the smallest change that satisfies the task.

- Reuse existing functions, data flows, components, state, and dependency primitives before adding code.
- Before adding UI state, effects, event handlers, or CSS, find the closest existing behavior by interaction and semantics, not only by feature name. Reuse or extend its owning module when both behaviors should change together; if separate logic is necessary, identify the behavioral difference. Visual similarity alone does not justify a new abstraction.
- Check the responsible library or SDK, its installed version, its documented API, and its current repository usage. Implement only the remaining WritingIDE-specific gap.
- Extend existing seams. Prefer reuse or extension over a new abstraction; introduce one only when multiple behaviors genuinely evolve together. Do not add speculative abstractions, one-use wrappers or helpers, parallel models or state, or unrelated refactors.
- Treat the PDF load, document, render/edit, serialization, and save flow as stable infrastructure. Build features on top of its public boundaries; do not create a second PDF model, state, render path, or save path. Consider a PDF-core change only after existing APIs, events, commands, extension points, metadata, and UI state have proved insufficient, and only when the task or an architectural decision explicitly permits it.
- Add or change tests only for behavior owned by WritingIDE, with new coverage proportional to the change. Prefer one focused regression or integration test; do not retest dependency internals or introduce test infrastructure for a small task. This limits test creation, not required repository feedback loops.
- Remove code and tests made unambiguously obsolete by the change; do not retain dead paths or coverage for retired behavior.

Before a non-trivial implementation, answer internally:

1. Where does responsibility for this behavior currently live?
2. Which existing feature is the closest behavioral precedent, and which project, library, or SDK interface already provides most of it?
3. Can the feature be composed on top of the existing flow?
4. What is the smallest missing piece of WritingIDE logic?
5. What is the minimum verification for exactly that logic?

Before finishing, compare the diff with its closest precedent and simplify it if it duplicates existing interaction logic, reimplements SDK behavior, changes avoidable core code, adds a trivial abstraction or parallel state/data flow, introduces disproportionate tests, or changes files outside the task.

