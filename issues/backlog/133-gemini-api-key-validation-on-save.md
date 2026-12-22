## What to build

Validate a newly entered or changed Gemini API key once when the writer selects **Save settings**. The Settings dialog keeps the key local until validation finishes and remains open while it is in progress.

Reuse the application-owned Gemini model-catalogue request as the lightweight authenticated validation request. An authentication failure prevents the key from being saved and shows a concise inline error directly beneath the API-key field. A temporary network, rate-limit, or Gemini server failure does not discard the entered key: save it and show a distinct inline notice that verification could not be completed. On successful validation, preserve the current save-and-close behavior.

Already saved, unchanged keys are not checked again. API keys must never be logged or reflected in responses, errors, or UI notices.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] Selecting **Save settings** with a new or changed Gemini API key validates that key exactly once before persistence.
- [ ] The validation reuses the application-owned Gemini model-catalogue endpoint and its existing credential-resolution and redaction rules; no second Gemini-specific validation endpoint is introduced.
- [ ] The Save control communicates the in-progress validation state and prevents duplicate submissions.
- [ ] A successful validation persists the trimmed key and closes the dialog as it does today.
- [ ] An unambiguously invalid or unauthorized Gemini key is not persisted; the dialog remains open and shows a concise, accessible inline error beneath the API-key field.
- [ ] A network, rate-limit, timeout, or temporary Gemini server failure persists the trimmed key, leaves the dialog open, and shows a distinct inline notice that verification could not be completed.
- [ ] Saving an unchanged already-persisted key does not issue a validation request.
- [ ] API keys are never logged or included in UI notices, client responses, or server errors.
- [ ] Automated tests cover success, invalid credentials, temporary validation failure, unchanged-key behavior, duplicate-submit prevention, and credential redaction.

## Offline behavior

- [ ] The validation request uses the central `connectivity/capabilities` boundary.
- [ ] When assistant connectivity is unavailable, no validation request is issued; the entered key is saved and the dialog shows the same distinct unable-to-verify notice.
- [ ] The feature creates no background retry, request queue, or credential cache beyond the existing local Settings persistence.
- [ ] Offline, reconnection, and server-unavailable behavior is covered by automated tests.

## Existing capabilities

- Inspected libraries and project abstractions: the server-side Gemini model catalogue already performs an authenticated, application-owned Gemini request, and the existing Settings dialog persists a trimmed key through its `onSave` callback.
- Reusable APIs, components, or utilities: Gemini model-catalogue endpoint, API-key resolution and redaction rules, central connectivity/capabilities boundary, Assistant Settings store, and the Settings dialog's existing save flow.
- Custom logic is necessary because the current Settings dialog saves synchronously and closes immediately; it has no validation lifecycle or inline status state.

## Blocked by

- [130 Dynamic Gemini Model Catalog Picker](130-dynamic-gemini-model-catalog-picker.md)

## Labels

- needs-triage
