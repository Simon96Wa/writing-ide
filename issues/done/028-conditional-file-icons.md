## What to build

Add file-type icons to the react-complex-tree (RCT) explorer items based on file extension.

## Background

The tree currently renders items without icons, making it hard to distinguish file types at a glance. We use Markdown (.md) and PDF (.pdf) files, so icons should reflect these types.

## Acceptance criteria

- [ ] Markdown files (`.md`) show a distinct icon.
- [ ] PDF files (`.pdf`) show a distinct icon.
- [ ] Folders show a folder icon.
- [ ] Other files show a generic file icon.
- [ ] Icons are CSS-based (inline SVG or background-image) to avoid external dependencies.

## Technical approach

In `ExplorerPanel.tsx`, the `getItemTitle` prop (or the title rendering) can be extended to include an icon element before the filename:

```tsx
getItemTitle={(item) => (
  <span className="tree-title-with-icon">
    <span className={`tree-file-icon tree-file-icon-${getFileExtension(item.data.name)}`} />
    {item.data.name}
  </span>
)}
```

The icon CSS can use the same pattern as `.tree-icon-folder` / `.tree-icon-file` already in `explorer.css` â€” background-image with inline SVG data URIs.

Add a helper `getFileExtension(name: string): string` that returns e.g. `md`, `pdf`, `folder`, `generic`.

## Dependencies

- [issues/done/028-rct-styling-font-background-no-wrap.md](028-rct-styling-font-background-no-wrap.md) â€” RCT integration with styling overrides

## Status

Implemented.

## Key decisions

- Used `renderItemTitle` prop instead of modifying `getItemTitle` because RCT expects `getItemTitle` to return a `string` while `renderItemTitle` accepts a React element.
- CSS icons are inline SVG data URIs to avoid external dependencies.
- `getFileExtension` handles `.md` â†’ `md`, `.pdf` â†’ `pdf`, extensionless â†’ `folder`, everything else â†’ `generic`.

## Files changed

- [ExplorerPanel.tsx](app/src/components/ExplorerPanel.tsx): Added `getFileExtension()` helper, `renderItemTitle` prop with icon span
- [explorer.css](app/src/styles/explorer.css): Added `.tree-file-icon-*` CSS classes with SVG backgrounds for md, pdf, generic
- [ExplorerPanel.test.tsx](app/src/__tests__/ExplorerPanel.test.tsx): Added tests for `getFileExtension`
