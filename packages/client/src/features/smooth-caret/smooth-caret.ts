import { COMPOSER_INPUT_SELECTOR } from '@dsh-deepcraft/contracts/dom'
import { closestFrom } from '@dsh-deepcraft/engine/dom'
import { requestFrame } from '@dsh-deepcraft/engine/frame'
import { findComposerCard } from '@dsh-deepcraft/engine/host'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './smooth-caret.manifest'

/**
 * The composer's smooth caret: a glowing two-pixel bar drawn at the text
 * insertion point. Its transform and height are transitioned, so the bar
 * glides to a new line instead of jumping; the input's own selection and
 * events are read only.
 */
const CARET_CLASS = 'dsh-deepcraft-smooth-caret'
/** The caret stays hidden outside its input, so a canvas or card resize cannot leave it behind. */
const HIDDEN = '0'
const SHOWN = '1'

/** The typography a text control's hidden measuring copy repeats, so the marker lands where the browser draws the text. */
const MIRROR_STYLE = [
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'font-stretch',
  'font-feature-settings',
  'font-variation-settings',
  'letter-spacing',
  'word-spacing',
  'line-height',
  'text-transform',
  'text-indent',
  'text-align',
  'tab-size',
  'direction',
  'unicode-bidi',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
] as const

interface CaretBox {
  left: number
  top: number
  height: number
}

