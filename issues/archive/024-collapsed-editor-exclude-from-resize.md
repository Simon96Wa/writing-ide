## Problem

When the editor panel is collapsed (hidden), dragging the vertical panel separator still affects the editor panel's visibility — the editor reappears when the separator is dragged.

Expected behavior: When the editor is collapsed, the vertical separator should only adjust the boundary between explorer and chat panels. The editor should remain invisible and unaffected by resize operations.

## Analyse (nach Claude Feedback)

**Warum das passiert:**

`react-resizable-panels` verteilt beim Drag immer die Gesamtbreite auf alle sichtbaren Panels. Wenn der Editor per CSS auf `display:none` oder `width:0` gesetzt wird — ohne dass die Library davon weiß — behandelt sie ihn weiter als aktiven Teilnehmer am Layout. Der Drag "findet" ihn wieder.

**Die ursprüngliche Annahme war falsch:**

`panelRef.current.ignoreLayout()` existiert in der API gar nicht. Die Library muss das Collapse selbst verwalten, sonst weiß sie nicht, dass das Panel aus dem Layout herausgenommen ist.

## Lösung: `collapsible` + imperative API

```jsx
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { useRef, useState } from 'react'

function IDE() {
  const editorRef = useRef()
  const [editorOpen, setEditorOpen] = useState(true)

  function toggleEditor() {
    if (editorOpen) {
      editorRef.current.collapse()   // Library weiß: Panel ist raus
    } else {
      editorRef.current.expand()     // Nur so kommt es zurück
    }
    setEditorOpen(!editorOpen)
  }

  return (
    <>
      <button onClick={toggleEditor}>Editor</button>

      <PanelGroup direction="horizontal">
        <Panel defaultSize={20} minSize={10}>
          <Explorer />
        </Panel>

        <PanelResizeHandle />

        {/* collapsible={true} ist der entscheidende Punkt */}
        <Panel
          ref={editorRef}
          collapsible={true}
          collapsedSize={0}
          defaultSize={55}
          minSize={20}
          onCollapse={() => setEditorOpen(false)}
          onExpand={() => setEditorOpen(true)}
        >
          <Editor />
        </Panel>

        <PanelResizeHandle />

        <Panel defaultSize={25} minSize={15}>
          <Chat />
        </Panel>
      </PanelGroup>
    </>
  )
}
```

**Was `collapsible={true}` bewirkt:**

Wenn das Panel per `collapse()` eingeklappt ist, werden die beiden angrenzenden Handles von der Library als ein einzelner Handle behandelt — der Drag geht direkt zwischen Explorer und Chat. Das Panel bleibt vollständig aus dem Layout heraus und kann **ausschließlich** über `editorRef.current.expand()` wieder geöffnet werden, nicht durch Drag.

## Acceptance criteria

- [ ] When editor is collapsed, vertical separator drag only adjusts explorer ↔ chat boundary
- [ ] Editor remains hidden regardless of how the separator is dragged
- [ ] Normal behavior (editor visible) is unaffected when editor is expanded
- [ ] Editor can only be reopened via toggle button, not by dragging separator
