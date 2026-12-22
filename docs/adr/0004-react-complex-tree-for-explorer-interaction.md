# React Complex Tree owns generic Explorer interaction

The Explorer uses React Complex Tree for hierarchical rendering, keyboard interaction, controlled focus and expansion state, inline rename, and drag-and-drop. The application retains ownership of the file-tree model, workspace mutations, context-file selection, validation, confirmations, and sample-workspace restrictions.

This avoids rebuilding difficult tree interactions while keeping filesystem authority and product rules outside a UI library. Custom rendering is intentionally limited to app-specific rows, context controls, and menus.
