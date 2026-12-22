# Chat-Kontext: Checked Files entfernen, Quellen-Zähler anzeigen

## Problem Statement

Der Chat-Panel zeigt aktuell einen Bereich "Checked files" an, der Dateien auflistet, die der Benutzer im Dokumentenbaum angehakt hat. Dieser Bereich soll entfernt werden.

Stattdessen soll links neben dem Send-Button die Anzahl der ausgewählten Quellen (Dateien, exklusive Ordner) angezeigt werden.

Zusätzlich soll der "Shift + Enter for a new line" Hinweis entfernt werden.

## Lösung

### 1. Checked Files Bereich entfernen

In `ChatPanel.tsx`:
- Die Props `checkedContext` und `onRemoveCheckedFile` entfernen
- Den gesamten `checkedContext.length`-Block im JSX entfernen
- Die `context-summary` Sektion so umbauen, dass nur noch `activeTab` angezeigt wird (falls vorhanden)

### 2. Quellen-Zähler implementieren

In `ChatPanel.tsx`:
- Eine neue Prop `selectedSourcesCount: number` hinzufügen
- Links neben dem Send-Button einen Zähler anzeigen: z.B. "2 sources" oder ein Icon mit Anzahl
- Die Anzahl wird ohne Ordner berechnet (nur Dateien)

In `App.tsx`:
- Die Anzahl der ausgewählten Dateien berechnen (ohne Ordner) und als `selectedSourcesCount` übergeben

### 3. "Shift + Enter" Hinweis entfernen

In `ChatPanel.tsx`:
- Das `<span className="chat-hint">Shift + Enter for a new line</span>` Element entfernen

### 4. Tests anpassen

In `App.test.tsx`:
- Die drei Tests mit `it.skip` für "checked files" entfernen oder deaktivieren

### 5. Ungenutzten Code entfernen

In `App.tsx`:
- `checkedFiles` state und zugehörige Logik prüfen und ggf. entfernen, falls nur für den Chat-Kontext verwendet
- `handleRemoveCheckedFile` und `setCheckedFiles` Aufrufe im Chat-Kontext entfernen

## Akzeptanzkriterien

- [ ] "Checked files" Bereich wird nicht mehr im Chat-Panel angezeigt
- [ ] Kein "Shift + Enter for a new line" Hinweis mehr sichtbar
- [ ] Links neben dem Send-Button wird die Anzahl der ausgewählten Dateien (ohne Ordner) angezeigt
- [ ] Alle Tests für "checked files" sind entfernt oder übersprungen
- [ ] Keine TypeScript-Fehler nach der Änderung

## Technische Hinweise

Betroffene Dateien:
- `app/src/components/ChatPanel.tsx` — Hauptänderungen
- `app/src/App.tsx` — Props und State-Anpassung
- `app/src/__tests__/App.test.tsx` — Test-Entfernung

## Blocked by

Keine Abhängigkeiten.

---

## Abnahme

- [x] Implementiert

## Implementation Notes

### Changes Made

**ChatPanel.tsx:**
- Removed `checkedContext` and `onRemoveCheckedFile` props
- Added `selectedSourcesCount: number` prop
- Removed the "Checked files" section from context summary (only activeTab remains)
- Replaced `chat-hint` ("Shift + Enter for a new line") with `chat-sources-count` showing "X Quellen" (always visible, even at 0)

**App.tsx:**
- Removed unused `handleRemoveCheckedFile` callback
- Added `selectedSourcesCount` memo that counts only files (not folders) from checkedFiles
- Updated `<ChatPanel>` to pass `selectedSourcesCount` instead of `checkedContext` and `onRemoveCheckedFile`

**chat.css:**
- Removed `.chat-hint` styles
- Added `.chat-sources-count` styles for the new counter

**App.test.tsx:**
- Replaced three `it.skip` tests for "checked files" functionality with comments explaining they were skipped per issue 033

### Files Changed
- `app/src/components/ChatPanel.tsx` — props updated, UI simplified
- `app/src/App.tsx` — selectedSourcesCount added, handleRemoveCheckedFile removed
- `app/src/styles/chat.css` — hint replaced with sources count styling
- `app/src/__tests__/App.test.tsx` — skipped tests converted to comments
