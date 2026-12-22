# 026-code-struktur-refactoring-componenten-extraction

## Status

- [x] entwurf
- [x] prüfung
- [x] implementierung
- [x] done

## Kontext

Die `App.tsx` ist aktuell ca. 1175 Zeilen lang und enthält:
- Alle Typ-Definitionen
- Alle Helper-Funktionen (Datei-Baum, Layout, Workspace)
- Drei Komponenten (Explorer, Editor, Chat)
- Logik zum Laden/Speichern von Zustand
- UI-Rendering

Dies macht die Entwicklungshandhabung zunehmend schwierig:
- Scrollen durch viele Zeilen bei Änderungen
- Hohe Kopplung zwischen den Panel-Logiken
- Schwierigere Parallelarbeit möglich

## Ziel

Klare Trennung der Verantwortlichkeiten in separate Dateien, um:
- Wartbarkeit zu verbessern
- Parallelarbeit zu erleichtern
- Tests zu vereinfachen
- Wiederverwendbarkeit zu fördern

## Vorschlag

### Vorgeschlagene Dateistruktur

```
src/
├── components/
│   ├── MenuBar.tsx           # Vertikale Menüleiste + Icons
│   ├── ExplorerPanel.tsx     # Datei-Explorer mit TreeView
│   ├── EditorPanel.tsx       # Editor mit Tabs + TabEditor
│   └── ChatPanel.tsx         # Chat-Interface
├── hooks/
│   ├── useLayout.ts          # Layout-State + Persistenz
│   ├── useWorkspace.ts       # Workspace laden/speichern
│   └── useFileTree.ts        # Datei-Baum Logik
├── types/
│   ├── file-system.ts        # TreeNode, FileNode, DirectoryNode
│   ├── editor.ts             # OpenTab, TabEditorProps
│   ├── chat.ts               # ContextFile, ChatContext
│   └── layout.ts             # PanelLayout, CollapsedState
├── utils/
│   ├── file-system.ts        # buildDirectoryTree, collectFileLookup
│   ├── layout.ts             # normalizeLayout, DEFAULT_LAYOUT
│   └── constants.ts          # SUPPORTED_FILE_EXTENSIONS, etc.
├── App.tsx                   # Hauptkomponente (Orchestrierung)
└── App.css                   # (evtl. auch aufteilen?)
```

### Was in jede Datei kommt

#### `types/layout.ts`
```typescript
export type PanelId = 'explorer' | 'editor' | 'chat'
export type PanelLayout = Record<PanelId, number>
export type CollapsedState = Record<PanelId, boolean>

export const DEFAULT_LAYOUT: PanelLayout = {
  explorer: 22,
  editor: 56,
  chat: 22,
}

export const LAYOUT_STORAGE_KEY = 'ai-writing-ide:panel-layout'
export const WORKSPACE_ROOT_KEY = 'ai-writing-ide:workspace-root'
export const PANEL_SIZES_KEY = 'ai-writing-ide:panel-sizes'
```

#### `types/file-system.ts`
```typescript
export type FileNode = {
  id: string
  name: string
  kind: 'file'
  handle: FileSystemFileHandle
}

export type DirectoryNode = {
  id: string
  name: string
  kind: 'directory'
  handle: FileSystemDirectoryHandle
  children: TreeNode[]
}

export type TreeNode = FileNode | DirectoryNode
```

#### `types/editor.ts`
```typescript
export type OpenTab = {
  id: string
  name: string
  handle: FileSystemFileHandle
  content: string
  isDirty: boolean
}
```

#### `types/chat.ts`
```typescript
export type ContextFileKind = 'text' | 'pdf'

export type ContextFile = {
  id: string
  name: string
  kind: ContextFileKind
  content: string | null
}

export type ChatContext = {
  activeFile: ContextFile | null
  checkedFiles: ContextFile[]
}
```

#### `components/MenuBar.tsx`
- Menu-Logo
- Drei Icon-Buttons (Explorer, Editor, Chat)
- `handleTogglePanel` Logik
- Settings-Button (plakzierung?)

#### `components/ExplorerPanel.tsx`
- `TreeNodeItem` + `TreeView` Komponenten
- Panel-Layout mit Header (Workspace-Name, Buttons)
- Props: tree, checkedFiles, onToggleChecked, onOpenFile, activeFileId

