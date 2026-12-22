# Encrypt the Saved Gemini API Key

## Type

AFK

## What to build

Let a writer set an unlock password in Assistant Settings to save a Gemini API key encrypted in browser IndexedDB, then unlock it locally in a later browser or installed PWA session. Migrate existing plaintext keys without losing them. Continue using the existing Settings Store and the existing server-mediated chat, rewrite, and model-catalog flows; the decrypted key is available only in memory during the unlocked session.

Local encryption protects the stored key at rest, but does not provide complete XSS protection: malicious same-origin script can access secrets while the application is unlocked. A lost unlock password makes the encrypted key inaccessible; explain that the writer must replace it with a Gemini API key rather than implying password recovery is possible. Browser storage may be cleared or evicted.

## Acceptance criteria

- [x] In Chromium-based browsers and the installed PWA on the same origin, the existing Settings dialog supports setup with a new key and a user-chosen unlock password, and subsequent unlock using only that password. Existing key replacement and removal remain available without exposing an old key or silently overwriting it on failure. Handle lost passwords through an explicit replacement or removal path.
- [x] Use native Web Crypto AES-256-GCM with a fresh cryptographically random IV for every encryption and a unique random salt and appropriate, documented PBKDF2 work factor and hash for password derivation. Persist a versioned ciphertext record and the non-secret parameters needed to decrypt it in IndexedDB. Never persist the password, decrypted API key, derived encryption key, or a fixed or recoverable substitute key. Do not log secrets or include them in errors or persisted settings.
- [x] After asynchronous initialization, a stored key remains locked until successful authentication/decryption; incorrect passwords or corrupted records leave it protected and produce a comprehensible error. While loading, locked, or after failed unlock, neither model discovery nor chat or rewrite initiates a Gemini request. Only the unlocked in-memory key enters the existing request flow; opening a fresh browser session requires unlock again.
- [x] Detect both the current flat `apiKey` and legacy `providers.gemini.apiKey` in `assistant-settings`, respecting existing precedence. Explicit password setup migrates the selected key without requiring it to be re-entered. Wait for the IndexedDB write transaction to complete and verify the saved record can be read and decrypted before removing plaintext; preserve the original on errors, interruption, or cancellation. Remove all legacy plaintext copies only after success; retain the selected model and other non-secret settings. Reopening after an interrupted migration is safe and retryable, including when ciphertext and plaintext both exist, without silently replacing an existing encrypted key.
- [x] Saving non-secret settings, model auto-selection, hydration, and dialog interactions never re-persist plaintext or erase a pending legacy key. Preserve model selection and existing non-secret settings. Do not remove the old plaintext until migration succeeds; clearly indicate that it remains unprotected until then.
- [x] Show actionable, secret-free errors for unavailable Web Crypto or insecure context, blocked or unavailable IndexedDB, write failures, and bad passwords. Never report setup, migration, replacement, or removal as successful before its required storage operations complete. Prevent duplicate submissions and preserve the last usable credential on failures.
- [x] Cover WritingIDE-owned behavior with focused tests for encrypted persistence and fresh-session unlock, incorrect password and request gating, both legacy formats and failure/interruption recovery, preservation of non-secret settings, and unavailable storage. Adapt or remove obsolete plaintext-persistence tests; retain coverage for surviving request and model behavior.

## Offline behavior

- [x] Setup, migration, and unlock operate locally without network or a Writing IDE server; no background validation request is required. AI requests and model discovery remain server-dependent and use the existing connectivity/capabilities gate.
- [x] Offline, reconnecting, and server-unavailable states preserve the encrypted record and correctly gate requests; test representative offline and unavailable paths without adding background retries or implicit credential caches.

## Existing capabilities

