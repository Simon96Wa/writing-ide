## What to build

Enable PDF text extraction for checked PDF files so their extracted text is included in chat prompt context. No viewer is required, only text extraction for prompt context.

This slice should fit the current chat-context pipeline where the frontend assembles request context and the chat server formats already-provided context content.

Keep the implementation simple:

- PDF extraction is only needed for checked PDF files used as chat context.
- Limit extracted text to 50,000 characters per PDF file.
- If extracted PDF text is truncated, show a contextual chat-panel message similar in spirit to the existing "not found suggestions" style feedback.
- Status messages for extraction outcomes are acceptable.
- No page-based limit is required.

## Acceptance criteria

- [x] Checked PDF files are included in context via text extraction.
- [x] Extracted text is limited to 50,000 characters per PDF file.
- [x] If a PDF context file is truncated at the limit, the chat UI shows a clear contextual message for that request.
- [x] Extraction errors or empty-extraction outcomes are surfaced clearly to the user via chat-context status messaging.
- [x] Non-PDF files are unaffected by the PDF pipeline.

## Notes

- Do not add a PDF preview or viewer in this ticket.
- No page limit or chunking strategy is required in this slice.
- `PyMuPDF` is not a required implementation detail for this ticket; the ticket is about PDF text extraction behavior.

## Blocked by

- [issues/done/003-chat-gemini-sse-unified-stream.md](done/003-chat-gemini-sse-unified-stream.md)

## Done

- Kept the implementation inside the current frontend-owned chat-context pipeline instead of introducing a new server-side file-loading path.
- Added browser-side PDF text extraction via `pdfjs-dist` for checked PDF context files.
- Limited extracted PDF context to 50,000 characters per file and emitted a contextual chat warning when truncation happens.
- Surfaced empty or failed PDF extraction outcomes through the existing chat warning area while keeping the request usable.
- Left non-PDF context handling unchanged.

## Files Changed

- `app/package.json`
- `app/package-lock.json`
- `app/src/App.tsx`
- `app/src/utils/file-access.ts`
- `app/src/utils/browser-file-access.ts`
- `app/src/utils/chat-context.ts`
- `app/src/utils/chat-context.test.ts`
- `app/src/utils/pdf-text.ts`
- `app/src/__tests__/browser-file-access.test.ts`
- `app/src/__tests__/ChatPanel.test.tsx`

## Verification

- Passed: `npm.cmd run test -- src/utils/chat-context.test.ts src/__tests__/browser-file-access.test.ts src/__tests__/ChatPanel.test.tsx`
- Passed: `npm.cmd run typecheck`
- `npm.cmd run test` still fails on pre-existing unrelated tests in settings, suggestion matching, and legacy assistant-settings expectations.

## Notes

- No PDF viewer or preview was added.
- No page limit was added; truncation is character-based only.