/** A computed length, or the fallback when it is `normal` or empty. */
function length(value: string, fallback: number) {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function install(_ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  const overlay = document.createElement('div')
  overlay.className = CARET_CLASS
  overlay.setAttribute('aria-hidden', 'true')
  overlay.setAttribute('data-dsh-deepcraft-quiet', '')
  overlay.style.opacity = HIDDEN
  document.body.appendChild(overlay)

  /** The off-screen copy a text control's text is measured in. */
  const mirror = document.createElement('div')
  mirror.setAttribute('aria-hidden', 'true')
  mirror.setAttribute('data-dsh-deepcraft-quiet', '')
  mirror.style.cssText = 'position:absolute;top:0;left:-100000px;visibility:hidden;pointer-events:none;margin:0;border-style:solid;overflow:visible;'
  document.body.appendChild(mirror)

  let cancelMeasure: (() => void) | null = null
  let alive = true

  /** The input the reader is editing, or null while focus is anywhere else. */
  function focusedInput(): HTMLElement | null {
    const active = document.activeElement
    if (!(active instanceof HTMLElement)) return null
    const input = closestFrom<HTMLElement>(active, COMPOSER_INPUT_SELECTOR)
    if (input === null) return null
    const card = findComposerCard()
    return card !== null && card.contains(input) ? input : null
  }

  /** The visible box inside a control's border and padding. */
  function innerBox(element: HTMLElement, box: DOMRect, style: CSSStyleDeclaration) {
    const left = box.left + length(style.borderLeftWidth, 0) + length(style.paddingLeft, 0)
    const right = box.right - length(style.borderRightWidth, 0) - length(style.paddingRight, 0)
    const top = box.top + length(style.borderTopWidth, 0) + length(style.paddingTop, 0)
    const bottom = box.bottom - length(style.borderBottomWidth, 0) - length(style.paddingBottom, 0)
    return { left, right, top, bottom }
  }

  function visible(box: CaretBox, element: HTMLElement, rect: DOMRect, style: CSSStyleDeclaration) {
    const inner = innerBox(element, rect, style)
    return box.left >= inner.left - 1 && box.left <= inner.right + 1
      && box.top >= inner.top - 1 && box.top <= inner.bottom + 1
  }

  /**
   * The caret box of a contenteditable: a collapsed Range answers the line box
   * directly. An empty editable has no line box yet, so the caret starts where
   * its first character will be drawn.
   */
  function editableBox(input: HTMLElement): CaretBox | null {
    const selection = window.getSelection()
    if (selection === null || selection.rangeCount === 0 || !selection.isCollapsed) return null
    const range = selection.getRangeAt(0)
    if (!input.contains(range.startContainer) || !input.contains(range.endContainer)) return null
    const elementRect = input.getBoundingClientRect()
    const style = getComputedStyle(input)
    const lineHeight = length(style.lineHeight, length(style.fontSize, 16) * 1.4)
    const rect = range.getBoundingClientRect()
    let box: CaretBox
    if (rect.height === 0 && rect.width === 0) {
      box = {
        left: elementRect.left + length(style.borderLeftWidth, 0) + length(style.paddingLeft, 0),
        top: elementRect.top + length(style.borderTopWidth, 0) + length(style.paddingTop, 0),
        height: lineHeight,
      }
    } else {
      box = { left: rect.left, top: rect.top, height: rect.height > 0 ? rect.height : lineHeight }
    }
    return visible(box, input, elementRect, style) ? box : null
  }

  /**
   * The caret box of an input or textarea, measured in an off-screen copy with
   * the control's own typography and wrapping width. The content scrolled out
   * of the control is subtracted, so a long draft keeps the bar on its line.
   */
  function textControlBox(input: HTMLInputElement | HTMLTextAreaElement): CaretBox | null {
    const start = input.selectionStart
    const end = input.selectionEnd
    if (start === null || end === null || start !== end) return null
    const style = getComputedStyle(input)
    for (const name of MIRROR_STYLE) mirror.style.setProperty(name, style.getPropertyValue(name))
    mirror.style.boxSizing = 'content-box'
    mirror.style.width = `${Math.max(0, input.clientWidth - length(style.paddingLeft, 0) - length(style.paddingRight, 0))}px`
    mirror.style.whiteSpace = input instanceof HTMLTextAreaElement ? 'pre-wrap' : 'pre'
    mirror.style.wordBreak = 'normal'
    mirror.style.overflowWrap = 'break-word'
    mirror.replaceChildren()
    mirror.appendChild(document.createTextNode(input.value.slice(0, start)))
    const marker = document.createElement('span')
    marker.textContent = '\u200b'
    mirror.appendChild(marker)
    const mirrorRect = mirror.getBoundingClientRect()
    const markerRect = marker.getBoundingClientRect()
    const elementRect = input.getBoundingClientRect()
    const height = markerRect.height > 0 ? markerRect.height : length(style.lineHeight, length(style.fontSize, 16) * 1.4)
    const box: CaretBox = {
      left: elementRect.left + markerRect.left - mirrorRect.left - input.scrollLeft,
      top: elementRect.top + markerRect.top - mirrorRect.top - input.scrollTop,
      height,
    }
    mirror.replaceChildren()
    return visible(box, input, elementRect, style) ? box : null
  }

  function caretBox(): CaretBox | null {
    const input = focusedInput()
    if (input === null) return null
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) return textControlBox(input)
    return editableBox(input)
  }

  function apply(box: CaretBox | null) {
    if (box === null) {
      overlay.style.opacity = HIDDEN
      return
    }
    overlay.style.height = `${box.height}px`
    overlay.style.transform = `translate3d(${box.left}px, ${box.top}px, 0)`
    overlay.style.opacity = SHOWN
  }

  /** Coalesce every source of a caret move into the next frame's read phase. */
  function requestMeasure() {
    if (!alive || cancelMeasure !== null) return
    let box: CaretBox | null = null
    cancelMeasure = requestFrame({
      read() {
        box = caretBox()
      },
      write() {
        cancelMeasure = null
        if (alive) apply(box)
      },
    })
  }

  function hide() {
    overlay.style.opacity = HIDDEN
  }

  function onSelectionChange() {
    requestMeasure()
  }

  function onFocusOut(event: FocusEvent) {
    const input = closestFrom<HTMLElement>(event.target, COMPOSER_INPUT_SELECTOR)
    if (input === null) return
    const next = event.relatedTarget
    if (!(next instanceof Node) || !input.contains(next)) hide()
    requestMeasure()
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') hide()
    else requestMeasure()
  }

  const inputTarget = (target: EventTarget | null) => closestFrom<HTMLElement>(target, COMPOSER_INPUT_SELECTOR)

  ui.smoothCaret = {
    sync() {
      if (focusedInput() === null) hide()
      else requestMeasure()
    },
    onInput(target) {
      if (inputTarget(target) !== null) requestMeasure()
    },
    onFocusIn(target) {
      if (inputTarget(target) !== null) requestMeasure()
    },
    onPointerDown() {
      requestMeasure()
    },
    onKey() {
      if (focusedInput() !== null) requestMeasure()
    },
    reposition() {
      requestMeasure()
    },
  }
  document.addEventListener('selectionchange', onSelectionChange)
  document.addEventListener('focusout', onFocusOut, true)
  document.addEventListener('visibilitychange', onVisibilityChange)
  requestMeasure()

  return () => {
    alive = false
    if (cancelMeasure !== null) {
      cancelMeasure()
      cancelMeasure = null
    }
    document.removeEventListener('selectionchange', onSelectionChange)
    document.removeEventListener('focusout', onFocusOut, true)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    overlay.remove()
    mirror.remove()
    delete ui.smoothCaret
  }
}
