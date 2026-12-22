# Writing IDE

Writing IDE is a local-first writing workspace for Markdown and PDF documents, with chat and reviewable AI-assisted editing. It supports browser-based file access, PDF annotations, document context and configurable prompts. See [Getting started](GETTING_STARTED.md) for a feature guide.

## Requirements

Use a Chromium-based browser with the File System Access API. Development was checked with Node.js 24 and npm 11. The lockfile and dependency requirements govern other versions.

## Run locally

From the repository root:

```sh
cd app
npm ci
npm run chat:server
```

In a second terminal, run `cd app` and `npm run dev`, then open the address shown by Vite. The development server proxies API requests to the chat server on port 8002. Configure a Gemini API key and model in Settings for provider-backed chat. Never commit API keys.

The chat server is designed for local development and has not been approved for public deployment. Do not expose it to untrusted networks. It accepts feedback requests without user authorization, uses permissive CORS and can use a server-side `GEMINI_API_KEY`.

## Data and privacy

File access, settings and chat history use browser storage. Content selected for an AI request passes through the chat server to the configured model provider. Submitted feedback is stored by the feedback server. The interface requests fonts from Google Fonts when online, which exposes the request to that service. Review the provider and server operator policies before sending sensitive content. See [Getting started](GETTING_STARTED.md) for details.

## Checks and troubleshooting

From `app`, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. If installation fails, check Node and npm versions and ensure Git is available for the PDF.js patch. If chat is unavailable, check that the chat server is running and that a valid key and model are configured.

## License and credits

See [LICENSE](LICENSE), [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md), and [third-party notices](app/public/third-party-notices.txt). Asset and third-party rights are pending confirmation before publication.
