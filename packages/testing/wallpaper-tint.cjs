'use strict'
/**
 * wallpaper-tint.cjs — the wallpaper accent's reach (D88), split out of
 * wallpaper.cjs so that file stays under the stop line (scripts/lint.mjs).
 *
 * The readings here answer in integer sRGB channels: both the material and
 * the canvas token are resolved through one probe's computed background and
 * then painted into a 1x1 canvas, so a color-mix answer and an rgb() answer
 * compare by the colour they actually are, never by their text. An undefined
 * material still answers the empty string.
 *
 * The walk presses the switch on and off again over one still: the veil and
 * the glass family may take the sampled colour, the identity — brand, button,
 * focus, prose, bubble, the semantic inks and the segmented control's pill —
 * must not move, and the off press must leave no inline property behind.
 */

/**
 * Tint-only readings on the page: the material, the canvas it falls back to,
 * the message tint, the inline sample and the identity the tint may not touch.
 */
const readTint = (page) => page.evaluate(() => {
  const html = document.documentElement
  const body = getComputedStyle(document.body)
  const probe = document.createElement('div')
  document.body.appendChild(probe)
  // One probe answers both tokens. The computed colour is painted into a 1x1
  // canvas so the 8-bit channels answer, not the colour-mix text a stylesheet
  // may serialise it as.
  const sample = (token) => {
    probe.style.backgroundColor = `var(${token})`
    const colour = getComputedStyle(probe).backgroundColor
    if (colour === '') return ''
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) return ''
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = colour
    context.fillRect(0, 0, 1, 1)
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data
    return `rgb(${r}, ${g}, ${b})`
  }
  const material = body.getPropertyValue('--dsh-deepcraft-wallpaper-material').trim() === ''
    ? ''
    : sample('--dsh-deepcraft-wallpaper-material')
  const canvasToken = sample('--dsh-deepcraft-canvas')
  const messageTint = body.getPropertyValue('--dsh-deepcraft-message-tint').trim()
  // The identity the tint must never touch (D88): the brand, the primary
  // button, the prose link, the user bubble, the focus colour, the content
  // inks and the segmented control's pill, resolved through var() so a
  // color-mix answers the way a control reads it.
  const identity = (() => {
    const span = document.createElement('span')
    document.body.appendChild(span)
    const resolve = (token) => {
      span.style.color = `var(${token})`
      const value = getComputedStyle(span).color
      span.style.color = ''
      return value
    }
    const active = document.querySelector('.dsh-deepcraft-segment[data-active]')
    const group = active === null ? null : active.closest('.dsh-deepcraft-segments')
    const answer = {
      brand: resolve('--dsw-alias-brand-primary'),
      buttonFill: (() => {
        span.style.backgroundColor = 'var(--dsw-alias-button-primary-fill)'
        const value = getComputedStyle(span).backgroundColor
        span.style.backgroundColor = ''
        return value
      })(),
      link: resolve('--dsh-deepcraft-link'),
      bubble: (() => {
        span.style.backgroundColor = 'var(--dsw-specific-bubble)'
        const value = getComputedStyle(span).backgroundColor
        span.style.backgroundColor = ''
        return value
      })(),
      label: resolve('--dsw-alias-label-primary'),
      focus: (() => {
        span.style.outlineColor = 'var(--dsw-alias-brand-primary)'
        span.style.outlineWidth = '2px'
        span.style.outlineStyle = 'solid'
        const value = getComputedStyle(span).outlineColor
        span.style.outline = ''
        return value
      })(),
      prose: resolve('--dsh-deepcraft-prose'),
      model: resolve('--dsh-deepcraft-model'),
      tool: resolve('--dsh-deepcraft-tool'),
      thinking: resolve('--dsh-deepcraft-thinking'),
      context: resolve('--dsh-deepcraft-context'),
      agent: resolve('--dsh-deepcraft-agent'),
      quote: resolve('--dsh-deepcraft-quote'),
      // The control's sliding pill: the active segment's own group carries the
      // marker and the fill belongs to its ::before; a group without it falls
      // back to the segment's background, which is what the pill replaces.
      pill: group !== null && group.hasAttribute('data-dsh-deepcraft-pill')
        ? getComputedStyle(group, '::before').backgroundColor
        : (active === null ? null : getComputedStyle(active).backgroundColor),
      error: resolve('--dsh-deepcraft-error'),
      warning: resolve('--dsh-deepcraft-warning'),
      success: resolve('--dsh-deepcraft-success'),
      notice: resolve('--dsh-deepcraft-notice'),
    }
    span.remove()
    return answer
  })()
  // The glass family: the overlay tokens the tint is allowed to colour, each
  // resolved the way the surfaces standing on them read it.
  const glassTokens = (() => {
    const fill = document.createElement('div')
    document.body.appendChild(fill)
    const answer = {}
    for (const token of ['--dsw-alias-bg-overlay', '--dsw-alias-card-fill', '--dsw-alias-settings-card-fill', '--dsw-specific-menu', '--dsh-deepcraft-card', '--dsh-deepcraft-raised']) {
      fill.style.backgroundColor = `var(${token})`
      answer[token] = getComputedStyle(fill).backgroundColor
      fill.style.backgroundColor = ''
    }
    fill.remove()
    return answer
  })()
  probe.remove()
  return {
    inlineAccent: html.style.getPropertyValue('--dsh-deepcraft-wallpaper-accent').trim(),
    inlineAccentRgb: html.style.getPropertyValue('--dsh-deepcraft-wallpaper-accent-rgb').trim(),
    material,
    canvasToken,
    messageTint,
    identity,
    glassTokens,
  }
})

