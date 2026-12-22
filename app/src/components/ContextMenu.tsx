import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const VIEWPORT_MARGIN_PX = 8

export type ContextMenuAction = {
  id: string
  label: string
  onSelect: () => void
  disabled?: boolean
}

export const isContextMenuKeyboardEvent = (event: Pick<KeyboardEvent, 'key' | 'shiftKey'>): boolean =>
  event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)

export const getContextMenuPosition = (triggerElement: HTMLElement): { x: number; y: number } => {
  const triggerRect = triggerElement.getBoundingClientRect()
  return { x: triggerRect.left, y: triggerRect.bottom }
}

type ContextMenuProps = {
  label: string
  position: { x: number; y: number }
  actions: ContextMenuAction[]
  returnFocusTo: HTMLElement | null
  className?: string
  onDismiss: () => void
}

const getEnabledMenuItems = (menu: HTMLElement | null): HTMLButtonElement[] =>
  menu
    ? Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'))
    : []

export function ContextMenu({
  label,
  position,
  actions,
  returnFocusTo,
  className = '',
  onDismiss,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null)
  const [menuPosition, setMenuPosition] = useState(position)

  useLayoutEffect(() => {
    const menu = menuRef.current
    if (!menu) return

    const nextPosition = {
      x: Math.max(VIEWPORT_MARGIN_PX, Math.min(
        position.x,
        window.innerWidth - menu.offsetWidth - VIEWPORT_MARGIN_PX,
      )),
      y: Math.max(VIEWPORT_MARGIN_PX, Math.min(
        position.y,
        window.innerHeight - menu.offsetHeight - VIEWPORT_MARGIN_PX,
      )),
    }
    setMenuPosition((current) =>
      current.x === nextPosition.x && current.y === nextPosition.y
        ? current
        : nextPosition,
    )

    getEnabledMenuItems(menu)[0]?.focus()
  }, [actions, position])

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        onDismiss()
        queueMicrotask(() => {
          if (returnFocusTo?.isConnected) {
            returnFocusTo.focus()
          }
        })
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [onDismiss, returnFocusTo])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (returnFocusTo?.isConnected) {
        returnFocusTo.focus()
      }
      onDismiss()
      return
    }

    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      return
    }

    const menuItems = getEnabledMenuItems(menuRef.current)
    if (!menuItems.length) return

    event.preventDefault()
    const currentIndex = menuItems.indexOf(document.activeElement as HTMLButtonElement)
    const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? menuItems.length - 1
        : (currentIndex + direction + menuItems.length) % menuItems.length
    menuItems[nextIndex]?.focus()
  }

  return createPortal(
    <div
      ref={menuRef}
      className={`context-menu ${className}`.trim()}
      role="menu"
      aria-label={label}
      style={{ left: menuPosition.x, top: menuPosition.y }}
      onKeyDown={handleKeyDown}
    >
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          className="context-menu__item"
          role="menuitem"
          disabled={action.disabled}
          onClick={() => {
            onDismiss()
            action.onSelect()
          }}
        >
          {action.label}
        </button>
      ))}
    </div>,
    document.body,
  )
}
