# Acknowledgments

This project uses the following open-source software and services. The direct dependency versions and licenses below were checked against the installed package metadata after a fresh installation.

## Production Dependencies

| Package | Installed Version | License |
| --- | --- | --- |
| [@ai-sdk/google](https://ai-sdk.dev/docs) | 4.0.63 | Apache-2.0 |
| [@ai-sdk/react](https://ai-sdk.dev/docs) | 4.0.95 | Apache-2.0 |
| [@assistant-ui/ai-sdk](https://www.assistant-ui.com/) | 0.0.4 | MIT |
| [@assistant-ui/react](https://www.assistant-ui.com/) | 0.15.17 | MIT |
| [@assistant-ui/react-markdown](https://www.assistant-ui.com/) | 0.14.14 | MIT |
| [@fontsource/ibm-plex-sans](https://fontsource.org/fonts/ibm-plex-sans) | 6.0.1 | OFL-1.1 |
| [@fontsource/jetbrains-mono](https://fontsource.org/fonts/jetbrains-mono) | 6.0.1 | OFL-1.1 |
| [@tiptap/core](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/extension-list](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/extension-table](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/extension-table-of-contents](https://tiptap.dev/docs/editor/extensions/functionality/table-of-contents) | 3.31.3 | MIT |
| [@tiptap/extensions](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/markdown](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/pm](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/react](https://tiptap.dev) | 3.31.3 | MIT |
| [@tiptap/starter-kit](https://tiptap.dev) | 3.31.3 | MIT |
| [ai](https://ai-sdk.dev/docs) | 7.0.92 | Apache-2.0 |
| [pdfjs-dist](https://mozilla.github.io/pdf.js/) | 6.3.289 | Apache-2.0 |
| [react](https://react.dev/) | 19.2.5 | MIT |
| [react-complex-tree](https://rct.lukasbach.com/) | 2.6.1 | MIT |
| [react-dom](https://react.dev/) | 19.2.5 | MIT |
| [react-resizable-panels](https://react-resizable-panels.vercel.app/) | 4.11.0 | MIT |
| `remark-gfm` | 4.0.1 | MIT |
| [yaml](https://eemeli.org/yaml/) | 2.9.1 | ISC |

## Development Dependencies

| Package | Installed Version | License |
| --- | --- | --- |
| [@eslint/js](https://eslint.org) | 10.0.1 | MIT |
| [@testing-library/jest-dom](https://github.com/testing-library/jest-dom#readme) | 6.9.1 | MIT |
| [@testing-library/react](https://github.com/testing-library/react-testing-library#readme) | 16.3.2 | MIT |
| [@testing-library/user-event](https://github.com/testing-library/user-event#readme) | 14.6.1 | MIT |
| [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node) | 24.12.2 | MIT |
| [@types/react](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react) | 19.2.14 | MIT |
| [@types/react-dom](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react-dom) | 19.2.3 | MIT |
| [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#readme) | 6.0.1 | MIT |
| [eslint](https://eslint.org) | 10.17.0 | MIT |
| [eslint-plugin-react-hooks](https://react.dev/) | 7.1.1 | MIT |
| `eslint-plugin-react-refresh` | 0.5.2 | MIT |
| [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB) | 6.2.5 | Apache-2.0 |
| `globals` | 17.6.0 | MIT |
| `jsdom` | 29.1.1 | MIT |
| [typescript](https://www.typescriptlang.org/) | 6.0.3 | Apache-2.0 |
| [typescript-eslint](https://typescript-eslint.io/packages/typescript-eslint/) | 8.77.0 | MIT |
| [vite](https://vite.dev) | 8.4.5 | MIT |
| [vitest](https://vitest.dev) | 4.1.12 | MIT |

## External Services

- Google Gemini API for chat and suggestion generation.
- Vercel AI SDK for model integration and streaming support.

## Additional Attribution

- [Bootstrap Icons](https://icons.getbootstrap.com/) by the Bootstrap Authors are used in the interface under the MIT license. The license text is included in the third-party notices.

Installed production dependency license and notice texts are collected in [third-party notices](app/public/third-party-notices.txt). Some optional packages and upstream notices require further review before distribution.

- [caniuse-lite](https://github.com/browserslist/caniuse-lite), by Ben Briggs and contributors, is a transitive development dependency containing browser compatibility data. It is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Review applicable attribution requirements when distributing this material.

## Notes

- The dependency lockfile records transitive packages; their license and notice obligations require separate review.
- PDF.js is distributed under Apache-2.0. The repository includes a local patch to its worker files; preserve upstream license and attribution notices.
- The provenance and rights of project assets, examples, fixtures and third-party material require confirmation before publication.
