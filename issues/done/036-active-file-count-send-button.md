## What to build

Die aktive Datei soll in der Anzahl der Quellen neben dem Send-Button berÃ¼cksichtigt werden. Wenn eine Datei im Editor geÃ¶ffnet ist, soll diese automatisch als Quelle gezÃ¤hlt werden.

## Motivation

GemÃ¤ÃŸ User Story 15 soll der Chat standardmÃ¤ÃŸig auf das aktive Dokument verweisen. Die Quellen-Anzeige neben dem Send-Button zeigt dem Benutzer, wie viele Dateien als Kontext ausgewÃ¤hlt sind. Die aktive Datei soll hier mitgezÃ¤hlt werden, auch wenn sie nicht explizit im Explorer angehakt ist.

## Acceptance criteria

- [x] Die Anzahl der Quellen zeigt die aktive Datei mit an, wenn eine Datei im Editor geÃ¶ffnet ist.
- [x] Die Gesamtzahl der Quellen ist korrekt, unabhÃ¤ngig davon ob die Datei explizit angehakt ist oder nicht.

## Notes

Die Quellen-ZÃ¤hlung wurde in [issues/done/002-tiptap-tabs-active-context-selection.md](002-tiptap-tabs-active-context-selection.md) implementiert. Die `selectedSourcesCount` Variable in App.tsx muss angepasst werden, um die aktive Datei mitzuzÃ¤hlen.

HÃ¤ngt zusammen mit: [issues/done/035-remove-active-file-display-chat-panel.md](035-remove-active-file-display-chat-panel.md) - Nach dem Entfernen der redundanten Anzeige soll die Quellen-Anzeige als einzige Informationsquelle dienen.

## Implementation

### Changes made:

**App.tsx** - `selectedSourcesCount` useMemo erweitert:
- ZÃ¤hlt die aktive Datei mit, wenn sie eine editierbare Datei ist und nicht bereits in `checkedFiles` enthalten
- Dies stellt sicher, dass die aktive Datei als Quelle gezÃ¤hlt wird, auch wenn sie nicht explizit im Explorer angehakt ist

### Key decisions:
- Die aktive Datei wird nur einmal gezÃ¤hlt, auch wenn sie sowohl aktiv als auch angehakt ist (`!checkedFiles.has(activeTab.id)`)

