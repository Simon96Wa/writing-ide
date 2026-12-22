# Panel-Scroll-Isolation

## Problem

Aktuell scrollt die gesamte Seite, wenn der Inhalt eines Panels größer als die Viewport-Höhe ist. Das führt zu:

- Unerwartetem Scroll-Verhalten beim Arbeiten mit langen Dokumenten
- Layout-Verschiebungen, die den Überblick über die Panels-Struktur erschweren
- Schlechter UX, wenn Panels bereits eigene Scrollbars haben (z.B. Datei-Baum, Chat-History)

##Desired Behaviour

Jedes Panel (Datei-Baum, Editor, Chat etc.) scrollt nur innerhalb seiner eigenen Grenzen. Die Gesamtseite bleibt auf Viewport-Höhe begrenzt und scrollt nicht.

## Acceptance Criteria

- [ ] Panels haben `overflow: auto` oder `overflow: hidden` statt `overflow: visible`
- [ ] Die Gesamtseiten-Höhe ist auf `100vh` begrenzt
- [ ] Kein Panel-Content löst Seitenscroll aus
- [ ] Jedes scrollbare Panel hat eine sichtbare Scrollbar innerhalb seiner Grenzen

## Technical Notes

- 3-Panel-Layout: linker Baum (Panel 1), Editor (Panel 2), rechte Panels (Chat + ggf. mehr)
- CSS `height: 100dvh` oder `100vh` auf dem Root-Container prüfen
- `html, body { overflow: hidden }` könnte nötig sein
- Panels müssen explizite Höhen haben (`flex: 1` mit `overflow: auto`)

## Tasks

1. Root-Layout auf `height: 100dvh` / `overflow: hidden` setzen
2. Panels mit `overflow: auto` und expliziten Höhen ausstatten
3. Style-Inkonsistenzen zwischen Panels bereinigen
4. Testen: Jedes Panel scrollt isoliert, kein Seitenscroll bei langen Inhalten

## Done

1. **index.css**: Added `html, body { height: 100vh; width: 100vw; overflow: hidden }` to prevent page scroll
2. **App.css - `.app`**: Changed `min-height: 100svh` → `height: 100dvh; min-height: 0` — app fills the full viewport height
3. **App.css - `.workspace`**: Changed `min-height: 60vh; overflow-x: auto` → `flex: 1; min-height: 0; height: 100%; overflow: hidden` — workspace fills available space without triggering page scroll
4. **App.css - `.panel`**: Changed `overflow: hidden` → `overflow: auto` — panels scroll internally instead of clipping content

**Key decisions:**
- Used `100dvh` (dynamic viewport height) on `.app` to handle mobile browser地址栏变化
- Used `overflow: auto` on `.panel` (not `overflow: hidden`) so panels get visible scrollbars when content overflows
- `min-height: 0` on `.app` and `.workspace` is critical — flex children need `min-height: 0` to shrink below `min-content` size
- Pre-existing test failures (`sends active editor content…`, `streams assistant responses…`) are unrelated to these CSS changes — they fail on master too

**Files changed:** `app/src/index.css`, `app/src/App.css`
**Blockers:** None
