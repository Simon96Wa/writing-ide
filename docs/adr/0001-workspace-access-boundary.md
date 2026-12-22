# Workspace access remains behind an application-owned boundary

Workspace reads, writes, tree operations, and mutations go through `WorkspaceFileAccess`. The browser implementation owns the File System Access API, while the sample workspace implements the same boundary as a read-only app-owned source. This keeps UI components independent of browser file handles and leaves a future desktop host free to supply another implementation without changing Explorer or Editor behavior.

The trade-off is a broader interface and explicit capability checks, but it prevents browser-specific APIs from spreading into UI code. The current implementation is browser-first; this decision does not commit the project to Electron or another desktop shell.
