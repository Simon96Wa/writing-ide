## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Vereinfache den Suggestions-Matcher fuer zusammenhaengende Vorschlags-Batches aus einer einzelnen LLM-Antwort, damit alle Vorschlaege gegen denselben unveraenderten Quelldokument-Stand aufgeloest werden koennen.

Der aktuelle Matcher behandelt jede Suggestion effektiv als strikten Einzel-Match auf dem Live-Text via `textBefore + textToReplace + textAfter`. Das ist fuer viele reale LLM-Antworten zu fragil, besonders wenn benachbarte Suggestions sich gegenseitig im `textBefore` oder `textAfter` referenzieren und dieselben Nachbarzeilen ebenfalls Teil anderer Suggestions im selben Batch sind.

Ziel ist ein einfacherer, batch-orientierter Matcher:

- Alle Ranges werden zuerst gegen einen unveraenderten Snapshot des Editor-Plaintexts aufgeloest.
- `textToReplace` ist das primaere Match-Signal.
- `textBefore` und `textAfter` dienen nur noch zur Disambiguierung bzw. als Hint, nicht mehr als zwingender Vollanker.
- Falls vom Modell mitgeliefert, darf `position` als zusaetzlicher Hint fuer den naechsten Kandidaten genutzt werden.
- Sicherheit bleibt erhalten: mehrdeutige Matches werden weiterhin verworfen.

## Problem

Die folgenden Faelle sind nicht deshalb schwierig, weil der Text "zu kreativ" ist, sondern weil mehrere Suggestions innerhalb derselben LLM-Antwort aufeinander aufbauen:

- Eine Suggestion referenziert im `textBefore` den Text einer vorherigen Listenzeile.
- Eine Suggestion referenziert im `textAfter` den Text einer nachfolgenden Listenzeile.
- Mehrere benachbarte Listenpunkte werden nacheinander uebersetzt oder praezisiert.
- Nach der ersten angewendeten Ersetzung existiert der exakte Drei-Teil-Anker fuer spaetere Suggestions nicht mehr.

Das fuehrt dazu, dass valide Suggestions aus demselben Batch unnoetig gedroppt werden, obwohl `textToReplace` im urspruenglichen Dokument eindeutig vorhanden ist.

## Suggested direction

Der Matcher sollte konzeptionell vereinfacht werden:

1. Snapshot bilden: Vor dem Anwenden aller Suggestions den Plaintext einmal einfrieren.
2. Kandidaten finden: PrimÃ¤r alle exakten Vorkommen von `textToReplace` im Snapshot bestimmen.
3. Kandidaten eingrenzen:
   - Mit `textBefore` und `textAfter` nur noch Nachbarschaft plausibilisieren.
   - Mit `position` den naechstliegenden Kandidaten bevorzugen, wenn vorhanden.
   - Mit Batch-Reihenfolge Overlaps und unplausible Rueckspruenge vermeiden.
4. Erst nachdem alle Suggestions aufgeloest oder verworfen wurden, die Aenderungen auf den Editor anwenden.

Das ist einfacher als ein immer strengerer Kontextanker und passt besser zu der Art, wie LLMs zusammenhaengende Rewrite-Listen produzieren.

## Acceptance criteria

- [x] Suggestions aus einer einzelnen LLM-Antwort werden gegen einen gemeinsamen, unveraenderten Text-Snapshot gematcht.
- [x] Der Matcher kann zusammenhaengende Listen-/Absatz-Suggestions aus demselben Batch aufloesen, auch wenn `textBefore` oder `textAfter` Text enthalten, der durch benachbarte Suggestions ebenfalls ersetzt wird.
- [x] `textToReplace` ist das primaere Match-Kriterium; `textBefore` und `textAfter` sind nur noch Disambiguierungs-Hilfen.
- [x] Bei mehreren identischen `textToReplace`-Vorkommen ohne ausreichende Disambiguierung wird die Suggestion weiterhin sicher verworfen.
- [x] Die Suggestions werden erst nach vollstaendiger Range-Aufloesung als Batch angewendet, damit fruehe Ersetzungen spaetere Matches nicht zerstoeren.
- [x] Tests decken synthetische Beispiel-Batches sowie Faelle mit benachbarten Listenpunkten und gemischter Sprache ab.

## Example data

Use synthetic examples when reproducing this issue.

## Blocked by

[issues/archive/006-out-of-scope-suggestion-cases.md](../archive/006-out-of-scope-suggestion-cases.md)

## Done

- Decisions:
  - Der Matcher arbeitet jetzt batch-orientiert gegen einen eingefrorenen Plaintext-Snapshot statt gegen einen strikten Live-Anchor pro Suggestion.
  - `textToReplace` ist das primaere Match-Signal; `textBefore` und `textAfter` dienen nur noch als weiche Ranking- und Disambiguierungs-Hinweise.
  - Optionales `position` wird als zusaetzlicher Hint unterstuetzt, ohne unsichere Matches zu erzwingen.
  - Dokument-Reloads synchronisieren nicht mehr versehentlich `textToReplace`, damit stale Suggestions korrekt verworfen bleiben.
- Files changed:
  - `app/src/suggestions/matcher.ts`
  - `app/src/suggestions/apply.ts`
  - `app/src/suggestions/parser.ts`
  - `app/src/suggestions/types.ts`
  - `app/src/components/EditorPanel.tsx`
  - `app/src/__tests__/suggestions.test.ts`
  - `app/src/__tests__/EditorPanel.test.tsx`
  - `server/app/main.py`
- Tests:
  - `npm.cmd run test -- src/__tests__/suggestions.test.ts src/__tests__/EditorPanel.test.tsx`
  - `npm.cmd run test -- src/__tests__/ChatPanel.test.tsx`
  - `npm.cmd run typecheck`

