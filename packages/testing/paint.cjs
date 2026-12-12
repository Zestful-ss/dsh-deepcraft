/**
 * paint.cjs — one element's ink over the ground the reader receives, for the
 * lane's scenarios (D66, D88).
 *
 * The palette walk and the conversation hierarchy both read a line of text the
 * same way: the element's own colour composited outward through every
 * ancestor's fill and opacity, over the canvas the palette paints. This file
 * owns that walk once. It is a single self-contained page function so the
 * scenarios can hand it to `page.evaluate`; each caller then reads whatever
 * else its elements need (tokens, borders, animation) in its own evaluation.
 */
'use strict'

/**
 * Read one paint per selector. `selectors` maps a stable name to a CSS
 * selector; a name whose selector matches nothing answers null. Runs inside
 * the page.
 */
function readPaintsInPage(selectors) {
  const colourOf = (css) => {
    const text = String(css).trim()
    const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?/.exec(text)
    if (srgb !== null) return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, srgb[4] === undefined ? 1 : Number(srgb[4])]
    const parts = (text.match(/[\d.]+/g) ?? []).map(Number)
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts.length > 3 ? parts[3] : 1]
  }
  const over = (paint, base) => {
    const alpha = paint[3] + base[3] * (1 - paint[3])
    if (alpha === 0) return [0, 0, 0, 0]
    const channel = (at) => (paint[at] * paint[3] + base[at] * base[3] * (1 - paint[3])) / alpha
    return [channel(0), channel(1), channel(2), alpha]
  }
  const painted = (colour) => `rgb(${colour.slice(0, 3).map((value) => Math.round(value)).join(', ')})`
  const canvasProbe = document.createElement('div')
  canvasProbe.style.backgroundColor = 'var(--dsh-deepcraft-canvas)'
  document.body.appendChild(canvasProbe)
  const windowCanvas = colourOf(getComputedStyle(canvasProbe).backgroundColor)
  canvasProbe.remove()
  const reading = (node) => {
    const surface = getComputedStyle(node)
    const ink = colourOf(surface.color)
    let withInk = ink
    let withoutInk = [0, 0, 0, 0]
    for (let ancestor = node; ancestor !== null && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor)
      const fill = colourOf(style.backgroundColor)
      const share = Number(style.opacity)
      withInk = over(withInk, fill)
      withoutInk = over(withoutInk, fill)
      withInk[3] *= share
      withoutInk[3] *= share
    }
    return { text: painted(over(withInk, windowCanvas)), ground: painted(over(withoutInk, windowCanvas)), colour: surface.color, fill: surface.backgroundColor }
  }
  const answer = {}
  for (const [name, selector] of Object.entries(selectors)) {
    const node = document.querySelector(selector)
    answer[name] = node === null ? null : reading(node)
  }
  return answer
}

/** One paint per named selector, read on the live page. */
const readPaints = (page, selectors) => page.evaluate(readPaintsInPage, selectors)

module.exports = { readPaints, readPaintsInPage }
