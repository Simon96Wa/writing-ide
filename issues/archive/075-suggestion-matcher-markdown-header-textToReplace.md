## Problem

Der Suggestion Matcher findet `textToReplace` nicht, wenn der Text eine Markdown-Überschrift ist. Beispiel: `"## Why does the technology come back?"` wird nicht korrekt gelockt.

## Root Cause Analysis

Vermutete Ursachen:
1. **Escaping-Problem**: Der `#`-Character in Markdown-Headern könnte bei der Übertragung oder Verarbeitung problematisch sein
2. **Routen-Problem**: Der Text wird möglicherweise durch URL-Encoding oder JSON-Serialisierung verändert
3. **Whitespace/Formatierung**: Unterschiede in Newlines oder Spacing zwischen AI-generiertem Text und Dokument

## Acceptance Criteria

- [ ] Markdown-Header werden korrekt als `textToReplace` erkannt
- [ ] Test-Case: "## Why does the technology come back?" wird gefunden
- [ ] Escaping wird korrekt gehandhabt bei `#`, `*`, `_` und anderen Markdown-Sonderzeichen
- [ ] Matcher funktioniert über die komplette Request-Response-Route (Frontend → Backend → AI → Parsing)

## Debugging Steps

1. Fake-Response mit Markdown-Header in `textToReplace` testen
2. Logging in `format_context()` und Suggestion-Parsing hinzufügen
3. AI-Response prüfen: wird der Text richtig generiert?
4. JSON-Serialisierung prüfen: wird der Escape korrekt gehandhabt?