/**
 * Press the wallpaper accent on and off over the still already standing, and
 * record the page before, during and after. The switch was pressed off before
 * this walk, so the first reading is the untinted baseline of the same file.
 */
const walkTint = async ({ page, readPage, read, accent, waitSaved, waitFor }) => {
  const withTint = async () => ({ ...(await readPage(page)), ...(await readTint(page)) })
  read.untinted = await withTint()
  await accent.click()
  await waitSaved(page)
  await waitFor(page, 'the sampled accent on the document element', () => document.documentElement.style.getPropertyValue('--dsh-deepcraft-wallpaper-accent') !== '')
  await page.waitForTimeout(200)
  read.tinted = await withTint()
  // Same still, tint on: only the host's dark marker flips. The document
  // element's painted gradient has to follow the theme by itself — no
  // reopening the wallpaper and no other interaction — while the picture's
  // URL and the sampled colour stand still; taking the marker off again must
  // restore the light gradient byte for byte.
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  await page.waitForTimeout(200)
  read.tintedDark = await withTint()
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
  await page.waitForTimeout(200)
  read.tintedBack = await withTint()
  await accent.click()
  await waitSaved(page)
  await waitFor(page, 'the accent inline properties to clear', () =>
    document.documentElement.style.getPropertyValue('--dsh-deepcraft-wallpaper-accent') === '' &&
    document.documentElement.style.getPropertyValue('--dsh-deepcraft-wallpaper-accent-rgb') === '')
  await page.waitForTimeout(200)
  read.detinted = await withTint()
}

/** The html gradient alone: the picture's url() is the same file throughout. */
const gradientOf = (entry) => {
  const painted = entry?.painted ?? ''
  const cut = painted.indexOf('url(')
  return (cut === -1 ? painted : painted.slice(0, cut)).trim().replace(/,$/, '')
}

