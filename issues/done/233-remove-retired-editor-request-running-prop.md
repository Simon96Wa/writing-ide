# Remove retired editor request-running prop

## Parent

- [Upgrade Tiptap Dependencies and Resolve UUID Audit Finding](../../done/198-upgrade-tiptap-dependencies-and-resolve-uuid-audit.md)

## Type

AFK

## What to build

Remove the unused `isAssistantRequestRunning` prop from the editor panel and its test harness. Keep the Bubble Rewrite Request availability policy explicit: an unrelated chat request does not disable a writer's correction action.

## Acceptance criteria

- [x] `EditorPanel` and its public prop type no longer declare `isAssistantRequestRunning`.
- [x] EditorPanel test render helpers, defaults, and call sites no longer pass the retired prop.
- [x] The test that currently supplies the unused prop is rewritten or removed so it proves a real user-visible Bubble Rewrite Request availability rule.
- [x] Bubble Rewrite Request availability continues to depend only on its actual editor/AI prerequisites, not on unrelated chat activity.
- [x] Typechecking and focused editor tests pass with no obsolete prop references left in production or test code.

## Offline behavior

- [x] The cleanup changes no offline behavior: local editing and locally available editor controls remain usable without a server or network connection.
- [x] No request, cache, or persistence behavior is added.
- [x] Focused tests continue to run offline.

## Existing capabilities

- Inspected libraries and project abstractions: `isAssistantRequestRunning` is declared by `EditorPanel` and its test helper, but the editor implementation does not consume it and the application does not pass it.
- Reusable APIs, components, or utilities: the existing Bubble Rewrite Request availability checks, EditorPanel test render helper, and editor interaction tests.
- Custom logic is not necessary because this is dead prop and test-fixture removal; retain the existing availability conditions rather than adding a replacement state path.

## Recommended LLM reasoning

- Model: GPT-5.6 Luna
- Reasoning effort: low

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- editor
- cleanup

## Implementation notes

- Removed the retired `isAssistantRequestRunning` prop from both editor prop types and the EditorPanel test render fixture.
- Replaced the fixture-driven chat-activity test with a user-visible availability test: `Correct` remains enabled when the Bubble Rewrite Request's actual AI prerequisites are satisfied.
- Changed files: `app/src/components/EditorPanel.tsx`, `app/src/__tests__/EditorPanel.test.tsx`.
- Verification: focused `EditorPanel` tests, full test suite, and typecheck passed.
- Blockers: none.
