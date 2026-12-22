import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContextMenu } from './ContextMenu'

describe('ContextMenu', () => {
  const restoreViewport = () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 })
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 0 })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 0 })
  }

  afterEach(() => {
    restoreViewport()
  })

  it('focuses and navigates enabled actions, activates them with the keyboard, and restores focus on Escape', async () => {
    const user = userEvent.setup()
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    const firstAction = vi.fn()
    const secondAction = vi.fn()
    const onDismiss = vi.fn()

    const { unmount } = render(
      <ContextMenu
        label="Test actions"
        position={{ x: 20, y: 20 }}
        returnFocusTo={trigger}
        onDismiss={onDismiss}
        actions={[
          { id: 'first', label: 'First', onSelect: firstAction },
          { id: 'disabled', label: 'Disabled', onSelect: vi.fn(), disabled: true },
          { id: 'second', label: 'Second', onSelect: secondAction },
        ]}
      />,
    )

    const menu = screen.getByRole('menu', { name: 'Test actions' })
    const first = screen.getByRole('menuitem', { name: 'First' })
    const second = screen.getByRole('menuitem', { name: 'Second' })
    expect(first).toHaveFocus()

    fireEvent.keyDown(menu, { key: 'ArrowDown' })
    expect(second).toHaveFocus()
    await user.keyboard(' ')
    expect(secondAction).toHaveBeenCalledTimes(1)
    expect(firstAction).not.toHaveBeenCalled()
    expect(onDismiss).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(menu, { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledTimes(2)
    expect(trigger).toHaveFocus()

    unmount()
    trigger.remove()
  })

  it('clamps its position to the visible viewport', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 200 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 160 })
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        return this.classList.contains('context-menu') ? 80 : 0
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return this.classList.contains('context-menu') ? 60 : 0
      },
    })

    render(
      <ContextMenu
        label="Test actions"
        position={{ x: 195, y: 155 }}
        returnFocusTo={null}
        onDismiss={vi.fn()}
        actions={[{ id: 'first', label: 'First', onSelect: vi.fn() }]}
      />,
    )

    expect(screen.getByRole('menu', { name: 'Test actions' })).toHaveStyle({
      left: '112px',
      top: '92px',
    })
  })
})
