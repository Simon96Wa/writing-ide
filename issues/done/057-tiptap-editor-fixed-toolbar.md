# Issue 057: Tiptap Editor Fixed Toolbar

## Status
Done

## Priority
Medium

## Description
Implement a fixed toolbar for the Tiptap editor that appears above the editor and provides quick access to common formatting and navigation actions. The toolbar should be responsive to the current editor state (e.g., bold button highlighted when text is bold) and organized into logical groups for better UX.

## Requirements

### Toolbar Position & Styling
- Fixed positioning **above the editor**
- Desktop-only (no mobile optimization required initially)
- All buttons use **icons with tooltips on hover** (no visible text labels)
- Visually organized into 5 distinct groups with spacing/separators

### Toolbar Groups (Left to Right)

**Group 1: Undo/Redo**
- Undo button (icon + tooltip)
- Redo button (icon + tooltip)

**Group 2: Style Dropdown**
- Single dropdown button labeled "Style" (or similar)
- Options:
  - Normal Text (paragraph)
  - H1 (Heading 1)
  - H2 (Heading 2)
  - H3 (Heading 3)
- State feedback: dropdown shows current paragraph style
- Tooltip: "Text Style"

**Group 3: Text Formatting**
- Bold button (icon + tooltip)
  - State: highlighted when selection is bold
- Italic button (icon + tooltip)
  - State: highlighted when selection is italic
- Strikethrough button (icon + tooltip)
  - State: highlighted when selection is strikethrough
  - Only show if Strikethrough extension is available
- Link button (icon + tooltip)
  - Opens modal/popover for URL input when clicked
  - State: highlighted when cursor is in a link

**Group 4: Lists**
- Bullet List button (icon + tooltip)
  - State: highlighted when in bullet list
- Ordered List button (icon + tooltip)
  - State: highlighted when in ordered list

**Group 5: Save**
- Save button (icon + tooltip)
- Behavior: Triggers save action (same as Ctrl+S)
- Optionally show unsaved indicator (e.g., dot or visual cue)

### Link Button Behavior
- Clicking "Link" button opens modal/popover with:
  - Text input for URL
  - OK/Cancel buttons
  - Option to remove link if already in one
- Should support pasting URLs

### State Feedback
- Buttons should be visually distinct (e.g., highlighted/active state) when their action applies to current selection
- Disabled buttons if action is not available in current context

## Acceptance Criteria
- [x] Toolbar renders fixed above the editor
- [x] All 5 groups are visually organized with separators
- [x] Undo/Redo buttons work correctly
- [x] Style dropdown shows all options (Normal, H1, H2, H3) and applies selected style
- [x] Bold, Italic, Strikethrough buttons work and show active state
- [x] Link button opens modal/popover with URL input
- [x] List buttons work and show active state
- [x] Save button triggers save (Ctrl+S equivalent)
- [x] All buttons show tooltips on hover
- [x] All buttons show icons (no text labels visible by default)
- [x] Toolbar is responsive to editor state changes
- [x] Desktop layout is clean and organized (no mobile optimization needed)

## Implementation Notes

### Technical Considerations
- Use Tiptap's `useEditor` hook to access editor state and commands
- Leverage `isActive()` method to determine button states
- Consider using a UI library (e.g., Radix UI, Headless UI) for consistent dropdown/modal components
- Implement keyboard shortcuts for all actions where possible
- Ensure toolbar doesn't interfere with editor shortcuts (Ctrl+S, Ctrl+Z, Ctrl+Y, etc.)

### UI/UX Details
- Icon Set: Use consistent icon set (e.g., Lucide, Feather, or similar)
- Spacing: Clear visual separation between groups (e.g., vertical dividers)
- Tooltip: Show tooltip after 500-800ms on hover
- Active State: Use color, background, or border to indicate active buttons
- Save Feedback: Optional: show brief toast notification or unsaved indicator

### Possible Extensions Needed
- Strikethrough (if not already enabled)
- Link management (built-in but may need custom modal)

## Related Issues
- None yet

## Links
- [Tiptap UI Components / Toolbar](https://tiptap.dev/docs/ui-components/primitives/toolbar)
- [Tiptap Keyboard Shortcuts](https://tiptap.dev/docs/guide/keyboard-shortcuts)

## Implementation Notes

### Key decisions made
- Implemented the toolbar as a sticky strip inside the editor stack, above the active editor surface.
- Reused the existing tab save flow by passing the app-level save handler into `EditorPanel` and disabling the toolbar save button when the active tab is already clean.
- Kept the control set desktop-focused and icon-led, with a compact style picker and an anchored link popover instead of a modal.
- Used `StarterKit` link configuration rather than adding a duplicate standalone link extension, which preserved existing editor behavior and avoided duplicate-extension warnings.
- Only render the strikethrough control when the extension is available on the active editor instance.

### Files changed
- `app/src/App.tsx`
- `app/src/components/EditorPanel.tsx`
- `app/src/styles/editor.css`
- `app/src/__tests__/EditorPanel.test.tsx`

### Notes
- Suggestion hover cards and accept/reject flows were kept intact and covered by the existing editor tests after the toolbar landed.
