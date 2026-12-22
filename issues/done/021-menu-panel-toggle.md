# Menu Bar → Panel Toggle

## Problem

The vertical menu bar exists (issue #020) but the explorer and chat icons are not connected to the actual side panels. The icons do nothing when clicked.

## Desired Behaviour

### Icon states
- **Explorer icon**: Active (highlighted) when the explorer panel is visible
- **Chat icon**: Active (highlighted) when the chat panel is visible
- Both icons active when both panels are visible

### Toggle via click
- **Click** on explorer icon → collapses/expands the explorer panel
- **Click** on chat icon → collapses/expands the chat panel
- Panel widths are **persisted** (via existing `localStorage` key `ai-writing-ide:panel-layout`); collapsing stores the current width, restoring restores it

### Editor adapts
- When a side panel collapses, the editor grows to fill the space
- When a side panel expands, the editor shrinks
- **Constraint**: the editor text field must never exceed **2/3 of the total available viewport width** (even when both panels are collapsed to minimum)

## Acceptance Criteria

- [x] Clicking explorer icon collapses/expands explorer panel
- [x] Clicking chat icon collapses/expands chat panel
- [x] Explorer icon shows active state when panel is visible
- [x] Chat icon shows active state when panel is visible
- [x] Panel width is remembered when collapsing (persisted in localStorage)
- [x] Editor grows/shrinks when panels toggle
- [x] Editor text area never exceeds 66% of viewport width (max-width constraint)

## Technical Notes

### Panel collapse approach
- The `react-resizable-panels` `Panel` component has no built-in collapse API
- Options:
  1. **Width = 0**: Set `minSize="0"` and collapse by setting width to `0` via `onLayoutChange` — this keeps the panel in the DOM but invisible
  2. **Conditional render**: Remove the panel from the layout entirely — simpler but loses panel state
- Option 1 is preferred — it preserves panel state and uses the existing layout persistence mechanism

### Persisting collapsed width
- When collapsing: capture current width from `layout` state, store in a separate key (e.g., `ai-writing-ide:panel-sizes`)
- When expanding: restore the captured width from that key
- The `normalizeLayout` function already handles out-of-range values gracefully

### Editor max-width
- CSS: `.editor-content { max-width: 66.666vw; }` or use a container with `max-width: calc(100vw * 0.666)`
- Must account for the menu bar width (~52px) in the calculation
- Alternative: constrain the `.panel--editor` or `.editor-stack` instead of the TipTap ProseMirror surface

### Icon active state
- Track panel visibility via local state `collapsed: { explorer: boolean, chat: boolean }`
- Add `.is-active` CSS class to `.menu-icon` when panel is visible

## Tasks

1. [x] Add `collapsed` state to App.tsx (`{ explorer: boolean, chat: boolean }`)
2. [x] Add `panel-sizes` localStorage key for restoring collapsed widths
3. [x] Add click handler to explorer icon
4. [x] Add click handler to chat icon
5. [x] Add `.is-active` class to icons when panel is visible
6. [x] Implement collapse (width → 0) and expand (width → stored) logic
7. [x] Ensure editor grows with remaining space, max-width 66vw
8. [x] Visuelle Prüfung

## Dependencies

- Requires issue #020 (vertical menu bar) — done

## Implementation Summary

### Files Changed

**app/src/App.tsx**:
- Added `PANEL_SIZES_KEY` constant for persisting collapsed panel widths
- Added `CollapsedState` type `{ explorer: boolean, chat: boolean }`
- Added `loadPanelSizes()` and `savePanelSizes()` functions for persisting collapsed widths
- Added `togglePanel()` function that:
  - On collapse: saves current width to localStorage, sets width to 0
  - On expand: restores saved width from localStorage (or uses default)
- Added `collapsed` state to `App` component
- Modified `handleLayout` to sync collapsed state with actual panel sizes
- Added `handleTogglePanel` callback that calls `togglePanel()` and persists layout
- Updated Explorer button: `onClick={() => handleTogglePanel('explorer')}` and `className={!collapsed.explorer ? 'is-active' : ''}`
- Updated Chat button: `onClick={() => handleTogglePanel('chat')}` and `className={!collapsed.chat ? 'is-active' : ''}`

**app/src/App.css**:
- Added `.menu-icon.is-active` style: `background: rgba(249, 115, 22, 0.15); color: var(--accent);`
- Added `max-width: 66.666vw;` to `.editor-content` to ensure editor never exceeds 66% of viewport

### Key Decisions

1. **Width-based collapse**: Uses width=0 approach (not conditional render) to preserve panel state
2. **Separate storage key**: Uses `panel-sizes` to store collapsed widths separately from full layout
3. **Active state tracking**: Syncs `collapsed` state with actual layout via `handleLayout`
4. **CSS constraint**: Editor max-width via CSS rather than JS calculation for simplicity