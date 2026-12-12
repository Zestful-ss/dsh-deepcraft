#!/usr/bin/env node
/**
 * surface-opacity.cjs — the window's ground below full surface opacity, and the
 * factory conversation column, on the real host (D66, D87, D88).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * Below 100 the dial fades one fixed background containing the fill, paper
 * grain and ambient light. The walk reads the background and every covering
 * surface in the four light combinations of glass and ambient light, and in
 * the dark theme with both controls enabled. D88 keeps the paper grain on the
 * dark half as well — adapted down rather than dropped — so the tile reading
 * is the same expectation in both themes.
 *
 * The factory state is read first, with no dial set: the light conversation
 * column wears the paper tile, the host's conversation panel gives its own base
 * fill up, and a surface carrying the host's phase attribute outside that panel
 * — the composer's editor — is painted exactly as the host paints it, because
 * the rule that clears the panel names the container mark instead.
 */
'use strict'
const { openSkinSettings } = require('./settings-route.cjs')
const { waitSaved } = require('./wallpaper-routes.cjs')
const { EVERGARDEN } = require('./palette-pins.cjs')

/** The settings page's own labels, in either interface language. */
const SKIN = {
  appearance: /^(外观|Appearance)$/,
  opacity: /^(表面不透明度|Surface opacity)$/,
  glass: /^(玻璃侧栏|Glass sidebar)$/,
  ambient: /^(环境光|Ambient light)$/,
}

/** The settings row under one title. */
const rowTitled = (page, title) => page.locator('.dsh-deepcraft-settings-row')
  .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: title }) }).first()

/** The selected paper tile in the active colour scheme. */
function paperTexture(page) {
  return page.evaluate(() => {
    const probe = document.createElement('div')
    // The canvas token is what the page paints (body::before and #root); the
    // light rice rule's asset variable is not what the dark palette swaps.
    probe.style.backgroundImage = 'var(--dsh-deepcraft-canvas-texture)'
    document.body.appendChild(probe)
    const value = getComputedStyle(probe).backgroundImage
    // Keep the whole computed URL: a data tile carries ')' inside itself.
    const url = (/^url\("(.*)"\)$/.exec(value) ?? /^url\((.*)\)$/.exec(value) ?? [])[1] ?? ''
    probe.remove()
    return url
  })
}

