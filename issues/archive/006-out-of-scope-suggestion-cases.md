## Parent

[ADR 0003: Safe anchored rewrite suggestions](../../docs/adr/0003-safe-anchored-rewrite-suggestions.md)

## What to build

Document and handle edge cases where suggestions are not generated or applied, specifically:
- Incomplete or grammatically broken sentences that cannot be matched by the anchored matcher
- Mixed language improvements (e.g., English to German translation/correction)
- Contextual rewrites that depend on surrounding content structure

## Examples of cases not covered

### Case 1: Complex sentence rewrite
```
textBefore: "Modeling = "
textToReplace: "create a specific for a collection. or draw on language patterns itself => by llm"
textAfter: "\n\n# Computational"
textReplacement: "ein spezifisches Modell fÃ¼r eine Sammlung erstellen oder auf Sprachmuster selbst zurÃ¼ckgreifen (mittels LLM)"
reason: "PrÃ¤zisiert unklare Formulierungen und ersetzt informelle AusdrÃ¼cke durch deutsche Begriffe."
```
**Issue**: Sentence fragments with multiple clauses and mixed formatting (arrows, dots) make exact text matching fragile.

### Case 2: Colloquial phrase
```
textBefore: "- "
textToReplace: "Bunch of data"
textAfter: "\n- Give it to machine"
textReplacement: "GroÃŸe Datenmenge"
reason: "Informellen englischen Ausdruck durch prÃ¤ziseren deutschen Begriff ersetzen."
```
**Issue**: Mixed language context makes detection problematic; inline list item changes are difficult to anchor.

### Case 3: Informal English to German
```
textBefore: "- "
textToReplace: "Give it to machine"
textAfter: "\n- Machne gives result"
textReplacement: "Daten in die Maschine eingeben"
reason: "Informellen englischen Ausdruck durch prÃ¤zisere deutsche Formulierung ersetzen."
```
**Issue**: Similar to Case 2; also note typo in textAfter ("Machne" instead of "Machine").

## Acceptance criteria

- [ ] Document all identified patterns of suggestions that fail to anchor/match
- [ ] Extend anchored matcher to handle:
  - [ ] Sentence fragments with mixed punctuation/formatting
  - [ ] List item corrections (with proper context detection)
  - [ ] Language mixing (ENâ†’DE corrections)
- [ ] Consider fallback strategies (e.g., fuzzy matching for low-confidence cases)
- [ ] Add tests covering these edge cases

## Blocked by

[issues/done/003-anchored-matcher-apply-suggestions.md](../done/003-anchored-matcher-apply-suggestions.md)



<suggestions>
[
  {
    "textBefore": "- Data Analyses with ",
    "textToReplace": "RQ",
    "textAfter": " and Tools",
    "textReplacement": "Research Questions (RQ)",
    "reason": "AbkÃ¼rzung erlÃ¤utern",
    "position": 304
  },
  {
    "textBefore": "- ",
    "textToReplace": "Test",
    "textAfter": "\n",
    "textReplacement": "Anwendung / Fallstudie",
    "reason": "Vagen Punkt prÃ¤zisieren",
    "position": 336
  },
  {
    "textBefore": "- ",
    "textToReplace": "\"Counting stuff in documents\"",
    "textAfter": "\n",
    "textReplacement": "Quantitative Analyse von Textelementen",
    "reason": "Informelle Formulierung prÃ¤zisieren",
    "position": 474
  },
  {
    "textBefore": "patterns ",
    "textToReplace": "betwen",
    "textAfter": " words and cluster them",
    "textReplacement": "between",
    "reason": "Tippfehler korrigieren",
    "position": 671
  },
  {
    "textBefore": "Modeling = ",
    "textToReplace": "create a specific for a collection.",
    "textAfter": " or draw on language patterns itself",
    "textReplacement": "Erstellung eines spezifischen Modells fÃ¼r eine Sammlung.",
    "reason": "Vage Formulierung klÃ¤ren",
    "position": 716
  },
  {
    "textBefore": "- ",
    "textToReplace": "Machne gives result",
    "textAfter": "\n",
    "textReplacement": "Maschine liefert Ergebnis",
    "reason": "Tippfehler korrigieren",
    "position": 910
  },
  {
    "textBefore": "Data reduction for ",
    "textToReplace": "making it comprehensive",
    "textAfter": "\n",
    "textReplacement": "KomplexitÃ¤tsreduktion und bessere Ãœbersichtlichkeit",
    "reason": "Genauere Formulierung wÃ¤hlen",
    "position": 958
  }
]
</suggestions>


13.10.2025

Google Folder: Comp-txt-analysis â€“ Google Drive

Text as Data book as inspiration and motivation

Essay 10 Seiten:





Data Analyses with RQ and Tools



Review of a method



Test

What is text data?





connection between topics





word frequency



assigning label => coding



"Counting stuff in documents"





Interpret counts



LLM is about prediction => based on texts and words





correlations between documents



Not only counting words plain, but see patterns betwen words and cluster them

Modeling = create a specific for a collection. or draw on language patterns itself => by llm

Computational





for automatization and scaling

Three stage process:





Bunch of data



Give it to machine



Machne gives result

Data reduction for making it comprehensive

Use twitter for polling 
