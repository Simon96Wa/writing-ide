import { useCallback, useLayoutEffect, useRef, useState, type AriaRole, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import {
  getFloatingPopoverPosition,
  type FloatingPopoverRect,
  type FloatingPopoverPlacement,
  type FloatingPopoverPosition,
} from './floatingPopoverPosition'

type FloatingPopoverProps = {
  ariaLabel?: string
  anchorRect?: FloatingPopoverRect | null
  anchorRef?: RefObject<HTMLElement | null>
  children: ReactNode
  className?: string
  offset?: number
  open: boolean
  placement?: FloatingPopoverPlacement
  role?: AriaRole
  viewportPadding?: number
}

const getViewport = () => {
  const visualViewport = window.visualViewport
  const left = visualViewport?.offsetLeft ?? 0
  const top = visualViewport?.offsetTop ?? 0
  const width = visualViewport?.width ?? window.innerWidth
  const height = visualViewport?.height ?? window.innerHeight

  return { top, right: left + width, bottom: top + height, left }
}

/**
 * A shared overlay primitive for menus and popovers. It deliberately renders
 * in document.body so a panel's scrolling/clipping boundary cannot cut it off.
 */
export function FloatingPopover({
  ariaLabel,
  anchorRect,
  anchorRef,
  children,
  className,
  offset = 8,
  open,
  placement = 'bottom-start',
  role,
  viewportPadding = 12,
}: FloatingPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<FloatingPopoverPosition | null>(null)

  const updatePosition = useCallback(() => {
    const anchor = anchorRef?.current
    const popover = popoverRef.current
    const resolvedAnchorRect = anchorRect ?? anchor?.getBoundingClientRect()
    if (!resolvedAnchorRect || !popover) return

    const popoverRect = popover.getBoundingClientRect()
    setPosition(getFloatingPopoverPosition({
      anchorRect: resolvedAnchorRect,
      popoverSize: { width: popoverRect.width, height: popoverRect.height },
      viewport: getViewport(),
      placement,
      offset,
      padding: viewportPadding,
    }))
  }, [anchorRect, anchorRef, offset, placement, viewportPadding])

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null)
      return undefined
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    window.visualViewport?.addEventListener('resize', updatePosition)
    window.visualViewport?.addEventListener('scroll', updatePosition)
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updatePosition)
    if (resizeObserver) {
      if (anchorRef?.current) resizeObserver.observe(anchorRef.current)
      if (popoverRef.current) resizeObserver.observe(popoverRef.current)
    }

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      window.visualViewport?.removeEventListener('resize', updatePosition)
      window.visualViewport?.removeEventListener('scroll', updatePosition)
      resizeObserver?.disconnect()
    }
  }, [anchorRef, open, updatePosition])

  if (!open) return null

  return createPortal(
    <div
      ref={popoverRef}
      className={className}
      data-floating-popover="true"
      data-placement={position?.placement}
      role={role}
      aria-label={ariaLabel}
      style={{
        position: 'fixed',
        top: `${position?.top ?? 0}px`,
        left: `${position?.left ?? 0}px`,
        maxHeight: position ? `${position.maxHeight}px` : undefined,
        overflowY: position ? 'auto' : undefined,
        visibility: position ? 'visible' : 'hidden',
      }}
    >
      {children}
    </div>,
    document.body,
  )
}
