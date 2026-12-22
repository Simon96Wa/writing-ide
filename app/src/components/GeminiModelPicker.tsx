import { useEffect, useRef, useState } from 'react'
import type { AssistantModelOption } from '../assistant/model-catalog'
import { FloatingPopover } from './FloatingPopover'

type GeminiModelPickerProps = {
  modelOptions: readonly AssistantModelOption[]
  selectedModelId: string
  isDisabled?: boolean
  missingApiKeyMessage?: string | null
  showLabel?: boolean
  onSelectModel: (modelId: string) => void
  onOpenSettings?: () => void
}

export function GeminiModelPicker({
  modelOptions,
  selectedModelId,
  isDisabled = false,
  missingApiKeyMessage = null,
  showLabel = true,
  onSelectModel,
  onOpenSettings,
}: GeminiModelPickerProps) {
  const menuRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const selectedModel = modelOptions.find((option) => option.id === selectedModelId) ?? modelOptions[0]

  useEffect(() => {
    if (!isMenuOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      const isInsideDropdown = target instanceof Element && Boolean(target.closest('.chat-model-dropdown'))
      if (target instanceof Node && !menuRef.current?.contains(target) && !isInsideDropdown) setIsMenuOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false)
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen])

  useEffect(() => {
    if (!showLabel) setIsMenuOpen(false)
  }, [showLabel])

  return (
    <div ref={menuRef} className="chat-model-menu" data-testid="gemini-model-menu">
      <button
        ref={triggerRef}
        type="button"
        className="chat-model-trigger"
        aria-label="Gemini model"
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        data-display={showLabel ? 'label' : 'icon-only'}
        data-tooltip={selectedModel?.label ?? 'Gemini model'}
        data-tooltip-placement="top"
        disabled={isDisabled}
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        {showLabel ? <span className="chat-model-trigger-label">{selectedModel?.shortLabel}</span> : null}
        <span className="chat-model-trigger-icon" aria-hidden="true" />
      </button>
      <FloatingPopover anchorRef={triggerRef} ariaLabel="Gemini model options" className="chat-model-dropdown" open={isMenuOpen} placement="top-end" role="menu">
          {missingApiKeyMessage ? (
            <div className="chat-model-empty-state" role="status">
              <span>API key needed to load Gemini models.</span>
              {onOpenSettings ? (
                <button
                  type="button"
                  className="chat-model-empty-state-action"
                  onClick={() => {
                    setIsMenuOpen(false)
                    onOpenSettings()
                  }}
                >
                  Add Gemini API key
                </button>
              ) : null}
            </div>
          ) : modelOptions.length === 0 ? (
            <div className="chat-model-empty-state" role="status">
              No Gemini models are currently available.
            </div>
          ) : modelOptions.map((option) => {
            const isSelected = option.id === selectedModelId
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                className={`chat-model-option ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  onSelectModel(option.id)
                  setIsMenuOpen(false)
                }}
              >
                {option.label}{option.isDefault ? ' (Standard)' : ''}
              </button>
            )
          })}
      </FloatingPopover>
    </div>
  )
}