- Inspected libraries and project abstractions: `app/src/settings/store.ts` synchronously hydrates and persists `assistant-settings` via `useSyncExternalStore`; `App.tsx` consumes the key for catalog, chat and rewrite; `AssistantSettingsDialog` currently saves and closes synchronously. `prompt-config-store.ts` demonstrates native IndexedDB and transaction-completion handling. `fake-indexeddb` is already a test dependency. ADR 0002 and ADR 0007 retain the server-mediated request and catalog boundaries.
- Reusable APIs, components, or utilities: the existing Settings Store subscription and dialog, connectivity/capabilities, native [`SubtleCrypto.deriveKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey), AES-GCM, and IndexedDB [`complete` event](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event). Web Crypto requires a [secure context](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API). Reconcile the synchronous snapshot with asynchronous credential initialization without a parallel Settings model.
- Custom logic is necessary because browser primitives provide encryption and storage, but not the product-specific unlock, migration, failure recovery, or request-gating lifecycle. Coordinate with [#133 Gemini API key validation](../backlog/133-gemini-api-key-validation-on-save.md): unchanged unlock and migration must not initiate validation; if #133 is implemented, validate newly entered or changed keys through its existing connectivity-aware flow without requiring a server for local storage and unlock.

## Recommended LLM reasoning

- Model: gpt-6-astra
- Reasoning effort: high

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- settings
- security

## Implementation notes

- Extended the existing Settings Store with asynchronous credential initialization and one subscribed snapshot. Its request settings contain an API key only after successful local unlock; model preferences remain independently writable without touching pending legacy plaintext.
- Added a native Web Crypto / IndexedDB adapter. Envelope version 1 fixes AES-256-GCM with a 128-bit authentication tag, a random 96-bit IV, PBKDF2-HMAC-SHA-256 with a random 128-bit salt, and 600,000 iterations. The work factor follows [OWASP's PBKDF2 guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pbkdf2). Derived CryptoKeys are non-extractable and never persisted.
- A pending ciphertext slot preserves the active encrypted key during replacement. Writes wait for strict-durability transaction completion, then read/decrypt verification; promotion is atomic and checks the verified envelope's ID. If setup or migration is interrupted, unlock can recover the pending record without overwriting a different active key.
- The former `assistant-settings` record is a read-only migration source. Current non-secret preferences use `assistant-preferences`; successful verified migration removes the original plaintext record. Failed cleanup leaves migration retryable, while incorrect passwords never expose a runtime credential.
- Reused the Settings dialog for setup, unlock, explicit replacement, and confirmed removal, retaining the existing key-visibility control. Secrets are cleared from the form on close. Existing App send, rewrite, title-generation, model-catalog, and connectivity boundaries continue to own requests; locked credentials cannot enter those flows.
- The server now imports its already-existing request Settings type rather than the browser Store's type, so browser IndexedDB types do not enter the Node TypeScript project. No server request behavior changed and no libraries were added.

## Files changed

- `app/src/settings/encrypted-api-key.ts`
- `app/src/settings/store.ts`
- `app/src/settings/store.test.ts`
- `app/src/components/AssistantSettingsDialog.tsx`
- `app/src/App.tsx`
- `app/src/__tests__/App.test.tsx`
- `app/src/__tests__/App.chat-loading.integration.test.tsx`
- `app/server/chat-server.ts`

## Verification

- Focused Store tests exercise encrypted save and fresh-session unlock without network requests, wrong passwords, both legacy formats, interrupted cleanup and retry, failed replacement verification, failed removal, non-secret preference preservation, and unavailable browser APIs.
- The real-dialog/provider composition test verifies zero Gemini/catalog requests before unlock or after an incorrect password, then the unchanged server-mediated catalog request after successful unlock. Existing App and provider tests cover continuing chat and rewrite behavior.
- Initial full verification exposed the installed PDF.js worker missing the repository's existing patch after dependency restoration. Reapplying that exact patch with `git apply --ignore-space-change --directory=app app/patches/pdfjs-dist+6.3.289.patch` restored the PDF fixture tests; the patch and dependency manifests were unchanged.

## Notes for review

- Password recovery and device-to-device synchronization are outside this issue. A forgotten password requires explicit key replacement or removal. Local encryption still does not provide complete XSS protection, as described above.

## Final checks

- `npm.cmd --prefix app run test`: 53 files and 697 tests passed.
- `npm.cmd --prefix app run typecheck`: passed.
- `npm.cmd --prefix app run lint`: passed with 68 existing warnings and no errors.
- No implementation blockers remain.
