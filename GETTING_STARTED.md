# Welcome to Writing IDE

You can write a draft, read a PDF, and ask questions about both in one place. Your files stay on your computer. You can start writing and reading without setting up AI.

## Start with your own draft

This example project is read-only. To try editing, open **Explorer** and choose **Open file** to open a Markdown file (`.md`). If you're starting from scratch, choose **Open directory** and create a Markdown file in that folder.

Write a few sentences. Writing IDE saves your changes automatically when it has permission to edit the file.

## PDF reader

Open a PDF in Explorer to read it alongside your work. You can search for a phrase, highlight a passage, draw on the page, or add a note. **Save the PDF** to keep your annotations.

## Try Chat

To use AI, open **Settings** and enter a Gemini API key. You can [get a key from Google AI Studio](https://aistudio.google.com/api-keys). Choose a password to protect your key, select **Save encrypted key**, and make sure the **AI** switch is on.

With your draft open, ask Chat *“Which part of my argument needs an example?”* Writing IDE includes the active document as context. To bring in other sources, check files in Explorer or select saved highlights in the PDF reader.

## Bubble Menus

With AI on, select a passage in an editable Markdown file or a PDF. A small menu appears next to the text.

- **Correct** checks spelling, grammar, and punctuation in your Markdown draft. Review each suggested change and accept or reject it.
- **Add to chat** puts the passage in Chat so you can type your question before sending. For example, select a paragraph in a PDF and ask *“What evidence does the author give for this claim?”* If you turn on **Auto send** in Chat, the button changes to **Send to chat** and sends the passage as soon as you click it.
- **Add your own actions** with **Prompt Builder** in the left menu. For example, create an action called *Explain* with the instruction *“Explain this passage in plain language.”* You can then choose *Explain* from the Bubble Menu whenever you select a passage.

## Local data and privacy

Writing IDE stores your settings, custom prompts, and chat history in this browser. When you use AI, the chat server and model provider process your request. It can include the full active document, even if you selected only a few sentences. Check what's open and which sources you've selected before sending sensitive information.

When you're online, your browser also contacts Google Fonts to load fonts.

## Need help?

Select the question mark (**Onboarding & Help**) in the left menu to return to this example project. You can also [read the documentation on GitHub](https://github.com/Simon96Wa/writing-ide).
