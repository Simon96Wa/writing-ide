import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const TOOLTIP_OPEN_DELAY_MS = 500
const TOOLTIP_OFFSET_PX = 8
const TOOLTIP_VIEWPORT_PADDING_PX = 12

type TooltipPlacement = 'bottom' | 'top' | 'right'

type TooltipState = {
  content: string
  multiline: boolean
  placement: TooltipPlacement
  rect: DOMRect
}

type TooltipPosition = {
  top: number
  left: number
}

function getTooltipTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Node)) return null

  const element = target instanceof HTMLElement ? target : target.parentElement
  if (!element) return null

  return element.closest<HTMLElement>('[data-tooltip], .ProseMirror a[href]')
}

function getTooltipPlacement(value: string | null): TooltipPlacement {
  if (value === 'top' || value === 'right') return value
  return 'bottom'
}

function buildTooltipState(target: HTMLElement): TooltipState | null {
  const isEditorLink = target.matches('.ProseMirror a[href]')
  const content = target.dataset.tooltip?.trim() ?? (isEditorLink ? 'Ctrl/Cmd+Click to open' : '')
  if (!content) return null

  return {
    content,
    multiline: target.dataset.tooltipMultiline === 'true',
    placement: getTooltipPlacement(target.dataset.tooltipPlacement ?? (isEditorLink ? 'top' : null)),
    rect: target.getBoundingClientRect(),
  }
}

function getViewport() {
  const visualViewport = window.visualViewport
  const left = visualViewport?.offsetLeft ?? 0
  const top = visualViewport?.offsetTop ?? 0
  const width = visualViewport?.width ?? window.innerWidth
  const height = visualViewport?.height ?? window.innerHeight

  return { top, right: left + width, bottom: top + height, left }
}

function getTooltipPosition({ rect, placement }: TooltipState, width: number, height: number): TooltipPosition {
  let top: number
  let left: number

  if (placement === 'top') {
    top = rect.top - TOOLTIP_OFFSET_PX - height
    left = rect.left + rect.width / 2 - width / 2
  } else if (placement === 'right') {
    top = rect.top + rect.height / 2 - height / 2
    left = rect.right + TOOLTIP_OFFSET_PX
  } else {
    top = rect.bottom + TOOLTIP_OFFSET_PX
    left = rect.left + rect.width / 2 - width / 2
  }

  const viewport = getViewport()
  const minLeft = viewport.left + TOOLTIP_VIEWPORT_PADDING_PX
  const maxLeft = Math.max(minLeft, viewport.right - TOOLTIP_VIEWPORT_PADDING_PX - width)
  const minTop = viewport.top + TOOLTIP_VIEWPORT_PADDING_PX
  const maxTop = Math.max(minTop, viewport.bottom - TOOLTIP_VIEWPORT_PADDING_PX - height)

  return {
    top: Math.min(Math.max(minTop, top), maxTop),
    left: Math.min(Math.max(minLeft, left), maxLeft),
  }
}