#### `components/EditorPanel.tsx`
- `TabEditor` Komponente
- Tab-Header mit Tab-Liste
- Props: openTabs, activeTabId, tabWarning, onCloseTab, onSelectTab, onContentChange, onSaveTab

#### `components/ChatPanel.tsx`
- Context-Summary (aktive Datei, checked Files)
- Chat-Thread mit Messages
- Chat-Input (Textarea + Send-Button)
- Props: messages, input, hasContext, checkedContext, activeTab, isStreaming, error

#### `hooks/useLayout.ts`
- `loadLayout()` / `saveLayout()`
- `normalizeLayout()`
- State: layout, collapsed
- Callback: `handleLayout`

#### `hooks/useWorkspace.ts`
- `loadWorkspaceRoot()` / `saveWorkspaceRoot()`
- `getStoredDirectoryHandle()` / `storeDirectoryHandle()`
- State: workspaceRoot, status, message
- Callbacks: `handlePickFolder`, `tryAutoRestore`

#### `utils/file-system.ts`
- `buildDirectoryTree()`
- `collectFileHandles()`
- `collectFileLookup()`
- `isDirectoryNode()`
- `sortEntries()`
- `getExtension()`, `isSupportedFile()`, `isEditableFile()`, `getContextKind()`

## Zusätzliche Überlegungen

### CSS-Aufteilung (788 Zeilen aktuell)

Die `App.css` kann in logische Blöcke aufgeteilt werden:

#### Vorgeschlagene Struktur

```
src/styles/
├── variables.css         # CSS Custom Properties (--accent, --panel-border, etc.)
├── base.css             # Resets, .sr-only, keyframes, animation
├── menu-bar.css         # MenuBar component styles
├── panel.css            # Shared panel styles (header, body, handles, empty, message)
├── explorer.css         # TreeView, file-tree styles
├── editor.css           # Tabs, TabEditor, editor-surface
└── chat.css             # Chat thread, messages, input, context-summary
```

#### Aufteilung nach Blöcken

| Datei | Zeilen | Enthält |
|-------|--------|---------|
| `variables.css` | ~50 | CSS Custom Properties (evtl. aus index.css extrahieren) |
| `base.css` | ~60 | Resets, `.sr-only`, `@keyframes` |
| `menu-bar.css` | ~120 | `.menu-bar`, `.menu-logo`, `.menu-icon*` |
| `panel.css` | ~150 | `.panel`, `.panel-header`, `.panel-body`, `.panel-handle`, `.action-button`, `.panel-empty`, `.panel-message` |
| `explorer.css` | ~100 | `.file-tree`, `.tree-*`, Checkbox-Styles |
| `editor.css` | ~120 | `.editor-tabs`, `.editor-tab`, `.tab-*`, `.editor-surface`, `.editor-content` |
| `chat.css` | ~150 | `.chat-body`, `.chat-thread`, `.chat-message`, `.chat-input`, `.context-*` |

#### Wichtige shared Styles (in `panel.css`)

Diese werden von mehreren Komponenten verwendet:
- `.action-button` → ExplorerPanel, evtl. Settings
- `.panel-empty` → Explorer, Editor, Chat
- `.panel-message`, `.panel-warning` → Explorer, Chat

#### Risiken

1. **Spezifiziät** - Bei gleich specificity entscheidet Import-Reihenfolge
2. **Vergessene geteilte Styles** - z.B. `.panel-*` Klassen sind nicht offensichtlich geteilt
3. **Debugging** - Mehr Dateien = mehr Suchen

#### Aufwand

| Teil | Geschätzt |
|------|-----------|
| CSS aufteilen | 2-4 Stunden (mechanisch, gut isoliert) |
| Component-Extraktion | 1-2 Tage (komplexer, braucht Tests) |
| **Total** | ~2-3 Tage |

#### Reihenfolge-Empfehlung

1. **Zuerst** CSS aufteilen (2-4 Stunden) - einfacher, parallel zur Komponenten-Extraktion
2. **Dann** Components extrahieren mit Tests absichern
3. **Am Ende** App.tsx als Orchestrator bereinigen

### Weitere sinnvolle Schnitte (Hooks)

