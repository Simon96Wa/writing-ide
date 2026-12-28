import { useEffect, useState } from 'react'
import { AiFeaturesToggle } from './AiFeaturesToggle'

export type AiActivation = {
  onToggle: () => void
  onDismiss: () => void
}

export function useAiActivationPrompt(
  selection: object | null,
  activation?: AiActivation,
) {
  const [expiredSelection, setExpiredSelection] = useState<object | null>(null)
  const canPrompt = Boolean(activation)

  useEffect(() => {
    if (!selection || !canPrompt || selection === expiredSelection) return
    const timer = window.setTimeout(() => setExpiredSelection(selection), 5000)
    return () => window.clearTimeout(timer)
  }, [selection, canPrompt, expiredSelection])

  const prompt = activation && (!selection || selection !== expiredSelection) ? (
    <>
      <AiFeaturesToggle isEnabled={false} onToggle={activation.onToggle} showTooltip={false} />
      <button type="button" aria-label="Dismiss AI prompt for all tabs" onMouseDown={(event) => event.preventDefault()} onClick={activation.onDismiss}>
        ×
      </button>
    </>
  ) : null

  return { canPrompt, prompt }
}
