import { BubbleActionIcon } from './BubbleActionIcon'
type SelectionChatButtonProps = {
  sendSelectionsImmediately: boolean
  onAddAction?: () => void
  onClick: () => void
}

export function SelectionChatButton({ sendSelectionsImmediately, onAddAction, onClick }: SelectionChatButtonProps) {
  const label = sendSelectionsImmediately ? 'Send to chat' : 'Add to chat'
  return (
    <>
      <button
        type="button"
        className="editor-ai-bubble-menu-command editor-ai-bubble-menu-chat"
        aria-label={label}
        data-tooltip={label}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        <BubbleActionIcon mode="send-to-chat" />
      </button>
      {onAddAction ? (
        <button
          type="button"
          className="editor-ai-bubble-menu-add"
          aria-label="Add action"
          data-tooltip="Add action"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onAddAction}
        >
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M7 12h10M12 7v10" />
          </svg>
        </button>
      ) : null}
    </>
  )
}
