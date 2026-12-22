# Chat-Kontext-Hierarchie: Selektierter Text > Aktive Datei > Weitere Quellen

## Konzept & Vision

Wenn ein Benutzer Text im Editor markiert, soll dieser Text mit höchster Priorität in den Chat-Kontext aufgenommen werden. Die Hierarchie für den Prompt-Aufbau ist:

1. **Selektierter Text** (highest priority) – nur wenn Text im aktiven Editor markiert ist
2. **Aktive Datei** – das aktuell geöffnete Dokument (Overlap mit Auswahl ist erlaubt)
3. **Weitere Quellen** – explizit ausgewählte Dateien (Checkbox im Explorer)

Dies ermöglicht präzisere Prompts, ohne dass der Benutzer manuell Kontext umschreiben muss.

## User Stories

- [x] User Story 16 (PRD): "I want to explicitly select additional files as context, so that I can control what the AI sees."
- [x] Neue User Story: "As a writer, I want selected text to be used as primary context, so that I can ask about specific passages without copying."

## Was zu beachten ist

### 1. TipTap Selection State
- TipTap bietet `editor.state.selection` mit `from`/`to`-Offsets
- `editor.state.doc.textBetween(from, to)` liefert den markierten Text als Markdown
- Die Selection wird per `selectionUpdate`-Event getrackt
- Nur der aktive Tab meldet Selection – die anderen 4 Editor-Instanzen ignorieren es

### 2. State Management (Ansatz B – schlank)
- Ein zentraler State im App-Level:
  ```typescript
  const [editorSelection, setEditorSelection] = useState<{
    text: string | null
    tabId: string | null
  }>({ text: null, tabId: null })
  ```
- Tab-Wechsel setzt den State auf `{ text: null, tabId: null }`
- Nur der aktive Tab darf Selection-Updates melden

### 3. ChatContext-Erweiterung
- Neues Feld in der Payload: `selectedText: string | null`
- Die Hierarchie-Sortierung passiert im Backend

### 4. Prompt-Aufbau (Backend) – Empfehlung
**Frontend** übergibt alle Kontext-Daten (Auswahl + Active File + Checked Files) als strukturierte Payload.

**Backend** ist verantwortlich für die Hierarchie-Umsetzung. Das hat den Vorteil, dass:
- Die Hierarchie-Logik zentral an einer Stelle ist (nicht duplicated Frontend + Backend)
- Das Backend bei Bedarf optimieren kann (z.B. Overlap-Removal)
- Ein späterer Wechsel des Frontends die Prompt-Hierarchie nicht bricht

**Payload-Struktur (Frontend → Backend):**
```typescript
{
  selectedText: string | null   // Priorität 1
  context: {
    activeFile: ContextFile | null   // Priorität 2
    checkedFiles: ContextFile[]        // Priorität 3
  }
}
```

**Backend Prompt-Assembly (Pseudocode):**
```
# Ausgewählter Text
{selectedText}

# Aktives Dokument
{activeFile.content}

# Zusätzliche Dateien
{checkedFiles...}
```

## UX-Feedback

- Badge/Pill in der Chat-Panel-Header: "+ Auswahl" neben dem "X Quellen"-Zähler
- Einfacher Indikator, kein Tooltip nötig
- Wird angezeigt wenn `selectedText !== null`

## Akzeptanzkriterien

- [x] Selektierter Text wird per `selectionUpdate`-Event getrackt (State)
- [x] Tab-Wechsel verwirft die Selection des vorherigen Tabs
- [x] Visuelles Badge "+ Auswahl" erscheint bei aktiver Selection
- [x] `selectedText` wird im Prompt als erstes Element übergeben
- [x] Backend setzt die Hierarchie "Selected > Active > Checked" um
- [x] Funktioniert mit SSE- und Polling-Transport

## Edge Cases

- Selection leer → `selectedText = null`
- Tab-Wechsel → Selection verwerfen
- Overlap Auswahl/Active File: beides wird geführt, kein Overlap-Removal
- Kein Token-Limit, keine Truncation

## Nicht in diesem Issue

- Inline-AI-Rewrite (separates Issue #005)
- Automatische Kontexterkennung ohne User-Action
- Auswahl in Chat-Input vorausfüllen

## Abhängigkeiten

## Implementiert

### Frontend
- **types/chat.ts**: `ChatContext` umgebaut zu `{ selectedText: string | null, context: { activeFile, checkedFiles } }`
- **EditorPanel.tsx**: `TabEditor` erhält `onSelectionChange` Callback, `selectionUpdate` Event wird getrackt mit `textBetween(from, to)`
- **App.tsx**: Neuer State `editorSelection: { text, tabId }` – nur aktiver Tab darf Selection melden; Tab-Wechsel verwirft Selection
- **App.tsx**: `buildChatContext` gibt neuen Payload zurück mit `selectedText` an erster Stelle
- **ChatPanel.tsx**: Neues Badge "+ Auswahl" erscheint wenn `hasSelection=true`
- **chat.css**: Styling für `.chat-selection-badge`

### Backend (main.py)
- `ChatContext`: Umgebaut zu `{ selectedText, context }` Struktur
- `format_context()`: Priority 1 = selectedText, Priority 2 = activeFile, Priority 3 = checkedFiles
- `build_fake_response()`: Berücksichtigt neue Struktur

## Nicht in diesem Issue
- Inline-AI-Rewrite (separates Issue #005)
- Automatische Kontexterkennung ohne User-Action
- Auswahl in Chat-Input vorausfüllen

- Keine direkten Blocker – kann unabhängig implementiert werden
- Die Backend-Prompt-Assembly profitiert von Issue #003 (SSE unified stream), ist aber nicht zwingend

## Technische Notizen

### TipTap Selection auslesen
```typescript
// TabEditor: nur wenn isActive === true
useEffect(() => {
  if (!isActive || !editor) return
  const handler = () => {
    const { from, to } = editor.state.selection
    setEditorSelection(from !== to
      ? { text: editor.state.doc.textBetween(from, to, ' '), tabId: tab.id }
      : { text: null, tabId: null }
    )
  }
  editor.on('selectionUpdate', handler)
  return () => editor.off('selectionUpdate', handler)
}, [editor, isActive, tab.id, setEditorSelection])
```

### Context-Erweiterung (chat.ts)
```typescript
export type ChatContext = {
  activeFile: ContextFile | null
  checkedFiles: ContextFile[]
}

export type ChatPayload = {
  text: string
  body: {
    context: ChatContext
    selectedText: string | null   // NEU
  }
}
```

### Prompt-Hierarchie (Backend, pseudocode)
```
IF selected_text:
  system_prompt += f"# Ausgewählter Text\n{selected_text}\n\n"

IF active_file:
  system_prompt += f"# Aktives Dokument: {active_file.name}\n{active_file.content}\n\n"

FOR each checked_file:
  system_prompt += f"## {checked_file.name}\n{checked_file.content}\n\n"
```
