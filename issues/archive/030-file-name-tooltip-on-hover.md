# Tooltip bei Hover im Dokumentenbaum

## Problem Statement

Lange Dateinamen werden im Dokumentenbaum wegen `text-overflow: ellipsis` gekürzt. Der vollständige Name ist nicht sichtbar, was besonders bei langen Pfaden oder Dateinamen problematisch ist.

## Lösung

Bei Hover über einen gekürzten Eintrag im Baum soll ein Tooltip mit dem vollständigen Dateinamen angezeigt werden.

## Akzeptanzkriterien

- [ ] Hover über einen gekürzten Dateinamen zeigt Tooltip mit dem vollständigen Namen
- [ ] Tooltip erscheint nach kurzer Verzögerung (z.B. 500ms)
- [ ] Tooltip verschwindet, wenn der Hover endet
- [ ] Kein Tooltip bei Dateinamen, die vollständig angezeigt werden

## Archiviert: Probleme bei der Implementierung

### Problem 1: Truncation-Detection funktioniert nicht zuverlässig
- `scrollWidth > clientWidth` liefert inkonsistente Ergebnisse
- Subpixel-Rendering kann `clientWidth` leicht anders erscheinen lassen
- `ResizeObserver` wird getriggert aber die DOM-Größen sind noch nicht aktualisiert

### Problem 2: react-resizable-panels ResizeObserver-Konflikt
- Wenn der Benutzer das Panel resize, wird die Breite des Tree-Items geändert
- Der `ResizeObserver` in TitleWithTooltip löst aus, aber die neue Breite ist noch nicht gepaintet
- Selbst mit `requestAnimationFrame` ist das Timing unzuverlässig

### Problem 3: CSS-Overflow-Verhalten
- `.rct-tree-item-text` hat `overflow: hidden` und `text-overflow: ellipsis`
- Die actual sichtbare Breite hängt vom Parent-Container ab
- `clientWidth` gibt die richtige Breite nur zurück wenn das Layout complete ist

### Mögliche Lösungsansätze (für später):
1. **CSS-only**: `title`-Attribut auf dem Button setzen - aber das zeigt den Tooltip bei jedem Hover
2. **MutationObserver statt ResizeObserver**: auf text-Änderungen achten
3. **Library-Integration**: prüfen ob react-complex-tree eine built-in Lösung hat
4. **Fixed width approach**: die Breite des Text-Elements explizit setzen und dann prüfen
