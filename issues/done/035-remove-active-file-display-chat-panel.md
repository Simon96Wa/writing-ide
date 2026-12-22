## What to build

Die Anzeige der aktiven Datei im Chat-Panel entfernen. Aktuell wird die aktive Datei oben im Chat-Panel angezeigt, um dem Benutzer zu zeigen, welches Dokument als Kontext verwendet wird. Diese Anzeige soll entfernt werden.

## Motivation

Der Benutzer sieht bereits in der Quellen-Anzeige neben dem Send-Button welche Dateien als Kontext verwendet werden. Die zusÃ¤tzliche Anzeige oben im Chat-Panel ist redundant und nimmt Platz ein.

## Acceptance criteria

- [x] Die aktive Datei wird nicht mehr oben im Chat-Panel angezeigt.
- [x] Die Quellen-Anzeige neben dem Send-Button bleibt funktional.

## Notes

Die Funktion wurde in [issues/done/002-tiptap-tabs-active-context-selection.md](002-tiptap-tabs-active-context-selection.md) implementiert. Die Anzeige oben im Chat Panel (z.B. "Select a file or check sources...") soll entfernt werden.

Siehe auch: [issues/done/036-active-file-count-send-button.md](036-active-file-count-send-button.md) - Die aktive Datei soll nur noch Ã¼ber die Quellen-Anzeige sichtbar sein.

## Done

- Removed `hasContext` and `activeTab` props from `ChatPanel` component
- Removed context summary section that displayed active file at top of chat panel
- Removed unused `hasContext` variable from `App.tsx`
- Removed context-related CSS classes from `chat.css` (`.context-summary`, `.context-section`, `.context-label`, `.context-pill`, `.context-pill-remove`, `.context-list`)
- Sources count display (`selectedSourcesCount` Quellen) remains functional in the send button area

