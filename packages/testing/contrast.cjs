/**
 * contrast.cjs — the WCAG ratio between two computed colours, shared by the
 * lane's scenarios (D66). `palette.cjs` composited surfaces before comparing;
 * this file is only the arithmetic, so a scenario that already knows the two
 * paints answers with the same numbers.
 */
'use strict'

/** One sRGB channel's relative luminance input. */
function linearize(value) {
  const channel = Number(value) / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

/**
 * A computed CSS colour as `[r, g, b, a]`, channels 0–255 and alpha 0–1.
 * Accepts the shapes Chromium answers with: `#rrggbb`, `#rgb`, `rgb[rgba]()`
 * and the `color(srgb …)` form a `color-mix` resolves to. `transparent`,
 * `none` and the empty string read as fully transparent.
 */
function channelsOf(css) {
  const text = String(css).trim()
  if (text === '' || text === 'none' || text === 'transparent') return [0, 0, 0, 0]
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text)
  if (hex !== null) {
    const full = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1]
    return [[0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)), 1].flat()
  }
  const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/.exec(text)
  if (srgb !== null) return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, srgb[4] === undefined ? 1 : Number(srgb[4])]
  const parts = (text.match(/[\d.]+/g) ?? []).map(Number)
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1]
}

/** The relative luminance of one computed colour reading. */
function luminance(css) {
  const channels = channelsOf(css).slice(0, 3).map(linearize)
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

/** A WCAG contrast ratio between two computed colour readings. */
function contrast(a, b) {
  const one = luminance(a)
  const two = luminance(b)
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)
}

/**
 * One computed colour composited over another, alpha and all, answered as an
 * `rgb()` reading: a translucent wash is judged by the paint the reader sees,
 * not by its own token. The base is walked with the same alpha maths, so a
 * translucent ground stacks the way the surfaces do.
 */
function compositeOver(paint, base) {
  const top = channelsOf(paint)
  const under = channelsOf(base)
  const alpha = top[3] + under[3] * (1 - top[3])
  if (alpha === 0) return 'rgb(0, 0, 0)'
  const channel = (at) => Math.round((top[at] * top[3] + under[at] * under[3] * (1 - top[3])) / alpha)
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`
}

/**
 * The skin's own functional tokens (D88) and the host variable each one
 * follows under "follow the host": `scripts/shared/design-tokens.mjs` writes
 * every entry below as `var(<host>)` in the host gate, and `none` stands for
 * a token the host palette leaves with no colour. One table, so the names,
 * the host aliases and the two backgrounds never stand in a second list.
 */
const FUNCTIONAL_HOSTS = {
  model: '--dsw-alias-brand-primary',
  thinking: '--dsw-alias-label-secondary',
  tool: '--dsw-alias-label-secondary',
  agent: '--dsw-alias-label-secondary',
  context: '--dsw-alias-brand-primary',
  notice: '--dsw-alias-state-business-primary',
  success: '--dsw-alias-state-success-primary',
  warning: '--dsw-alias-state-warn-primary',
  error: '--dsw-alias-state-error-primary',
  prose: '--dsw-alias-label-primary',
  quote: '--dsw-alias-label-secondary',
  'quote-bg': 'none',
  'tool-bg': 'none',
}

/**
 * The resolved colour of each named functional token, probed through `var()`
 * on an element so `color-mix` and aliases compute the way a consumer reads
 * them. Runs inside the page; answers '' for a token the palette leaves unset.
 * Self-contained — no closure — because the scenarios pass it into
 * `page.evaluate`, which serialises the function alone; the names ride along
 * as the argument so this file owns no second copy of the table above.
 */
function readTokens(names) {
  const body = getComputedStyle(document.body)
  const probe = document.createElement('span')
  document.body.appendChild(probe)
  const answer = {}
  for (const name of names) {
    const raw = body.getPropertyValue(`--dsh-deepcraft-${name}`).trim()
    probe.style.color = raw === '' ? '' : `var(--dsh-deepcraft-${name})`
    answer[name] = raw === '' ? '' : getComputedStyle(probe).color
    probe.style.color = ''
  }
  probe.remove()
  return answer
}

/**
 * Each functional token's computed value under the host palette beside the
 * host variable it must answer with (D88): the private variable reads the
 * same computed value as its host alias, or the literal `none` where the
 * table names no host. Runs inside the page and receives the table.
 */
const readHostTokens = (page) => page.evaluate((hosts) => {
  const style = getComputedStyle(document.body)
  const answer = {}
  for (const [name, host] of Object.entries(hosts)) {
    answer[name] = {
      value: style.getPropertyValue(`--dsh-deepcraft-${name}`).trim(),
      host: host === 'none' ? 'none' : style.getPropertyValue(host).trim(),
    }
  }
  return answer
}, FUNCTIONAL_HOSTS)

module.exports = { contrast, compositeOver, FUNCTIONAL_HOSTS, readTokens, readHostTokens }
