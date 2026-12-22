## What to build

Integrate **React Complex Tree** as the foundation for the Explorer panel. Replace the current flat file list with a proper hierarchical tree that supports unlimited nesting, keyboard navigation, and drag-and-drop.

## Acceptance criteria

- [x] React Complex Tree is installed and configured.
- [x] Workspace files/folders render as a hierarchical tree (not flat list).
- [ ] Folder expand/collapse works and open state persists per folder.
- [ ] Current selection behavior is preserved (selected file in editor).

## Notes

React Complex Tree bietet:
- Unbegrenzte Schachtelung
- Drag-and-Drop Support
- Tastatursteuerung
- Offene Dokumentation fÃ¼r Checkbox-Integration

## Blocked by

- [issues/done/001-local-workspace-3-panel-layout.md](001-local-workspace-3-panel-layout.md)

## Progress

- [x] Library installiert (`react-complex-tree` v2.6.1)
- [x] `RCTTreeData` Interface definiert
- [x] `buildTreeData()` Konvertierungsfunktion implementiert
- [x] `convertToRCTFormat()` fÃ¼r Items-Extraktion implementiert
- [x] Tests fÃ¼r Konvertierungsfunktionen

## Dependencies

This issue is the **foundation** for:
- [ ] Checkbox-Selektion mit Kaskadierung
- [ ] ActionToolbar (New File/Folder erstellen)
- [ ] Drag-and-Drop Umbenennung
