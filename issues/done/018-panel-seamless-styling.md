# Panel-Seamless-Styling

## Problem

Aktuell haben Panels Abstände, Ecken-Rundungen und sichtbare Abstände zueinander. Das erzeugt visuellen "Whitespace" zwischen den Panels, der das Layout fragmentiert wirken lässt.

##Desired Behaviour

Panels füllen nahtlos den verfügbaren Platz aus — keine Rundungen, keine Whitespace-Gaps, keine Abstände zum Viewport-Rand. Nur eine dünne vertikale Linie als Trennung zwischen Panels.

## Acceptance Criteria

- [ ] Kein `border-radius` an Panel-Ecken
- [ ] Keine Whitespace-Gaps zwischen Panels (horizontal + vertikal)
- [ ] Kein Padding/Margin zum Fenster-Rand — Panels reichen bis zu allen 4 Rändern
- [ ] Nahtloser Übergang zwischen Panels (nur vertikale Trennlinie)
- [ ] Panel-Hintergründe berühren sich direkt an den Grenzen

## Technical Notes

- react-resizable-panels hat wahrscheinlich `PanelGroup` + `Panel` + `PanelResizeHandle`
- `.app` muss `padding: 0` haben (aktuell `padding: 28px 32px 32px`)
- `.app` muss `gap: 0` haben (aktuell `gap: 24px`)
- `.app-header` muss separat gehandhabt werden — entweder absolut positioniert oder als eigenes Element außerhalb des Panel-Groups
- `border-radius: 0` auf `.panel` setzen
- Gaps zwischen Panels entfernen — evtl. `gap: 0` auf `.panel-group`
- Panels berühren Viewport-Rand direkt — keine Margin/Padding zum Fensterrand
- Optional: dünne vertikale Trennlinie zwischen Panels über `border-right`/`border-left`

## Tasks

- [x] 1. `.app` Padding auf `0` setzen
- [x] 2. `.app` Gap auf `0` setzen
- [x] 3. `.app-header` außerhalb des Panel-Groups positionieren (absolut über Panels)
- [x] 4. `border-radius: 0` auf `.panel` setzen
- [x] 5. `gap: 0` auf `.panel-group` setzen
- [x] 6. Panels berühren sich direkt und reichen bis zum Fenster-Rand
- [x] 7. Saubere vertikale Trennlinie zwischen Panels (6px breit, `--panel-border` Farbe)
- [x] 8. Visuelle Prüfung: kein Whitespace, kein Padding zum Rand

## Implementation Notes

### Changes to `app/src/App.css`:

1. **`.app`**: `padding` von `28px 32px 32px` auf `0`, `gap` von `24px` auf `0`

2. **`.app-header`**: Mit `position: absolute; top: 0; left: 0; right: 0;` über den Panels positioniert, `z-index: 10`, Padding `16px 24px`

3. **`.panel-group`**: `gap: 0` hinzugefügt

4. **`.panel`**: `border-radius` von `var(--radius)` auf `0` geändert

5. **`.panel-header`**: `padding-top` auf `64px` erhöht für Platz unter dem absoluten Header

6. **`.panel-handle`**: Vereinfacht — Hintergrund `--panel-border`, 6px breit, hover-Farbe `--accent`

### Files Changed

- `app/src/App.css`

### Notes

- Der absolute Header überlappt die Panel-Header, daher zusätzliches Top-Padding
- Die Hintergrund-Glows (`.app::before`, `.app::after`) bleiben und sind hinter den Panels sichtbar
- Separator zwischen Panels ist jetzt eine saubere 6px vertikale Linie statt farbigem Gradient
