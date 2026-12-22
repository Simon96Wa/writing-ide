# Padding im Dokumentenbaum reduzieren

## Problem Statement

Der Dokumentenbaum hat aktuell zu viel Padding links und rechts. Das führt dazu, dass der Baum nicht bis zum Panel-Trennstrich reicht und unnötig viel ungenutzten Platz verschwendet.

## Lösung

Padding des Baums so anpassen, dass:
- Der Baum sich nach **rechts** bis zum Panel-Trennstrich erstreckt
- Nach **links** nur noch minimaler Platz bleibt (~4px)
- Der vorhandene Platz effizient für Dateinamen genutzt wird

## Akzeptanzkriterien

- [x] Linker Padding im Baum auf ~4px reduziert
- [x] Rechter Padding entfernt, sodass der Baum bis zum Panelrand reicht
- [x] Kein visuelle Overflow oder Abrollen durch das Padding
- [x] Checkbox, Icon und Text bleiben sichtbar und ausrichtbar

## Technische Hinweise

Betrifft CSS im Explorer Panel:
- `.rct-tree-container` oder `.rct-tree` → Padding links/rechts
- Alternativ `.rct-tree-item` → Margin/Padding
- Evtl. `overflow: hidden` am Container prüfen

## Blocked by

Keine Abhängigkeiten.

---

## Abnahme

- [x] Implementiert in `app/src/styles/explorer.css`
- Padding reduziert auf `18px 0 22px 4px` (oben, rechts, unten, links)
