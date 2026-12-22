import { render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

const editorStyles = readFileSync(resolve(process.cwd(), 'src/styles/editor.css'), 'utf8')
const baseStyles = readFileSync(resolve(process.cwd(), 'src/styles/base.css'), 'utf8')
const appStyles = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8')

const renderEditorLayout = (children: ReactNode) => render(
  <>
    <style>{baseStyles}</style>
    <style>{editorStyles}</style>
    <div className="editor-content">
      <div className="ProseMirror">{children}</div>
    </div>
  </>,
)

describe('app viewport containment', () => {
  it('keeps embedded viewers from programmatically scrolling the app shell', () => {
    const { container } = render(
      <>
        <style>{appStyles}</style>
        <main className="app" />
      </>,
    )

    expect(getComputedStyle(container.querySelector('.app') as Element).overflow).toBe('clip')
  })
})

describe('editor paragraph spacing', () => {
  it('separates only adjacent top-level paragraphs', () => {
    const { getByText } = renderEditorLayout(
      <>
        <p>Opening paragraph</p>
        <p>Following paragraph</p>
      </>,
    )

    const paragraphs = getByText('Opening paragraph').parentElement?.children

    expect(paragraphs).toHaveLength(2)
    expect(paragraphs?.[0].nextElementSibling).toBe(getByText('Following paragraph'))
    expect(getComputedStyle(getByText('Opening paragraph')).margin).toMatch(/^0(?:px)?$/)
    expect(getComputedStyle(getByText('Following paragraph')).marginTop).toBe('0.5em')
  })

  it('keeps paragraphs in ordinary and task-list items compact', () => {
    const { getByText } = renderEditorLayout(
      <>
        <ul>
          <li><p>Bullet item</p></li>
        </ul>
        <ol>
          <li><p>Ordered item</p></li>
        </ol>
        <ul data-type="taskList">
          <li>
            <label><input type="checkbox" /></label>
            <div><p>Task item</p></div>
          </li>
        </ul>
      </>,
    )

    expect(getByText('Bullet item').parentElement?.parentElement?.tagName).toBe('UL')
    expect(getByText('Ordered item').parentElement?.parentElement?.tagName).toBe('OL')
    expect(getByText('Task item').parentElement?.parentElement?.parentElement).toHaveAttribute('data-type', 'taskList')
    expect(getComputedStyle(getByText('Bullet item')).margin).toMatch(/^0(?:px)?$/)
    expect(getComputedStyle(getByText('Ordered item')).margin).toMatch(/^0(?:px)?$/)
    expect(getComputedStyle(getByText('Task item')).margin).toMatch(/^0(?:px)?$/)
  })
})

describe('global tooltip layout', () => {
  it('wraps long tooltip content within the viewport', () => {
    const { getByRole } = render(
      <>
        <style>{baseStyles}</style>
        <div role="tooltip" className="global-tooltip">A long Highlight text that needs to wrap.</div>
      </>,
    )

    const tooltip = getByRole('tooltip')

    expect(getComputedStyle(tooltip).maxWidth).toBe('calc(25vw - 6px)')
    expect(getComputedStyle(tooltip).whiteSpace).toBe('normal')
    expect(getComputedStyle(tooltip).overflowWrap).toBe('anywhere')
  })
})

describe('PDF Highlight List layout', () => {
  it('keeps PDF.js annotation editors in a lower stacking context than reader overlays', () => {
    const { getByLabelText } = render(
      <>
        <style>{editorStyles}</style>
        <div className="pdf-viewer-pages-shell">
          <div className="pdf-highlight-list" aria-label="PDF Highlight List control" />
          <div className="pdf-viewer-pages" aria-label="PDF reader">
            <div className="selectedEditor" style={{ position: 'absolute', zIndex: 100000 }} />
          </div>
        </div>
      </>,
    )

    const list = getByLabelText('PDF Highlight List control')
    const reader = getByLabelText('PDF reader')

    expect(getComputedStyle(reader).position).toBe('absolute')
    expect(getComputedStyle(reader).zIndex).toBe('0')
    expect(Number(getComputedStyle(list).zIndex)).toBeGreaterThan(Number(getComputedStyle(reader).zIndex))
  })

  it('opens beside the toggle on wide readers and beneath it on narrow readers', () => {
    const { getByRole, rerender } = render(
      <>
        <style>{editorStyles}</style>
        <div className="pdf-highlight-list">
          <button type="button" aria-label="PDF Highlight List toggle" />
          <aside aria-label="PDF Highlight List" className="pdf-highlight-list-panel" />
        </div>
        <nav aria-label="Chapter navigation" className="pdf-chapter-navigation-list" />
      </>,
    )

    const toggle = getByRole('button', { name: 'PDF Highlight List toggle' })
    const list = getByRole('complementary', { name: 'PDF Highlight List' })
    const chapterList = getByRole('navigation', { name: 'Chapter navigation' })
    const container = toggle.parentElement

    expect(container).toContainElement(list)
    expect(getComputedStyle(container as Element).width).toBe('28px')
    expect(getComputedStyle(container as Element).height).toBe('28px')
    expect(getComputedStyle(list).position).toBe('absolute')
    expect(getComputedStyle(list).top).toBe('0px')
    expect(getComputedStyle(list).right).toBe('38px')
    expect(getComputedStyle(list).margin).toBe('0px')
    expect(getComputedStyle(list).width).toBe('267px')
    expect(getComputedStyle(list).maxHeight).toBe(getComputedStyle(chapterList).maxHeight)
    expect(getComputedStyle(list).overflowY).toBe(getComputedStyle(chapterList).overflowY)
    expect(getComputedStyle(list).getPropertyValue('overscroll-behavior')).toBe(
      getComputedStyle(chapterList).getPropertyValue('overscroll-behavior'),
    )
    expect(getComputedStyle(list).boxShadow).toBe(getComputedStyle(chapterList).boxShadow)

    rerender(
      <>
        <style>{editorStyles}</style>
        <div className="pdf-highlight-list is-narrow">
          <button type="button" aria-label="PDF Highlight List toggle" />
          <aside aria-label="PDF Highlight List" className="pdf-highlight-list-panel" />
        </div>
        <nav aria-label="Chapter navigation" className="pdf-chapter-navigation-list" />
      </>,
    )

    expect(getComputedStyle(list).top).toBe('36px')
    expect(getComputedStyle(list).right).toBe('0px')
  })

  it('aligns every Highlight checkbox on the same unindented list edge', () => {
    const { getByRole } = render(
      <>
        <style>{baseStyles}</style>
        <style>{editorStyles}</style>
        <aside aria-label="PDF Highlight List" className="pdf-highlight-list-panel">
          <label className="pdf-highlight-list-select-all">
            <input type="checkbox" aria-label="Select all Highlight context" />
            Select all context
          </label>
          <ol>
            <li>
              <input type="checkbox" className="pdf-highlight-list-context-checkbox" aria-label="Include Highlight context" />
              <button type="button">Highlight text</button>
            </li>
          </ol>
        </aside>
      </>,
    )

    const selectAll = getByRole('checkbox', { name: 'Select all Highlight context' })
    const highlight = getByRole('checkbox', { name: 'Include Highlight context' })
    const list = getByRole('complementary', { name: 'PDF Highlight List' })
    const selectAllRow = selectAll.parentElement
    const highlightRows = list.querySelector('ol')

    expect(getComputedStyle(selectAllRow as Element).display).toBe('grid')
    expect(getComputedStyle(selectAllRow as Element).paddingLeft).toBe('6px')
    expect(getComputedStyle(highlightRows as Element).paddingLeft).toBe('6px')
    expect(getComputedStyle(selectAll).marginLeft).toBe('0px')
    expect(getComputedStyle(highlight).marginLeft).toBe('0px')
  })

  it('uses the same closed and active button styles as chapter navigation', () => {
    const { getByRole, rerender } = render(
      <>
        <style>{baseStyles}</style>
        <style>{editorStyles}</style>
        <button type="button" className="pdf-chapter-navigation-toggle" aria-label="Chapter navigation toggle" />
        <button type="button" className="pdf-highlight-list-toggle" aria-label="PDF Highlight List toggle" />
      </>,
    )

    const chapterToggle = getByRole('button', { name: 'Chapter navigation toggle' })
    const highlightToggle = getByRole('button', { name: 'PDF Highlight List toggle' })
    const styleProperties = ['position', 'width', 'height', 'display', 'padding', 'border', 'borderRadius', 'color', 'background', 'cursor', 'transition'] as const

    for (const property of styleProperties) {
      expect(getComputedStyle(highlightToggle)[property]).toBe(getComputedStyle(chapterToggle)[property])
    }

    rerender(
      <>
        <style>{baseStyles}</style>
        <style>{editorStyles}</style>
        <button type="button" className="pdf-chapter-navigation-toggle is-active" aria-label="Chapter navigation toggle" />
        <button type="button" className="pdf-highlight-list-toggle is-active" aria-label="PDF Highlight List toggle" />
      </>,
    )

    for (const property of styleProperties) {
      expect(getComputedStyle(highlightToggle)[property]).toBe(getComputedStyle(chapterToggle)[property])
    }
  })

  it('places the PDF return button below chapter navigation with matching button styles', () => {
    const { getByRole } = render(
      <>
        <style>{editorStyles}</style>
        <button type="button" className="pdf-chapter-navigation-toggle" aria-label="Chapter navigation toggle"><svg /></button>
        <button type="button" className="pdf-back-to-source" aria-label="Back to top"><svg /></button>
      </>,
    )
    const chapterToggle = getByRole('button', { name: 'Chapter navigation toggle' })
    const backButton = getByRole('button', { name: 'Back to top' })
    const chapterStyle = getComputedStyle(chapterToggle)
    const backStyle = getComputedStyle(backButton)

    for (const property of ['width', 'height', 'display', 'padding', 'border', 'borderRadius', 'color', 'background', 'cursor'] as const) {
      expect(backStyle[property]).toBe(chapterStyle[property])
    }
    expect(backStyle.position).toBe('absolute')
    expect(backStyle.left).toBe('19px')
    expect(backStyle.top).toBe('48px')
    expect(getComputedStyle(backButton.querySelector('svg')!).width).toBe(getComputedStyle(chapterToggle.querySelector('svg')!).width)
  })
})
