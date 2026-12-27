# Writingi editor interaction

This context defines the language for AI-assisted text changes initiated directly from the editor. It distinguishes ephemeral editor work from persistent chat conversations.

## Language

**Bubble Rewrite Request**  
An ephemeral AI request started by a Bubble-Menu command to produce rewrite suggestions for one selected editor range. It is independent of the chat thread and is not persisted.
_Avoid:_ chat request, background chat

**Locked Range**  
The editor range reserved by a running Bubble Rewrite Request. It remains selectable but cannot be changed, and no Bubble-Menu command is available for a selection that overlaps it.
_Avoid:_ read-only editor, unselectable text

**Reserved Range**  
An editor range unavailable to new Bubble-Menu commands because it is either a Locked Range or belongs to an open rewrite suggestion. It becomes available again when the request is cancelled or the suggestion is accepted or rejected.
_Avoid:_ globally locked document

**Active Suggestion**

The one open rewrite suggestion explicitly selected for review. It owns the visible detail card and is the target of single-suggestion review actions.
_Avoid:_ hovered suggestion, selected text

**Suggestion Origin**

The source of an open rewrite suggestion: a persistent chat thread or an ephemeral Bubble Rewrite Request. A Document can have open suggestions from both origins; a chat-thread change affects only suggestions from that chat thread.
_Avoid:_ suggestion batch, global suggestion

**Context Scope**  
The explicitly declared information boundary of a Bubble-Menu command: selection only, the active document, or the active document together with deliberately selected workspace context.
_Avoid:_ implicit context, extended-context flag

**Document**
One workspace file identified by its browser file handle, even when it is presented through multiple Explorer views or its path changes. A Document is text-editable or a PDF with editable native annotations; File Entries, Directory rows, Favorites, editor tabs, and checked context refer to the same Document.
_Avoid:_ file path, File Entry, Directory file

**PDF Annotation**
A native annotation attached to a PDF Document. Highlights and Comment Highlights anchor to selected text; FreeText and Ink are placed on the page. Imported and locally created annotations are equally editable and removable where PDF.js supports them, and every change makes the Document dirty until the writer uses the PDF header's explicit Save control to persist it.
_Avoid:_ viewer-only markup, local note

**Comment Highlight**
A PDF Annotation that combines a visible Highlight with an attached native plain-text note, so its text reference is visible in compatible PDF readers.
_Avoid:_ unanchored comment, invisible note

**PDF Chapter Navigation**
The PdfViewerTab's chapter navigation, with the same interaction model as the text editor's chapter navigation. It is populated only from the PDF's embedded Outline, preserves every Outline depth, and is absent when no Outline exists.
_Avoid:_ inferred PDF chapters, reconstructed table of contents

**PDF Page Navigation**
Navigation by the PDF's physical, one-based page number, shown as an input followed by the total page count (`[page] / n`). It does not use PDF Page Labels.
_Avoid:_ printed page number, page label

**PDF Initial Zoom**
The PdfViewerTab's initial zoom level, which fits the page width to the available editor area.
_Avoid:_ fixed 100% zoom

**PDF Selection Menu**
The contextual, extensible action surface for the current selectable text range in a PDF Document. It exposes only currently available selection-scoped actions; adding the selection to chat is non-mutating, while annotation and AI actions retain their own capability and permission gates.
_Avoid:_ AI selection menu, PDF toolbar

**PDF Text Selection Attachment**
An immutable chat attachment containing the exact text explicitly selected from a PDF Document. It is context-only rather than a PDF Annotation or rewrite target, and remains part of the chat message after the browser selection disappears.
_Avoid:_ PDF Highlight, editable PDF selection, transient PDF context

**PDF Source Citation**
A reference in a Chat answer to an excerpt in the immutable snapshot of an attached complete PDF Document. It lets the writer inspect the supporting excerpt and navigate to its source; it does not assert that the answer interprets the excerpt correctly.
_Avoid:_ PDF Annotation, confidence score

**PDF Highlight Palette**
The standard PDF.js Highlight colors: yellow, green, blue, pink, and red. Writers choose one when creating or editing a Highlight.
_Avoid:_ custom Writing IDE color palette

**PDF Highlight List**
The right-side, per-PDF list of all native text-anchored Highlights in reading order. It is a navigational and source-selection view of saved PDF Annotations, not an alternative annotation store; a Highlight without extractable text remains navigable but cannot be selected as context.
_Avoid:_ annotation database, comments sidebar, drawing list

**Highlight Context Selection**
The explicit, session-only selection of entries in a PDF Highlight List for use as chat context. It survives switching open tabs but is cleared when its PDF tab closes or the app restarts, and it never changes or is saved into the PDF.
_Avoid:_ saved PDF selection, automatic PDF context

**Prioritized PDF Highlight Context**
The selected full Highlight texts, identified with their PDF Document and physical page, supplied to chat before that PDF's ordinary extracted text. It has a reserved share of the PDF context budget; an inactive PDF contributes only these explicitly selected passages unless the Document is otherwise selected as context.
_Avoid:_ duplicate PDF context, implicit full-document context

**Protected PDF**
A PDF Document that is password-protected, modification-restricted, or signed in a way that forbids changes. Password-protected PDFs are not opened in the first PdfViewerTab release; the other Protected PDFs open read-only with annotation actions disabled.
_Avoid:_ editable PDF, password prompt

**Image-only PDF**
A PDF Document without selectable text. It remains viewable and eligible for best-effort chat text extraction, but cannot receive text-anchored PDF Annotations. Page-positioned FreeText and Ink remain available when PDF permissions allow them.
_Avoid:_ OCR-supported PDF, annotatable PDF

**PDF Annotation Popover**
The context-near panel opened by selecting a PDF Annotation. It supports editing a Comment Highlight's note or color and removing the annotation, using the visual language of suggestion cards.
_Avoid:_ comments sidebar, annotation inspector

**PDF Annotation Undo**
The immediate reversal action offered after a PDF Annotation is deleted, without a blocking confirmation dialog.
_Avoid:_ delete confirmation dialog, permanent delete

**Explorer Entry**  
A user-opened top-level item in the Explorer. An Explorer Entry is either a Directory or an individual file and is independent of the other open entries.
_Avoid:_ workspace root, folder entry

**File Entry**  
An Explorer Entry for one individual editable file. File Entries are shown in the Files section above Directories.
_Avoid:_ loose file, root file

**Favorite**
A persistent quick-access reference to one editable file. A Favorite remains available independently of the File Entry or Directory from which it was created.
_Avoid:_ pinned file, bookmark

**Favorite Tile**
A compact tile in the Favorites section above Files. Opening it adds or focuses the referenced file in the Editor without resetting the current working set.
_Avoid:_ quick-entry tile, recent file

**Directory**  
An Explorer Entry for an opened filesystem path and its recursively displayed contents. Directories are shown below File Entries and are not renamed or deleted by Explorer actions; their context menu can create a File or Folder at the Directory root.
_Avoid:_ folder, workspace root

**Folder**  
A directory node contained inside a Directory. Folders retain the existing create, rename, move, and delete actions; their context menu can create a File or Folder inside the Folder.
_Avoid:_ Directory

**Close Explorer Entry**  
Remove an Explorer Entry from the Explorer together with all editor tabs belonging to it. Closing a Directory never renames or deletes its filesystem path; unsaved editor changes require confirmation before closing.
_Avoid:_ delete Directory, hide entry
