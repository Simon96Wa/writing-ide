import { useState } from 'react'

export function EditorNotice({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  const [visible, setVisible] = useState(true)
  if (!visible) return null
  return (
    <div className="panel-warning editor-notice" role="status">
      <span>{message}</span>
      <button type="button" className="editor-notice-dismiss" aria-label="Dismiss warning" onClick={() => {
        setVisible(false)
        onDismiss?.()
      }}>×</button>
    </div>
  )
}