/** The tint checks, appended to the framed still's block in the scenario. */
const tintChecks = (check, read) => [
  check('取色关闭时材质面纱逐字节等于画布色，采样色一个也不在页面上',
    read.untinted?.material !== '' && read.untinted?.material === read.untinted?.canvasToken &&
      read.untinted?.inlineAccent === '' && read.untinted?.inlineAccentRgb === '',
    JSON.stringify({ material: read.untinted?.material, canvas: read.untinted?.canvasToken, inline: read.untinted?.inlineAccent })),
  check('取色开启后采样色落到文档根，材质面纱脱离画布色',
    read.tinted?.inlineAccent !== '' && read.tinted?.material !== '' && read.tinted?.material !== read.tinted?.canvasToken &&
      read.tinted?.material !== read.untinted?.material,
    JSON.stringify({ tinted: read.tinted?.material, untinted: read.untinted?.material, canvas: read.tinted?.canvasToken })),
  check('取色开启后静图面纱的渐变确实换色，关掉后逐字节回到未染色（取实际 html 渐变，不比内容图地址）',
    gradientOf(read.tinted) !== gradientOf(read.untinted) && gradientOf(read.detinted) === gradientOf(read.untinted),
    JSON.stringify({ tinted: gradientOf(read.tinted), untinted: gradientOf(read.untinted), detinted: gradientOf(read.detinted) })),
  check('取色开启时只切宿主明暗：html 渐变随深浅换色、切回逐字节复原，图像地址与采样色不动',
    gradientOf(read.tintedDark) !== gradientOf(read.tinted) &&
      gradientOf(read.tintedBack) === gradientOf(read.tinted) &&
      read.tintedDark?.image === read.tinted?.image && read.tintedBack?.image === read.tinted?.image &&
      read.tintedDark?.inlineAccent === read.tinted?.inlineAccent &&
      read.tintedBack?.inlineAccent === read.tinted?.inlineAccent &&
      read.tintedDark?.inlineAccentRgb === read.tinted?.inlineAccentRgb &&
      read.tintedBack?.inlineAccentRgb === read.tinted?.inlineAccentRgb,
    JSON.stringify({
      light: gradientOf(read.tinted),
      dark: gradientOf(read.tintedDark),
      back: gradientOf(read.tintedBack),
      image: { light: read.tinted?.image, dark: read.tintedDark?.image, back: read.tintedBack?.image },
      accent: { light: read.tinted?.inlineAccent, dark: read.tintedDark?.inlineAccent, back: read.tintedBack?.inlineAccent },
    })),
  check('取色只染材质：玻璃令牌家族随开关变化，至少覆盖层与卡片两样不同',
    (() => {
      const tinted = read.tinted?.glassTokens ?? {}
      const untinted = read.untinted?.glassTokens ?? {}
      const keys = Object.keys(tinted)
      return keys.length >= 2 && keys.filter((key) => tinted[key] !== untinted[key]).length >= 2
    })(),
    JSON.stringify({ tinted: read.tinted?.glassTokens, untinted: read.untinted?.glassTokens })),
  check('取色开关不动身份：品牌、按钮、焦点、正文、用户气泡、语义墨色与分段药丸前后逐字节相同',
    ['brand', 'buttonFill', 'focus', 'link', 'bubble', 'label', 'prose', 'model', 'tool', 'thinking', 'context', 'agent', 'quote', 'pill', 'error', 'warning', 'success', 'notice'].every((key) =>
      read.tinted?.identity?.[key] !== undefined && read.tinted?.identity?.[key] !== null &&
        read.tinted?.identity?.[key] === read.untinted?.identity?.[key]),
    JSON.stringify({ tinted: read.tinted?.identity, untinted: read.untinted?.identity })),
  check('再按一次关掉取色：内联采样色清空，材质与玻璃回到未染色时的逐字节原值',
    read.detinted?.inlineAccent === '' && read.detinted?.inlineAccentRgb === '' &&
      read.detinted?.material === read.untinted?.material &&
      Object.keys(read.detinted?.glassTokens ?? {}).every((key) => read.detinted.glassTokens[key] === read.untinted.glassTokens[key]),
    JSON.stringify({ detinted: { material: read.detinted?.material, glass: read.detinted?.glassTokens }, untinted: { material: read.untinted?.material, glass: read.untinted?.glassTokens } })),
  check('取色开关不动前景消息色：三次读数非空且逐字节相同',
    read.tinted?.messageTint !== '' && read.tinted?.messageTint === read.untinted?.messageTint &&
      read.detinted?.messageTint === read.untinted?.messageTint,
    JSON.stringify({ tinted: read.tinted?.messageTint, untinted: read.untinted?.messageTint, detinted: read.detinted?.messageTint })),
]

module.exports = { readTint, walkTint, tintChecks, gradientOf }
