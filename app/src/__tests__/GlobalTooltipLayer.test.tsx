import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GlobalTooltipLayer } from '../components/GlobalTooltipLayer'

describe('GlobalTooltipLayer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows tooltips only after 500 ms and renders them in the body portal layer', () => {
    render(
      <>
        <button type="button" data-tooltip="Explorer path">
          Hover me
        </button>
        <GlobalTooltipLayer />
      </>,
    )

    fireEvent.mouseOver(screen.getByRole('button', { name: 'Hover me' }))

    act(() => {
      vi.advanceTimersByTime(499)
    })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    const tooltip = screen.getByRole('tooltip')

    expect(tooltip).toHaveTextContent('Explorer path')
    expect(tooltip.parentElement).toBe(document.body)
  })

  it.each([100, 600])('clears the AI tooltip when clicking the switch after %i ms', (delay) => {
    render(<><button data-tooltip="AI Features">AI</button><GlobalTooltipLayer /></>)
    const toggle = screen.getByRole('button', { name: 'AI' })
    fireEvent.mouseOver(toggle)
    act(() => { vi.advanceTimersByTime(delay) })
    fireEvent.click(toggle)
    act(() => { vi.advanceTimersByTime(500) })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('hides the tooltip again when the pointer leaves the target', () => {
    render(
      <>
        <button type="button" data-tooltip="Explorer path">
          Hover me
        </button>
        <GlobalTooltipLayer />
      </>,
    )

    const button = screen.getByRole('button', { name: 'Hover me' })
    fireEvent.mouseOver(button)
    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(screen.getByRole('tooltip')).toBeInTheDocument()

    act(() => {
      fireEvent.mouseOut(button)
    })

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('shows the default tooltip for inline editor links without data-tooltip attributes', () => {
    render(
      <>
        <div className="ProseMirror">
          <a href="https://example.com">Editor link</a>
        </div>
        <GlobalTooltipLayer />
      </>,
    )

    const textNode = screen.getByText('Editor link').firstChild
    expect(textNode).not.toBeNull()

    fireEvent.mouseOver(textNode as Node)

    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(screen.getByRole('tooltip')).toHaveTextContent('Ctrl/Cmd+Click to open')
  })

  it('keeps showing the default tooltip when moving between multiple editor links', () => {
    render(
      <>
        <div className="ProseMirror">
          <a href="https://one.example">First link</a>
          <span> and </span>
          <a href="https://two.example">Second link</a>
        </div>
        <GlobalTooltipLayer />
      </>,
    )

    const firstTextNode = screen.getByText('First link').firstChild
    const secondTextNode = screen.getByText('Second link').firstChild
    expect(firstTextNode).not.toBeNull()
    expect(secondTextNode).not.toBeNull()

    fireEvent.mouseOver(firstTextNode as Node)
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(screen.getByRole('tooltip')).toHaveTextContent('Ctrl/Cmd+Click to open')

    fireEvent.mouseOut(firstTextNode as Node, { relatedTarget: secondTextNode })
    fireEvent.mouseOver(secondTextNode as Node)
    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(screen.getByRole('tooltip')).toHaveTextContent('Ctrl/Cmd+Click to open')
  })

  it('keeps every tooltip inside the viewport without a per-button placement override', () => {
    const originalWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 170 })

    render(
      <>
        <button type="button" data-tooltip="Collapse Chat Panel">
          Collapse
        </button>
        <GlobalTooltipLayer />
      </>,
    )

    const button = screen.getByRole('button', { name: 'Collapse' })
    Object.defineProperty(button, 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(145, 40, 20, 28),
    })
    fireEvent.mouseOver(button)
    act(() => {
      vi.advanceTimersByTime(500)
    })

    const tooltip = screen.getByRole('tooltip')
    Object.defineProperty(tooltip, 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(0, 0, 96, 28),
    })
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })

    expect(tooltip).toHaveStyle({ left: '62px', top: '76px', visibility: 'visible' })
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth })
  })
})
