# Remove checked files via X button in chat panel

## Problem

Currently, users can only add files to the checked files set via the checkboxes in the explorer tree. There is no way to remove a checked file without unchecking it in the explorer tree (which requires scrolling back).

## Solution

Add an X button to each checked file pill in the chat panel's context summary, allowing quick removal without navigating back to the explorer.

## Acceptance criteria

- [ ] Each checked file pill in the chat panel shows an X button
- [ ] Clicking X removes the file from the checked files set
- [ ] The explorer tree checkbox updates to reflect the removal
- [ ] The chat context updates immediately when a file is removed

## Technical approach

1. In the chat panel's context summary, wrap each checked file pill in a container that includes an X button
2. Add `onRemoveCheckedFile(id: string)` callback to clear a file from `checkedFiles`
3. Pass this callback to the context summary component
4. Style the X button to be visible but not intrusive

## Blocked by

- None - can start immediately