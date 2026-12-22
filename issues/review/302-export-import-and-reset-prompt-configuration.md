# Export, Import, and Reset the Prompt Configuration

## Parent

- #294 - [App-Wide Prompt Builder PRD](../backlog/294-app-wide-prompt-builder/PRD.md).

## Type

AFK

## What to build

Add whole-configuration Markdown export, validated import, and one Reset all action to the Prompt Builder. The exchange file is readable Markdown with versioned structured frontmatter for all prompts, custom Bubble actions, custom Composer commands, and the attachment budget. Import atomically replaces the writer configuration only when valid. Reset removes every override and custom entry and restores the shipped defaults.

## Acceptance criteria

- [x] Export downloads a versioned Markdown file representing the complete effective configuration, including multiline prompts, action modes and Context Scopes, command modes, and budget.
- [x] A writer can edit that file outside the app and import it. The Builder reports malformed syntax, unsupported versions, invalid types/modes/scopes, missing required values, duplicate or reserved IDs/names, and invalid budget without activating a partial import.
- [x] A successful import cancels pending auto-saves and atomically replaces the saved configuration; the active snapshot changes only after successful persistence and is restored after reload.
- [x] Reset all cancels pending auto-saves, removes the entire saved override/custom-entry record, and restores shipped Chat, `/edit`, `Correct`, action/command, and budget defaults together. An older queued save cannot undo reset.
- [x] Import and reset update Builder status and immediately affect subsequent Chat, Bubble, and Composer actions through the one resolved configuration; in-flight requests retain their captured snapshots.
- [x] App integration coverage covers export/import round trip, malformed import, failed save, and reset against a pending save. Avoid duplicating parser-library internals; remove obsolete separate reset or configuration paths and their tests.

## Offline behavior

- [x] Export, import, validation, and reset work without network connectivity or a server.
- [x] Any resulting AI request continues to use `connectivity/capabilities`; import and reset trigger no silent AI calls.
- [x] Exchange remains an explicit file action, not an automatic workspace or user-data cache.

## Existing capabilities

- Inspected libraries and project abstractions: versioned Builder configuration and IndexedDB persistence from #295, existing auto-save status, browser download/file input conventions, and the repository's transitive YAML package. If a YAML parser is used, declare a direct dependency and use its supported API.
- Reusable APIs, components, or utilities: one typed configuration validator/resolver, ordered IndexedDB writes, and existing application integration fixtures.
- Custom logic is necessary for the app-owned exchange schema and atomic import/reset coordination; runtime requests must consume the resolved configuration rather than parsing Markdown.

## Recommended LLM reasoning

- Model: GPT-6 Sol
- Reasoning effort: high

## Blocked by

- #297
- #300
- #301

## Labels

- needs-triage
- prompt-builder
- import-export
- persistence

## Key decisions

- YAML frontmatter carries the complete version 1 configuration; the Markdown body gives editing guidance. `yaml` is a direct dependency and its documented parser/stringifier owns syntax handling. Import requires every field and validates application-specific values before calling the existing configuration resolver.
- Import and Reset all share the store's ordered IndexedDB write queue. They invalidate older pending revisions; Reset all deletes the saved record. Each successful exchange publishes its persisted active snapshot while preserving any newer draft and validation status. Runtime consumers continue reading the one active snapshot only after successful persistence.
- A file selected before a later edit or reset is ignored if its read finishes afterward, so delayed file I/O cannot reverse the newer action.
- The existing auto-save status area reports exchange results. No separate configuration state or runtime request path was added.

## Files changed

- `app/package.json`, `app/package-lock.json`
- `app/src/settings/prompt-config-exchange.ts`, `app/src/settings/prompt-config-store.ts`, `app/src/settings/prompt-config-store.test.ts`
- `app/src/components/PromptBuilder.tsx`, `app/src/__tests__/App.test.tsx`

## Verification and next iteration

- `npm --prefix app run test`: 53 files, 693 tests passed.
- `npm --prefix app run typecheck`: passed.
- `npm --prefix app run lint`: passed with 68 existing warnings and no errors.
- No blockers. There was no separate reset/configuration path to retire.