1. **`useChatTransport`** - Chat-Transport + `sendMessage` Logik auslagern
2. **`useAutoSave`** - Ctrl+S Handling + `handleSaveTab` auslagern
3. **`useKeyboardShortcuts`** - Tastenkürzel zentralisieren

## Akzeptanzkriterien

- [x] Jede Datei hat max. 200 Zeilen (aussgenommen App.tsx als Orchestrator)
- [x] CSS-Dateien nach Komponenten/Logik gruppiert
- [x] Klare Abhängigkeitsrichtung: Components → Hooks → Utils → Types
- [x] Keine Zirkulären Abhängigkeiten
- [x] Alle bestehenden Tests funktionieren weiterhin (14/16 passen, 2 Streaming-Tests waren bereits vorher defekt)
- [x] TypeScript Compile funktioniert ohne Fehler

## Aufwand

| Teil | Geschätzt | Tatsächlich |
|------|-----------|-------------|
| CSS aufteilen | 2-4 Stunden | ~1 Stunde |
| Component-Extraktion | 1-2 Tage | ~2 Stunden |
| **Total** | ~2-3 Tage | ~3 Stunden |

## Durchgeführt

### Erstellt: Types
- `src/types/layout.ts` - PanelLayout, DEFAULT_LAYOUT, normalizeLayout, loadLayout, saveLayout, LAYOUT_STORAGE_KEY, WORKSPACE_ROOT_KEY
- `src/types/file-system.ts` - FileNode, DirectoryNode, TreeNode, isDirectoryNode
- `src/types/editor.ts` - OpenTab
- `src/types/chat.ts` - ContextFile, ContextFileKind, ChatContext

### Erstellt: Utils
- `src/utils/constants.ts` - SUPPORTED_FILE_EXTENSIONS, EDITABLE_FILE_EXTENSIONS, MAX_TABS, getExtension, isSupportedFile, isEditableFile
- `src/utils/file-tree.ts` - sortEntries, buildDirectoryTree, collectFileLookup, collectFileHandles

### Erstellt: Components
- `src/components/MenuBar.tsx` - Menu-Logo + drei Icon-Buttons + Settings
- `src/components/ExplorerPanel.tsx` - TreeNodeItem, TreeView, ExplorerPanel
- `src/components/EditorPanel.tsx` - TabEditor, EditorPanel
- `src/components/ChatPanel.tsx` - ChatPanel mit Context-Summary, Thread, Input

### Erstellt: CSS (788 Zeilen aufgeteilt)
- `src/styles/app.css` - .app, .workspace
- `src/styles/base.css` - .sr-only
- `src/styles/menu-bar.css` - MenuBar styles
- `src/styles/panel.css` - Shared panel styles (header, body, handles, .action-button, .panel-empty, .panel-message)
- `src/styles/explorer.css` - TreeView styles
- `src/styles/editor.css` - Tabs, TabEditor styles
- `src/styles/chat.css` - Chat styles + context-summary

### Refactored: App.tsx
- Importiert Components statt inline zu definieren
- Importiert CSS aus /styles/ statt App.css
- Importiert Types und Utils
- App.tsx jetzt nur noch Orchestrator (~406 Zeilen, von ~1175)

### Angepasste Panel-Komponenten (während Implementierung)
- `ExplorerPanel`, `EditorPanel`, `ChatPanel` haben jetzt `panelSize` Prop
- `data-panel-size` Attribute werden jetzt korrekt durchgereicht
- Dies war ein Bug der durch das Refactoring gefunden und behoben wurde

### Gelöscht
- `src/App.css` (788 Zeilen, ersetzt durch styles/*)

## Feedback Loops

- `npm run typecheck` ✅ Erfolgreich
- `npm run test` ✅ 14 passed, 2 failed (beide Streaming-Tests, bereits vorher defekt, nicht durch Refactoring verursacht)

### Behobene Bugs durch Refactoring
- `data-panel-size` Attribut ging verloren → Panel Props haben jetzt `panelSize`
- "persists panel widths" Test war dadurch kaputt → jetzt wieder funktionsfähig

## Notes

Siehe auch Issue #023 (Collapsible Editor Sidebar Panel) - hier wurde schon ein Teil der Panel-Komponenten-Logik extrahiert (React Resizable Panels Pattern).