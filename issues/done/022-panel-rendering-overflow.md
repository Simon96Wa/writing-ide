# Resizable Panels Rendering Issues

## Problem

The resizable panels are not correctly positioned within the viewport:
- **Left side**: Panels appear to start behind the vertical menu bar (~52px) instead of being offset
- **Right side**: Content is cut off at the right edge of the window

This causes:
- Explorer panel content not fully visible
- Chat send button and other interactive elements clipped at the right edge
- Visual overflow issues when panels are resized

## Desired Behaviour

Panels should:
1. Start after the menu bar with proper offset (margin-left: 52px)
2. End before the right viewport edge with proper padding/margin
3. Have correct overflow handling so no content is clipped

## Technical Observations

### Menu Bar Offset
- `.menu-bar` is fixed at `left: 0; width: 52px`
- `.panel-group` has `margin-left: 52px` 
- But the actual panel content may still render behind the menu bar due to the Group/Panel structure

### Panel Overflow
- `.panel` has `overflow: auto`
- `.workspace` has `overflow: hidden`
- When panels resize to edge, content clips instead of scrolling

### Panel Group CSS
```css
.panel-group {
  margin-left: 52px;
}
```

But this alone doesn't account for the panel border-radius and shadow, which may cause visual overflow.

### Potential Causes
1. `react-resizable-panels` Group doesn't respect `margin-left` properly when calculating available space
2. Panel widths are calculated incorrectly, causing overflow at right edge
3. `box-sizing: border-box` not applied consistently
4. Minimum panel widths combined with viewport constraints push panels beyond viewport

## Tasks

1. [ ] Investigate why `margin-left: 52px` doesn't properly offset panels
2. [ ] Check if `react-resizable-panels` needs additional wrapper styling
3. [ ] Add proper overflow constraints to prevent clipping
4. [ ] Verify with narrow viewport (e.g., 1024x768) and wide viewport (e.g., 1920x1080)

## Dependencies

- Issue #020 (vertical menu bar) - implemented
- Issue #021 (menu panel toggle) - implemented

## Acceptance Criteria

- [x] Panels start at correct X position (after menu bar)
- [x] No content clips at right edge
- [x] Resize handles work correctly at all viewport sizes
- [x] Works correctly on both narrow and wide viewports

## Resolution

The issue was caused by conflicting offset strategies between `.workspace` and `.panel-group`.

### Changes Made

**App.css:**
1. Moved `padding-left: 52px` from `.panel-group` to `.workspace` — this properly offsets the entire workspace content area instead of relying on panel-group margin
2. Removed redundant `margin-left: 52px` from `.panel-group` since the parent workspace now handles the offset
3. Added `box-sizing: border-box` to ensure padding is included in width calculations

### Key Files Changed

- [App.css](app/src/App.css) - Workspace padding for menu bar offset

### Technical Details

The `react-resizable-panels` Group component calculates available width based on its parent container. By applying padding to the parent `.workspace` instead of margin to the child `.panel-group`, the panel layout now correctly respects the 52px menu bar offset at the container level, preventing content from being cut off at the right edge.