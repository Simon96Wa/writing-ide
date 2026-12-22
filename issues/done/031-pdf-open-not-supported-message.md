# PDF-Öffnung: Benutzerfreundliche Fehlermeldung

## Problem Statement

Wenn ein Benutzer eine PDF-Datei im Dokumentenbaum auswählt, passiert nichts. Es gibt keine Rückmeldung, dass PDFs (noch) nicht unterstützt werden.

## Lösung

Beim Klick auf eine PDF-Datei im Baum erscheint ein kurzer Hinweis (Toast/Notification), dass PDFs noch nicht geöffnet werden können.

## Akzeptanzkriterien

- [x] Klick auf PDF-Datei zeigt Meldung: "PDF-Dateien können noch nicht geöffnet werden"
- [x] Meldung ist kurz und nicht-blockierend (z.B. Toast mit Auto-Dismiss nach 3s)
- [x] Meldung erscheint im Chat-Panel oder als Overlay im Editor-Bereich

## Implementierung

- `App.tsx`: `handleOpenFile` zeigt jetzt eine `pdfWarning`-Message für nicht-editable Dateien (PDF) und dismissed nach 3 Sekunden
- `App.tsx`: Neuer State `pdfWarning` hinzugefügt
- `EditorPanel.tsx`: `pdfWarning`-Prop angenommen und als `panel-warning` Banner gerendert
