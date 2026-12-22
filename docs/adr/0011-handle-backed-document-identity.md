# Documents use handle-backed identity across Explorer views

A Document is identified by filesystem-handle equality rather than by its current path or a File Entry id. File Entries, Directory rows, Favorites, tabs, and checked context are views or references to that same Document; the identity survives rename, move, and reopening through another Explorer Entry. This replaces path- and view-specific identity because those identifiers create competing state for one physical file, while requiring a backward-compatible migration of persisted Explorer metadata.
