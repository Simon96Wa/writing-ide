# Print the Current PDF Reader State

## Parent

- #186 - PDF Reader and Native Annotations

## Type

AFK

## What to build

Implement the approved full-document printing route in the PDF reader header. Writers can print the current PDF state, including native annotations that have been created but not yet saved to the original file. Printing is separate from persistence and honours PDF print permissions.

## Acceptance criteria

- [ ] An accessible Print action in the PDF header launches the approved complete-document print route and includes the current in-memory native annotations.
- [ ] `Ctrl/Cmd+P` invokes the same route only while the active PDF reader owns the command; it does not intercept typing in Find or annotation-editing fields.
- [ ] Printing neither serializes nor writes the PDF, and leaves dirty state, latest mutation bytes, and scheduled Auto-save work unchanged.
- [ ] A PDF without print permission shows the visible disabled Print control and its explanation from #200; unrestricted PDFs retain the action.
- [ ] Browser fixtures prove all pages print despite PDFViewer virtualization, an unsaved Highlight and Ink annotation appear, no save callback occurs, and permission/keyboard guard states behave correctly.

## Offline behavior

- [ ] Printing operates entirely in the local browser without a server, upload, or remote PDF conversion.
- [ ] No printed data is cached as application workspace state or persisted outside the user's normal browser/OS print workflow.
- [ ] Offline and unsupported-browser feedback follows the route proven in #205.

## Existing capabilities

- Inspected libraries and project abstractions: this issue implements only the route proven in #205, while retaining PDF.js as the sole PDF document layer under ADR 0013. [PDF.js viewer API](https://github.com/mozilla/pdf.js/blob/v6.3.289/web/pdf_viewer.js), [PDF.js save boundary](https://github.com/mozilla/pdf.js/blob/v6.3.289/src/display/api.js#L3915-L3927).
- Reusable APIs, components, or utilities: PdfViewerTab's reader header/EventBus, permission state from #200, native annotation state from #203/#204, and local browser PDF fixtures.
- Custom logic is limited to the approved printing adapter and Writingi's control/focus state; it must not replace PDF.js page rendering or use internal annotation-storage serialization.

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: high

## Blocked by

- #200 - Honor PDF Permissions in Reader Controls
- #205 - Decide and Prove the Full-Document PDF Printing Route

## Labels

- needs-triage
- pdf
- printing
- interaction
