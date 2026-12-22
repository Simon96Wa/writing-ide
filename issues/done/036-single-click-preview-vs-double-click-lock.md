# Single-Click Preview vs. Double-Click Lock im Dokumentenbaum

## Konzept

- Preview = letzter Tab: Es gibt genau einen Preview-Tab, und er steht immer ganz rechts.
- Single-Click: Datei wird im Preview-Tab geoeffnet. Existiert schon ein Preview-Tab, wird dessen Inhalt ersetzt.
- Double-Click:
  - Auf die Preview-Datei: Der Preview-Tab wird zu `isPinned=true`.
  - Auf eine andere Datei: Ein neuer locked Tab wird vor dem Preview eingefuegt.
- Locked Tabs stehen immer vor dem Preview und koennen nicht durch Single-Click ersetzt werden.
- MAX_TABS:
  - Single-Click ersetzt bei vollem Limit den Preview-Tab.
  - Double-Click auf eine neue Datei verdraengt den aeltesten locked Tab.

## Akzeptanzkriterien

- [x] Single-Click oeffnet eine Datei im Preview-Tab.
- [x] Single-Click bei vollen Tabs ersetzt den Preview-Tab.
- [x] Double-Click auf die Preview-Datei lockt den bestehenden Tab.
- [x] Double-Click auf eine andere Datei fuegt einen locked Tab vor dem Preview ein.
- [x] Double-Click bei vollen Tabs verdraengt den aeltesten locked Tab.
- [x] Preview-Tabs haben eine eigene Farbe und kursiven Text.
- [x] Der letzte Tab ist immer der Preview-Tab.
- [x] Locked Tabs vor dem Preview koennen nicht durch Single-Click ersetzt werden.
- [x] Der X-Button schliesst sowohl Preview- als auch locked Tabs.
- [x] Das Pin-Icon fuer aktive locked Dateien im Dokumentenbaum bleibt erhalten.

## Umsetzung

- `OpenTab.isPinned` eingefuehrt und in `openTabs` persistiert.
- Preview- und locked-Logik in `App.tsx` fuer Reuse, Promotion und MAX_TABS ergaenzt.
- `ExplorerPanel.tsx` nutzt Single-Click fuer Preview und `react-complex-tree` `onPrimaryAction` fuer Double-Click-Lock.
- Der Preview-Single-Click ist mit einem kurzen `50ms`-Puffer gegen Double-Clicks abgegrenzt.
- `EditorPanel.tsx` und `editor.css` markieren Preview-Tabs visuell.
- Tests fuer Preview-Reuse, Double-Click-Lock, MAX_TABS-Eviction und Persistenz wurden erweitert.

## Verification

- `npm.cmd test -- --run`
- `npm.cmd run typecheck`
