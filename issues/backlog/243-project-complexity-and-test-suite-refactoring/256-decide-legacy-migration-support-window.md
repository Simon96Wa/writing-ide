# Decide the Legacy Migration Support Window

## Type

HITL

## What to build

Define the supported legacy persistence versions for Workspace, Document, Favorite, tab, and Settings data. Record a compatibility window and retirement rule so that active migrations required by ADRs are distinguishable from obsolete migration code. This ticket makes the decision and evidence record; it does not delete migrations.

## Acceptance criteria

- [ ] The project records every persisted source format currently accepted solely for migration, its user population or release origin, and its supported-until status.
- [ ] The decision identifies which migration behavior remains required by ADRs 0011 and 0012 and which older behavior may be retired in a follow-up.
- [ ] The compatibility window defines evidence or a date/event required before a migration can be removed.
- [ ] Existing migration tests are classified as supported end-to-end contracts, focused parser/normalization coverage, or candidates for later deletion.
- [ ] Any required ADR amendment or superseding decision is identified before implementation tickets are created.

## Offline behavior

- [ ] Legacy restoration remains local and does not require server reachability.
- [ ] The decision introduces no network request, cache, or new persistence format.

## Existing capabilities

- Inspected libraries and project abstractions: handle-backed Document identity, IndexedDB persistence, legacy local-storage restoration, Browser WorkspaceFileAccess, and Assistant Settings migration already express the current compatibility behavior.
- Reusable APIs, components, or utilities: existing migration readers, normalization functions, and restoration tests provide the evidence to classify.
- Custom logic is not necessary in this decision slice; later deletion work must be derived from the approved support policy.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: high

## Blocked by

None - requires a human compatibility decision.

## Labels

- needs-triage
- persistence
- migration
- decision
- hitl
