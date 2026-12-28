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

The chat server is designed for local development and has not been approved for public deployment. Do not expose it to untrusted networks. It uses permissive CORS and can use a server-side `GEMINI_API_KEY`.

## Data and privacy

File access, settings and chat history use browser storage. Content selected for an AI request passes through the chat server to the configured model provider. The interface requests fonts from Google Fonts when online, which exposes the request to that service. Review the provider and server operator policies before sending sensitive content. See [Getting started](GETTING_STARTED.md) for details.

## Checks and troubleshooting

From `app`, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. If installation fails, check Node and npm versions and ensure Git is available for the PDF.js patch. If chat is unavailable, check that the chat server is running and that a valid key and model are configured.

## Release builds

Settings shows the version embedded in the frontend at build time. The Vite development server shows `Development`; a normal production build without `VITE_APP_VERSION` shows `Unversioned build`. It does not query GitHub, and creating a tag does not change an existing build.

For a release, build from a clean Git checkout of the exact tag (including tags in the checkout), after installing dependencies:

```sh
git fetch --tags
git checkout --detach v1.2.3
cd app
npm ci
npm run build:release -- v1.2.3
```

The release command checks that HEAD has exactly the requested release tag and that the working tree is clean, then sets `VITE_APP_VERSION` for this build only. It accepts tags such as `v1.2.3` and `v1.2.3-beta.1`. Do not set `VITE_APP_VERSION` permanently in the hosting environment or an `.env` file: ordinary builds must not inherit an old release label. Publish the resulting `app/dist` using the existing hosting process; tagging alone does not publish it. The deployment must build the tag itself or deploy the output of this command, rather than independently rebuilding a branch. If the hosting process cannot supply a Git checkout and tags, build in a trusted checkout and deploy its resulting artifact.

Once this workflow is in the release commit, publishing a GitHub Release runs `.github/workflows/release-build.yml` for its tag. It checks out that tag, runs the checks and uploads the built frontend as the `writingi-frontend` workflow artifact (retained for 30 days). Creating a tag without publishing a GitHub Release does not run this workflow. The artifact is not deployed automatically; download it from the workflow run and publish its contents using the hosting process until deployment is configured.

The offline app shell can keep serving an older build until its update is installed. Check the version after accepting the in-app update and reloading, both online and offline.

## License and credits

See [LICENSE](LICENSE), [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md), and [third-party notices](app/public/third-party-notices.txt). Asset and third-party rights are pending confirmation before publication.