/** The ground's stack as the page paints it, read from the conversation column outward. */
function readStackInPage(texture) {
  const share = (css) => {
    const text = String(css).trim()
    if (text === '' || text === 'transparent') return 0
    const srgb = /^color\(srgb\s+[\d.]+\s+[\d.]+\s+[\d.]+\s*\/\s*([\d.]+)\)$/.exec(text)
    if (srgb !== null) return Number(srgb[1])
    const parts = (text.match(/[\d.]+/g) ?? []).map(Number)
    return parts.length > 3 ? parts[3] : 1
  }
  const panel = document.querySelector('[data-dsh-deepcraft-holds~="conversation-scroll"]')
  const column = document.querySelector('[data-dsh-deepcraft-part~="center-column"]')
  const sidebar = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
  const sidebarRoot = document.querySelector('[data-dsh-deepcraft-part~="sidebar-root"]')
  const body = getComputedStyle(document.body)
  const canvas = getComputedStyle(document.body, '::before')
  const factor = Number.parseFloat(body.getPropertyValue('--dsh-deepcraft-background-opacity'))
  const background = (style) => ({ fill: share(style.backgroundColor), image: style.backgroundImage })
  const fills = []
  for (let node = panel; node !== null && node !== document.body; node = node.parentElement) {
    fills.push({ name: node.getAttribute('data-dsh-deepcraft-part') ?? node.tagName.toLowerCase(), ...background(getComputedStyle(node)) })
  }
  return {
    // The dial sets its factor only below full opacity.
    factor: Number.isFinite(factor) ? factor : null,
    canvas: {
      ...background(canvas),
      colour: canvas.backgroundColor,
      opacity: Number(canvas.opacity),
      tile: texture !== '' && canvas.backgroundImage.includes(texture),
      washes: (canvas.backgroundImage.match(/radial-gradient\(/g) ?? []).length,
      fixed: canvas.position === 'fixed' && canvas.zIndex === '-1' && body.isolation === 'isolate',
      content: canvas.content,
    },
    body: background(body),
    html: background(getComputedStyle(document.documentElement)),
    fills,
    columnTile: column === null ? null : getComputedStyle(column).backgroundImage.includes(texture),
    sidebar: sidebar === null ? null : share(getComputedStyle(sidebar).backgroundColor),
    sidebarRoot: sidebarRoot === null ? null : share(getComputedStyle(sidebarRoot).backgroundColor),
    glass: document.body.getAttribute('data-dsh-deepcraft-material-glass') === '1',
    ambient: document.body.getAttribute('data-dsh-deepcraft-material-ambient') === '1',
    dark: document.body.hasAttribute('data-ds-dark-theme'),
  }
}

/** What the factory page shows of the column's tile and of the phased surfaces inside it. */
function readFactoryInPage(texture) {
  const panel = document.querySelector('[data-dsh-deepcraft-holds~="conversation-scroll"]')
  const center = document.querySelector('[data-dsh-deepcraft-part~="center-column"]')
  const root = document.querySelector('#root')
  // Every surface inside the column that carries the host's phase attribute,
  // read against the same element cloned out of the column: a rule that reaches
  // it changes the clone's answer, a rule that names another element does not.
  const phased = []
  for (const node of center === null ? [] : center.querySelectorAll('[data-phase]')) {
    if (node === panel) continue
    const clone = node.cloneNode(false)
    document.body.appendChild(clone)
    const live = getComputedStyle(node)
    const copy = getComputedStyle(clone)
    phased.push({
      phase: node.getAttribute('data-phase'),
      same: live.backgroundColor === copy.backgroundColor && live.backgroundImage === copy.backgroundImage,
      live: `${live.backgroundColor} | ${live.backgroundImage.slice(0, 40)}`,
      copy: `${copy.backgroundColor} | ${copy.backgroundImage.slice(0, 40)}`,
    })
    clone.remove()
  }
  // The skin's own sheets: a selector that clears a fill by the host's phase
  // attribute together with the column would open every phased surface in it.
  const offenders = []
  for (const sheet of document.styleSheets) {
    const owner = sheet.ownerNode
    const plugin = owner === null || owner === undefined ? '' : String(owner.getAttribute?.('data-plugin') ?? '')
    if (!plugin.startsWith('dsh-deepcraft')) continue
    let rules = []
    try { rules = [...sheet.cssRules] } catch { continue }
    for (const rule of rules) {
      const selector = (rule.selectorText ?? '').replace(/["']/g, '')
      if (selector.includes('data-phase') && selector.includes('center-column') && /background/.test(rule.style?.cssText ?? '')) offenders.push(selector.slice(0, 200))
    }
  }
  return {
    palette: document.body.getAttribute('data-dsh-deepcraft-palette'),
    dark: document.body.hasAttribute('data-ds-dark-theme'),
    panelFill: panel === null ? null : getComputedStyle(panel).backgroundColor,
    columnTile: center === null ? null : getComputedStyle(center).backgroundImage.includes(texture),
    rootTile: root === null ? null : getComputedStyle(root).backgroundImage.includes(texture),
    phased,
    offenders,
  }
}

/** Put one switch where the walk wants it, pressing the control only when it disagrees. */
async function setSwitch(page, title, on) {
  const control = rowTitled(page, title).locator('[role="switch"]')
  if (((await control.getAttribute('aria-checked')) === 'true') !== on) await control.click()
}

/** Wait for the Host's answers before reading the selected material combination. */
function waitMaterial(page, glass, ambient) {
  return page.waitForFunction((wanted) => {
    const body = document.body
    return !body.hasAttribute('data-dsh-deepcraft-saving') &&
      (body.getAttribute('data-dsh-deepcraft-material-glass') === '1') === wanted.glass &&
      (body.getAttribute('data-dsh-deepcraft-material-ambient') === '1') === wanted.ambient
  }, { glass, ambient }, { timeout: 15000 })
}

/**
 * Turn one amount dial to a value. The control previews on every change and
 * commits once, on the single keyup (shared/amount-control.ts), so an interior
 * value is walked by holding the arrow key down — the browser takes a keydown
 * per step while it stays down — and the one keyup that ends the gesture is the
 * one host write. A press per step would queue a host write per step instead.
 * The two ends take the control's own Home and End. The walk settles before
 * anything reads the dial back.
 *
 * @returns the dial's own bounds, for the caller's own reading of the mirror.
 */
async function setAmount(page, title, wanted) {
  const slider = rowTitled(page, title).locator('input[type="range"]')
  const minimum = Number(await slider.getAttribute('min'))
  const maximum = Number(await slider.getAttribute('max'))
  const step = Number(await slider.getAttribute('step'))
  // A decimal step divides its bound only approximately in binary (0.7 is
  // 13.999999999999998 fifths), so the step is judged by the value it lands on.
  const steps = Math.round((wanted - minimum) / step)
  if (wanted < minimum || wanted > maximum || Math.abs(minimum + steps * step - wanted) > 1e-9) {
    throw new Error(`the dial cannot reach ${wanted}`)
  }
  if (wanted === maximum) {
    await slider.press('End')
  } else if (wanted === minimum) {
    await slider.press('Home')
  } else {
    const moves = Math.round((wanted - Number(await slider.inputValue())) / step)
    if (moves !== 0) {
      const key = moves < 0 ? 'ArrowLeft' : 'ArrowRight'
      await slider.focus()
      await page.keyboard.down(key)
      for (let held = 1; held < Math.abs(moves); held++) await page.keyboard.down(key)
      await page.keyboard.up(key)
    }
  }
  await waitSaved(page)
  const shown = Number(await slider.inputValue())
  if (shown !== wanted) throw new Error(`the dial shows ${shown} instead of ${wanted}`)
  return { minimum, maximum }
}

/** Turn the surface opacity dial to one percentage and wait for the mirror it writes. */
async function setOpacity(page, wanted) {
  const { maximum } = await setAmount(page, SKIN.opacity, wanted)
  await page.waitForFunction((opacity) => {
    const body = document.body
    return !body.hasAttribute('data-dsh-deepcraft-saving') && body.getAttribute('data-dsh-deepcraft-background-opacity') === opacity
  }, wanted === maximum ? null : String(wanted), { timeout: 15000 })
}

function surfaceOpacityScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    viewport: { width: 1440, height: 900 },
    deadlineMs: 360000,
    async beforeSend({ page }) {
      await openSkinSettings(page)
      const texture = await paperTexture(page)
      if (texture === '') throw new Error('the light palette has no paper texture address')
      read.factory = await page.evaluate(readFactoryInPage, texture)
      const original = await page.evaluate(readStackInPage, texture)
      await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
      await setOpacity(page, 55)
      read.stacks = []
      for (const glass of [false, true]) {
        for (const ambient of [false, true]) {
          await setSwitch(page, SKIN.glass, glass)
          await setSwitch(page, SKIN.ambient, ambient)
          await waitMaterial(page, glass, ambient)
          read.stacks.push({ glass, ambient, dark: false, stack: await page.evaluate(readStackInPage, texture) })
        }
      }
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.waitForFunction(() => document.body.hasAttribute('data-ds-dark-theme'))
      const darkTexture = await paperTexture(page)
      if (!darkTexture.startsWith('data:image/svg+xml,') || darkTexture === texture) throw new Error('dark rice paper has no distinct SVG tile')
      read.stacks.push({ glass: true, ambient: true, dark: true, stack: await page.evaluate(readStackInPage, darkTexture) })
      await page.emulateMedia({ colorScheme: 'light' })
      await page.waitForFunction(() => !document.body.hasAttribute('data-ds-dark-theme'))
      // Restore the opacity and the two material settings for the next walk.
      await setOpacity(page, 100)
      await setSwitch(page, SKIN.glass, original.glass)
      await setSwitch(page, SKIN.ambient, original.ambient)
      await waitMaterial(page, original.glass, original.ambient)
      read.restored = await page.evaluate(readStackInPage, texture)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
    },
    async assert({ session }) {
      const problems = session.problems.filter((line) => !/Failed to load resource/.test(line))
      const checks = []
      // The factory column: the light paper tile under a panel that gives its own fill up.
      checks.push(check('出厂浅色对话区看得到纸纹：中栏与页面根佩戴纸张纹理，会话面板让出底色',
        read.factory?.palette === 'evergarden' && read.factory?.dark === false &&
          read.factory?.columnTile === true && read.factory?.rootTile === true &&
          (read.factory?.panelFill === 'rgba(0, 0, 0, 0)' || read.factory?.panelFill === 'transparent'),
        JSON.stringify({ palette: read.factory?.palette, dark: read.factory?.dark, columnTile: read.factory?.columnTile, rootTile: read.factory?.rootTile, panelFill: read.factory?.panelFill })))
      checks.push(check('清底色的规则只作用于会话面板：中栏里其余带 phase 的表面画得与栏外克隆一致',
        (read.factory?.phased ?? []).length > 0 && (read.factory?.phased ?? []).every((row) => row.same === true),
        JSON.stringify(read.factory?.phased)))
      checks.push(check('皮肤样式表里没有把页面相位属性与中栏收进同一条清底色规则的选择器',
        (read.factory?.offenders ?? []).length === 0, JSON.stringify(read.factory?.offenders)))
      const clear = ({ fill, image }) => fill === 0 && image === 'none'
      for (const { glass, ambient, dark, stack } of read.stacks) {
        const label = `${dark ? '深色' : '浅色'} 玻璃${glass ? '开' : '关'} 环境光${ambient ? '开' : '关'}`
        const { canvas } = stack
        const above = stack.fills.reduce((kept, fill) => kept * (1 - fill.fill), 1)
        const backdrop = (1 - stack.html.fill) * (1 - stack.body.fill) * (1 - canvas.fill * canvas.opacity) * above
        checks.push(check(`${label}的画布、纸纹和环境光同组缩放，桌面透出 45%`,
          stack.glass === glass && stack.ambient === ambient && stack.dark === dark &&
            stack.factor === 0.55 && canvas.opacity === stack.factor && canvas.fixed && canvas.content !== 'none' &&
            canvas.fill === 1 && canvas.colour === (dark ? EVERGARDEN.canvas.dark : EVERGARDEN.canvas.light) &&
            canvas.tile === true && canvas.washes === (ambient ? 3 : 0) && Math.abs(backdrop - 0.45) < 0.01,
          JSON.stringify({ factor: stack.factor, canvas, backdrop: Number(backdrop.toFixed(3)) })))
        checks.push(check(`${label}的画布上下各层让出填充与图像`,
          clear(stack.html) && clear(stack.body) && stack.fills.length > 0 && stack.fills.every(clear),
          JSON.stringify({ html: stack.html, body: stack.body, fills: stack.fills })))
        checks.push(check(`${label}的侧栏只用一层缩放后的填充`,
          stack.sidebarRoot === 0 && (glass ? Math.abs((stack.sidebar ?? 0) - 0.341) < 0.002 : stack.sidebar === 0.55),
          JSON.stringify({ sidebar: stack.sidebar, sidebarRoot: stack.sidebarRoot })))
      }
      checks.push(check('表面不透明度恢复 100% 后，背景恢复全不透明并在中栏显示纸纹',
        read.restored.factor === null && read.restored.canvas.content === 'none' && read.restored.body.fill === 1 && read.restored.columnTile === true,
        JSON.stringify(read.restored)))
      checks.push(check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

module.exports = { surfaceOpacityScenario, setOpacity, setAmount }
