# Editor immer mittig im Panel darstellen

## Problem Statement

Der Tiptap-Editor wird aktuell nicht mittig im Panel dargestellt, sondern klebt am linken Rand. Das führt zu einem unausgewogenen Layout, besonders bei breiten Panels.

## Lösung

Der Editor-Inhalt soll horizontal zentriert im Panel erscheinen, mit einem angemessenen Maximalwert für die Editor-Breite (z.B. 800px), sodass lange Zeilen nicht unlesbar werden.

## Akzeptanzkriterien

- [ ] Editor-Inhalt ist horizontal zentriert im Panel
- [ ] Editor hat eine sinnvolle Maximalbreite (z.B. 800px)
- [ ] Bei schmalen Panels wird der verfügbare Platz genutzt
- [ ] Kein linker Rand / kein "Linkskleben"

## Technische Hinweise

- Betrifft Tiptap-Editor-Konfiguration in `App.tsx` oder Editor-Komponente
- CSS für `display: flex` + `justify-content: center` + `max-width` prüfen
- Mögliche Alternativen: `margin: 0 auto` oder Flexbox im Parent-Container

## Implementierung

### Änderungen

- **[editor.css](app/src/styles/editor.css)**: `.editor-surface` erhält `justify-content: center` für horizontale Zentrierung
- `.editor-content` erhält `max-width: 800px` (anstatt `66.666vw`)
- `.editor-content` erhält `width: 100%` für 반응ische Nutzung des verfügbaren Platzes

### Entscheidungen

- Zentrierung über Flexbox (`justify-content: center` auf `.editor-surface`)
- Maximalbreite 800px für optimale Lesbarkeit bei langen Zeilen
- Volle Breite bei schmalen Panels durch `width: 100%`

### Test Ergebnisse

- TypeScript: ✓ Keine Fehler
- Tests: ✓ 21 passed | 1 skipped

## Status

- [x] Editor-Inhalt ist horizontal zentriert im Panel
- [x] Editor hat eine sinnvolle Maximalbreite (800px)
- [x] Bei schmalen Panels wird der verfügbare Platz genutzt
- [x] Kein linker Rand / kein "Linkskleben"