export function GlobalTooltipLayer() {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [position, setPosition] = useState<TooltipPosition | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const pendingTargetRef = useRef<HTMLElement | null>(null)
  const visibleTargetRef = useRef<HTMLElement | null>(null)
  const openTimeoutRef = useRef<number | null>(null)

  const clearPendingOpen = useCallback(() => {
    if (openTimeoutRef.current !== null) {
      window.clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
  }, [])

  const hideTooltip = useCallback(() => {
    clearPendingOpen()
    pendingTargetRef.current = null
    visibleTargetRef.current = null
    setTooltip(null)
    setPosition(null)
  }, [clearPendingOpen])

  const updateTooltipPosition = useCallback((nextTooltip: TooltipState) => {
    const element = tooltipRef.current
    if (!element) return
    const { width, height } = element.getBoundingClientRect()
    setPosition(getTooltipPosition(nextTooltip, width, height))
  }, [])

  useLayoutEffect(() => {
    if (tooltip) updateTooltipPosition(tooltip)
  }, [tooltip, updateTooltipPosition])

  const refreshVisibleTooltip = useCallback(() => {
    const target = visibleTargetRef.current
    if (!target || !document.contains(target)) {
      hideTooltip()
      return
    }

    const nextTooltip = buildTooltipState(target)
    if (!nextTooltip) {
      hideTooltip()
      return
    }

    setTooltip(nextTooltip)
    updateTooltipPosition(nextTooltip)
  }, [hideTooltip, updateTooltipPosition])

  const scheduleTooltip = useCallback((target: HTMLElement) => {
    const nextTooltip = buildTooltipState(target)
    if (!nextTooltip) {
      hideTooltip()
      return
    }

    clearPendingOpen()
    pendingTargetRef.current = target

    openTimeoutRef.current = window.setTimeout(() => {
      if (!target.isConnected) {
        hideTooltip()
        return
      }
      visibleTargetRef.current = target
      pendingTargetRef.current = null
      const tooltipState = buildTooltipState(target)
      setTooltip(tooltipState)
      if (tooltipState) updateTooltipPosition(tooltipState)
      openTimeoutRef.current = null
    }, TOOLTIP_OPEN_DELAY_MS)
  }, [clearPendingOpen, hideTooltip, updateTooltipPosition])

  useEffect(() => {
    const handleEnter = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === 'touch') return

      const target = getTooltipTarget(event.target)
      if (!target) return
      if (visibleTargetRef.current === target || pendingTargetRef.current === target) return
      scheduleTooltip(target)
    }

    const handleLeave = (event: MouseEvent) => {
      const currentTarget = visibleTargetRef.current ?? pendingTargetRef.current
      if (!currentTarget) return
      if (!(event.target instanceof Node) || !currentTarget.contains(event.target)) return
      if (event.relatedTarget instanceof Node && currentTarget.contains(event.relatedTarget)) return
      hideTooltip()
    }

    const handleFocusIn = (event: FocusEvent) => {
      const target = getTooltipTarget(event.target)
      if (target) scheduleTooltip(target)
    }

    const handleFocusOut = (event: FocusEvent) => {
      const currentTarget = visibleTargetRef.current ?? pendingTargetRef.current
      if (!currentTarget) return
      if (!(event.target instanceof Node) || !currentTarget.contains(event.target)) return
      if (event.relatedTarget instanceof Node && currentTarget.contains(event.relatedTarget)) return
      hideTooltip()
    }

    const handleWindowChange = () => {
      if (visibleTargetRef.current) refreshVisibleTooltip()
    }

    document.addEventListener('click', hideTooltip, true)
    document.addEventListener('pointerover', handleEnter, true)
    document.addEventListener('pointerout', handleLeave, true)
    document.addEventListener('mouseover', handleEnter, true)
    document.addEventListener('mouseout', handleLeave, true)
    document.addEventListener('focusin', handleFocusIn, true)
    document.addEventListener('focusout', handleFocusOut, true)
    window.addEventListener('scroll', handleWindowChange, true)
    window.addEventListener('resize', handleWindowChange)

    return () => {
      document.removeEventListener('click', hideTooltip, true)
      document.removeEventListener('pointerover', handleEnter, true)
      document.removeEventListener('pointerout', handleLeave, true)
      document.removeEventListener('mouseover', handleEnter, true)
      document.removeEventListener('mouseout', handleLeave, true)
      document.removeEventListener('focusin', handleFocusIn, true)
      document.removeEventListener('focusout', handleFocusOut, true)
      window.removeEventListener('scroll', handleWindowChange, true)
      window.removeEventListener('resize', handleWindowChange)
      clearPendingOpen()
    }
  }, [clearPendingOpen, hideTooltip, refreshVisibleTooltip, scheduleTooltip])

  if (!tooltip || typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={tooltipRef}
      className={`global-tooltip${tooltip.multiline ? ' global-tooltip--multiline' : ''}`}
      role="tooltip"
      style={{
        top: `${position?.top ?? 0}px`,
        left: `${position?.left ?? 0}px`,
        visibility: position ? 'visible' : 'hidden',
      }}
    >
      {tooltip.content}
    </div>,
    document.body,
  )
}
