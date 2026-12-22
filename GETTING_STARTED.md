# Welcome to Writing IDE

Writing IDE is a local-first workspace for writing with AI. Open Markdown files and PDFs from your computer, work with them in the editor, and use selected passages or complete documents as context for Chat. Your files remain on your device unless you include their content in an AI request; request content is processed by the configured chat server and model provider.

The example project is read-only. To edit and save your own documents, open a Directory or an individual File from the Explorer.

## Get started

1. **Use a supported browser.** Open Writing IDE in a Chromium-based browser such as Chrome, Edge, or Brave. Direct file access depends on the browser's File System Access API. In Brave, you may need to enable `brave://flags/#file-system-access-api` and restart the browser.
2. **Add your Gemini API key.** Open Settings from the application menu, enter your key, and choose a model. You can create a key in the [Google AI Studio API key page](https://aistudio.google.com/api-keys).
3. **Open your work.** In the Explorer, open one or more Directories or individual Files. Writing IDE remembers granted entries locally in your browser.
4. **Start writing.** Open or create a Markdown file. Changes are saved automatically when the active workspace is writable.
5. **Ask Chat.** Ask a question in the Composer. The active document is available as context, and you can select additional Markdown files, PDFs, or saved PDF highlights in the Explorer and PDF reader.

## Explorer and document context

The Explorer can keep multiple Directory and File entries open at once. Use its checkboxes to add sources to the next Chat message. Context is prioritized as follows:

1. selected text;
2. the active document;
3. manually selected documents and PDF highlights.

Attachments are snapshots for a specific message. They do not give the model access to your filesystem, and earlier snapshots do not automatically change when you edit a file.

## Markdown editor

Markdown documents open in the central editor with formatting controls, tables, links, and reviewable AI Suggestions. Suggestions show proposed replacements in the document so you can inspect, accept, reject, or adjust them while retaining control of the final text.

## PDF reader

PDFs open directly in Writing IDE. You can navigate and search pages, follow document links, select and copy text, and annotate with highlights, freehand ink, or free text. Save the PDF to persist supported annotation changes.

Text selections can be added or sent to Chat from the PDF Bubble Menu. Saved text highlights can also be selected as precise Chat sources; their page and highlight identity stay attached so you can return to the cited location from the conversation.

## Bubble Menu

Select text in a Markdown document or PDF to open the Bubble Menu:

- **Correct** creates focused, reviewable Suggestions for spelling, grammar, and punctuation.
- **Add to chat** places the selection in the Composer so you can add your own question before sending.
- Turn on **Auto send** in Chat to change this action to **Send to chat** and immediately start a new request.
- Custom actions from Prompt Builder can either edit selected Markdown text with Suggestions or start a new Chat Thread from a Markdown or PDF selection.

Bubble actions use the captured selection and the active document as context. A Markdown rewrite is tied to the selected range so unrelated edits can continue safely.

## Slash commands

Type `/` in the Chat Composer to discover available commands.

- **`/edit`** turns the request into reviewable Suggestions for the active Markdown document. Add an instruction after the command, for example `/edit make this paragraph more concise`.
- Custom commands can return either a normal Chat answer or Suggestions. Create them in Prompt Builder.

Ordinary messages remain normal Chat requests. A Suggestions command requires an editable Markdown document because its result must be anchored to a document.

## Prompt Builder

Open **Prompt Builder** from the left menu to configure Writing IDE's AI behavior in one place. You can edit:

- the system prompt used for Chat;
- the built-in `/edit` and **Correct** instructions;
- custom Bubble Menu actions;
- custom Chat Composer slash commands; and
- the per-request attachment character budget.

Valid changes are saved automatically in this browser and become active across the application. The status at the top shows whether the configuration is loading, saving, saved, invalid, or could not be saved. You can also export the complete configuration as Markdown, import it again, or restore all defaults.

## Chat and streaming

Chat responses stream into the current Thread as they are generated. You can switch Threads while a response continues in the background and return later without losing it. Use **Stop** to cancel the request that belongs to that Thread.

Turn on **Auto send** at the bottom of Chat when you want **Add to chat** selections to be sent immediately. Leave it off when you want to collect a passage in the Composer, add an instruction, or combine it with other sources first.

## Local data and privacy

Workspace permissions, application settings, Prompt Builder configuration, and Chat history are stored locally in your browser. When you send an AI request, the prompt and attached source snapshots are processed by the chat server and transmitted to the configured model provider. Feedback submitted through the application is stored by the feedback server and may be accessible to its operator. Review the server and provider policies before sending sensitive content. The interface also loads fonts from Google Fonts when online; the font service receives a network request from your browser.

Do not include confidential material unless you are comfortable sending it to that provider. The attachment character budget in Prompt Builder limits how much source text can be included in each new request.

## Need help?

Open **Onboarding & Help** from the question-mark icon to return to this example project. Use **Feedback** in the left menu for requests and bug reports.

See the repository documentation for more information.
