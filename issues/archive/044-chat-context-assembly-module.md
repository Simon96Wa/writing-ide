## What to build

Extract chat context assembly into a dedicated module that owns how selected text, active file, checked files, unavailable content, and source counts are turned into the payload sent to `/api/chat`.

This slice is done when context rules live in one place and both the frontend and backend can rely on the same priority model.

## Priority

Medium

## Type

AFK

## Acceptance criteria

- [ ] Chat context payload assembly is moved out of `App` into a dedicated module.
- [ ] The module explicitly handles selected text, active file, checked files, and unavailable content.
- [ ] The active file is not duplicated inside checked file context.
- [ ] Source count and payload content stay consistent with what the user sees in Chat.
- [ ] Tests cover the assembled context package directly.

## Blocked by

- [issues/done/043-workspace-file-access-module.md](../done/043-workspace-file-access-module.md)

## Context

The current chat context rules are spread across `App.tsx` and the backend formatter in `server/app/main.py`. That means a small context rule change currently risks touching UI orchestration, payload creation, and server formatting at once.

## Notes

- Keep the current API contract intact for this slice.
- Make the context priority explicit so later PDF extraction and richer context rules can build on it.

