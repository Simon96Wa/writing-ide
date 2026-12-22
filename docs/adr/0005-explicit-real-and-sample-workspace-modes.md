# Workspace origin and mutability are explicit

The app distinguishes `real` and `sample` workspace modes. The app-owned sample workspace uses `sample://` identifiers and the same file-access interface, but its capabilities prohibit file mutation, refresh, and save; a real workspace is backed by the browser's directory handles.

Capability-based gating prevents a visual tree from being mistaken for writable user data and lets onboarding reuse Explorer and Editor. It adds mode state and adapter code, but prevents sample content, persisted real-workspace state, and browser filesystem authority from being conflated.
