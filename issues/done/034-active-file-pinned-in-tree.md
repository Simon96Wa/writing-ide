# Aktive Datei im Dokumentenbaum als "gepinnt" anzeigen

## Kontext

Derzeit wird das aktive File im Dokumentenbaum wie jede andere Datei behandelt — mit einer Checkbox zur Auswahl. Es gibt keine visuelle Kennzeichnung dafür, dass diese Datei automatisch im AI-Kontext enthalten ist.

## Idee

Wenn eine Datei das aktive File im Editor ist, soll im Dokumentenbaum statt der Checkbox eine **Pinnnadel** angezeigt werden. Dies signalisiert dem Benutzer:
- Diese Datei ist "gepinnt" / immer ausgewählt
- Sie ist Teil des aktuellen AI-Kontexts
- Die Checkbox ist hier nicht nötig, weil die Datei nicht deaktiviert werden kann

## Design-Optionen

1. **Statt Checkbox → Pinnie-Icon** (z.B. 📌 oder Lucide `Pin`)
   - Einfach und eindeutig
   - Leicht verständliche Metapher

2. **Checkbox mit Pin-Overlay** — nicht empfohlen, da visuell überladen

3. **Tooltip erklärt "Aktive Datei / Active file"** — begleitend zur Pinnnadel

## Akzeptanzkriterien

- [x] Aktive Datei zeigt Pinnnadel-Icon statt Checkbox
- [x] Beim Klick auf die Pinnnadel passiert nichts (nicht deaktivierbar)
- [x] Aktive Datei bleibt gepinnt, auch wenn der Benutzer andere Dateien an-/abwählt
- [x] Hover-Tooltip: "Aktive Datei" (oder analog zu anderen Tooltips im System)

## Implementierung

### Geändert

**ExplorerPanel.tsx**:
- `renderItemTitle` prüft jetzt ob `String(item.index) === activeFileId`
- Bei aktiver Datei: Pin-Icon statt Checkbox
- Pin-Icon ist nicht klickbar (kein onChange)
- Dokument-Icon bleibt erhalten (nicht überschrieben)

**explorer.css**:
- `.tree-file-icon-pin` CSS-Klasse mit Pin-Icon-SVG (orange #f97316)

### Technische Details

- Pin-Icon nur bei Files (nicht bei Ordnern)
- Dokument-Icon wird separat gerendert, nicht überschrieben
- Tooltip "Aktive Datei" via `title` Attribut
- Spacer-Klasse `.tree-pin-spacer` sorgt für gleiche Breite wie Checkbox