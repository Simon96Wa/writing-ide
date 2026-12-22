# Assistant Settings beim Aktivieren von AI Features ohne API-Key öffnen

## Type

AFK

## What to build

When a writer enables the **AI Features** toolbar switch without a saved Gemini API key, keep AI Features disabled and open Assistant Settings so the writer can add the required key. With a saved key, preserve the current toggle behavior.

## Acceptance criteria

- [x] Enabling AI Features without a saved or whitespace-only Gemini API key opens Assistant Settings.
- [x] The AI Features switch remains disabled and its persisted preference remains `false` when Settings opens for the missing-key path.
- [x] Enabling AI Features with a saved Gemini API key still enables and persists the preference.
- [x] Disabling already enabled AI Features continues to work regardless of API-key state.
- [x] Automated App integration tests cover the missing-key redirect and the configured-key path.
- [ ] The full automated test suite and type check pass.

## Offline behavior

- [x] The local missing-key decision works without network connectivity or a server.
- [x] No server request is made when the missing-key path opens Assistant Settings.
- [x] No workspace or user-authored data is cached, read, or deleted by this behavior.
- [x] The behavior is covered by automated tests without a server.

## Existing capabilities

- Inspected libraries and project abstractions: React Testing Library App integration harness, `assistantSettingsStore`, local AI Features preference storage, and `handleOpenAssistantSettings` in `App.tsx`.
- Reusable APIs, components, or utilities: `assistantSettings.apiKey`, `saveAiFeaturesEnabled`, and the existing Assistant Settings dialog open path.
- Custom logic is necessary because the current AI Features toggle blindly persists its next state and does not consult the configured Assistant Settings.

## Blocked by

None - can start immediately.

## Labels

- needs-triage

## Work in this run

- Key decision: the App-level switch handler opens the existing Assistant Settings dialog only for the disabled-to-enabled transition when the trimmed saved API key is empty. Switching AI Features off remains independent of API-key state.
- Files changed: `app/src/App.tsx` adds the missing-key guard; `app/src/__tests__/App.test.tsx` covers both the missing-key redirect and configured-key enablement through the existing App test harness.
- Verification: focused App tests for both AI Features paths pass; the full suite's first and fourth shards pass (177 tests), and `npm.cmd run typecheck` passes. Running the unsharded suite and shard 2 exceeded the 30-second Windows command window before reporting completion, so no failure output was observed.
- Blockers/next iteration: complete the full unsharded suite in an environment without the 30-second Windows command window before claiming that final acceptance criterion.
