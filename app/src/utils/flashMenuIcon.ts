export function flashMenuIcon(target: 'explorer' | 'chat' | 'settings' | 'prompt-builder' | 'help') {
  const button = document.querySelector<HTMLButtonElement>(`[data-menu-panel="${target}"]`)
  button?.animate?.(
    [
      { offset: 0.2, backgroundColor: 'var(--accent)', color: 'white' },
      { offset: 0.55, backgroundColor: 'var(--accent)', color: 'white' },
    ],
    { duration: 900, easing: 'ease-in-out' },
  )
}
