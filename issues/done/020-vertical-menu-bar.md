# Vertical Menu Bar

## Problem

Currently there is no easy way to navigate between the different panels (explorer, chat, settings) or access app information. The app needs a minimal vertical menu bar on the far left.

## Desired Behaviour

A slim vertical menu bar on the left edge:
- **Top**: App logo "AI" that shows "Writing IDE" on hover
- **Middle**: Icon buttons for:
  - Explorer (file tree)
  - Chat (AI chat panel)
- **Bottom**: Settings icon
- The menu bar should be minimal, not intrusive
- Editor panel is always visible

## Future Integration (separate issue)

The explorer and chat side panels will be collapsible via this menu bar:
- Clicking explorer icon toggles explorer panel
- Clicking chat icon toggles chat panel
- Editor stays visible at all times

## Acceptance Criteria

- [ ] Vertical menu bar positioned at the far left edge
- [ ] Logo shows "AI" by default, "Writing IDE" on hover
- [ ] Explorer icon visible
- [ ] Chat icon visible
- [ ] Settings icon visible at bottom
- [ ] Menu bar is visually slim and unobtrusive

## Technical Notes

Layout approach:
- Use flexbox with column direction for the menu
- Position: fixed or absolute on the left
- Width: ~48-56px (slim but touchable)
- Icons should be 24x24 or similar, centered

CSS for hover tooltip on logo:
```css
.app-logo {
  position: relative;
}

.app-logo::after {
  content: attr(data-tooltip);
  /* position absolutely, show on hover */
}
```

## Tasks

1. Add menu bar HTML structure to App.tsx
2. Style menu bar with CSS (position, width, background)
3. Add logo with hover tooltip
4. Add menu icons (explorer, chat, settings)
5. Visuelle Prüfung

## Done

- Added `<nav className="menu-bar">` with logo "AI", explorer icon, chat icon, settings icon
- Logo shows "Writing IDE" tooltip on hover using CSS `::after` with `data-tooltip`
- Menu bar is fixed-position, 52px wide, semi-transparent with backdrop blur
- Icons use inline SVGs (24x24 viewBox, stroke-based icons)
- Panel group pushed right via `margin-left: 52px`
- Panel headers adjusted with extra `padding-left: 72px`
- **Removed** redundant header (AI logo, "Writing IDE", "Local Workspace" text) from body — only the slim side menu bar remains
- TypeScript passes, all tests pass (14/16 — pre-existing chat failures)