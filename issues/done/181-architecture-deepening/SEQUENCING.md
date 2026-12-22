# Architecture deepening sequence

## Preferred implementation order

1. #181 — Remove workspace-scoped Project Feedback access.
2. #182 — Unify unsaved Document departure.
3. #178–#180 — Complete handle-backed Document identity.
4. #183 — Keep open suggestions by Document and Suggestion Origin.
5. #184 — Derive Explorer Entries from a working set.
6. #185 — Concentrate Explorer-item mutations in the semantic Explorer Module.

## Dependency rules

`Blocked by` records a real prerequisite, rather than a preferred sequencing choice. #181 and #182 can therefore be implemented independently; this document records the agreed order between them. #183 and #184 require #178–#180, while #185 requires #184.
