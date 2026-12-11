#!/usr/bin/env node
/**
 * surface-opacity.cjs — the window's ground below full surface opacity, and the
 * factory conversation column, on the real host (D66, D87).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * Below 100 the ground is one surface: the body's canvas fill scaled by the
 * dial, the paper grain on one fixed layer above it at the same share, and
 * nothing between that layer and the eye. The walk reads the stack off the live
 * page — the grain layer's own opacity, the fills every ancestor on the
 * conversation column paints, and the share the body yields — for the four
 * combinations of the glass material and the ambient light, each driven by the
 * control the reader presses.
 *
 * The factory state is read first, with no dial set: the light conversation
 * column wears the paper tile, the host's conversation panel gives its own base
 * fill up, and a surface carrying the host's phase attribute outside that panel
 * — the composer's editor — is painted exactly as the host paints it, because
 * the rule that clears the panel names the container mark instead.
 */
'use strict'
const { openSkinSettings } = require('./settings-route.cjs')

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

/** The address of the paper tile, as the canvas token hands it to the page. */
function paperTexture(page) {
  return page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.backgroundImage = 'var(--dsh-deepcraft-image-paper-texture)'
    document.body.appendChild(probe)
    const url = (/url\("?([^")]+)/.exec(getComputedStyle(probe).backgroundImage) ?? [])[1] ?? ''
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
  const grain = getComputedStyle(document.body, '::before')
  const factor = Number.parseFloat(getComputedStyle(document.body).getPropertyValue('--dsh-deepcraft-background-opacity').trim())
  const fills = []
  for (let node = panel; node !== null && node !== document.body; node = node.parentElement) {
    fills.push({ name: node.getAttribute('data-dsh-deepcraft-part') ?? node.tagName.toLowerCase(), share: share(getComputedStyle(node).backgroundColor) })
  }
  return {
    // The dial stands only below 100; at the factory answer there is no factor to read.
    factor: Number.isFinite(factor) ? factor : null,
    grain: { opacity: Number(grain.opacity), carries: grain.backgroundImage.includes(texture), content: grain.content },
    body: share(getComputedStyle(document.body).backgroundColor),
    html: getComputedStyle(document.documentElement).backgroundColor,
    fills,
    columnTile: column === null ? null : getComputedStyle(column).backgroundImage.includes(texture),
    sidebar: sidebar === null ? null : share(getComputedStyle(sidebar).backgroundColor),
    sidebarRoot: sidebarRoot === null ? null : share(getComputedStyle(sidebarRoot).backgroundColor),
    glass: document.body.getAttribute('data-dsh-deepcraft-material-glass'),
    ambient: document.body.getAttribute('data-dsh-deepcraft-material-ambient'),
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
  await page.waitForTimeout(150)
}

/** Turn the surface opacity dial to one percentage with the slider's own keys. */
async function setOpacity(page, wanted) {
  const slider = rowTitled(page, SKIN.opacity).locator('input[type="range"]')
  await slider.focus()
  await page.keyboard.press('Home')
  for (let step = 0; step < 120; step++) {
    if (await page.evaluate(() => document.body.getAttribute('data-dsh-deepcraft-background-opacity')) === String(wanted)) return
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(40)
  }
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
      read.factory = await page.evaluate(readFactoryInPage, texture)
      await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
      await page.waitForTimeout(400)
      await setOpacity(page, 55)
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-background-opacity') === '55', undefined, { timeout: 15000 })
      await page.waitForTimeout(300)
      read.stacks = {}
      for (const glass of [false, true]) {
        for (const ambient of [false, true]) {
          await setSwitch(page, SKIN.glass, glass)
          await setSwitch(page, SKIN.ambient, ambient)
          await page.waitForTimeout(250)
          read.stacks[`glass:${glass} ambient:${ambient}`] = await page.evaluate(readStackInPage, texture)
        }
      }
      // Back to the factory ground: the dial at 100, glass and ambient as the walk found them.
      await setOpacity(page, 100)
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-background-opacity') === null, undefined, { timeout: 15000 })
      await setSwitch(page, SKIN.glass, true)
      await setSwitch(page, SKIN.ambient, true)
      await page.waitForTimeout(300)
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
      for (const [label, stack] of Object.entries(read.stacks ?? {})) {
        const above = (stack.fills ?? []).reduce((kept, fill) => kept * (1 - fill.share), 1)
        const grainStrength = stack.grain.opacity * above
        const backdrop = (1 - stack.body) * above
        checks.push(check(`${label}：55% 时颗粒以约 55% 的原始强度呈现，桌面背景按 45% 透出`,
          stack.factor === 0.55 && Math.abs(stack.grain.opacity - 0.55) < 1e-6 &&
            Math.abs(grainStrength - 0.55) < 0.01 && Math.abs(backdrop - 0.45) < 0.01 &&
            stack.grain.carries === true && stack.html === 'rgba(0, 0, 0, 0)',
          JSON.stringify({ factor: stack.factor, grain: stack.grain, body: stack.body, above, fills: stack.fills, html: stack.html, grainStrength: Number(grainStrength.toFixed(3)), backdrop: Number(backdrop.toFixed(3)) })))
        checks.push(check(`${label}：颗粒层之上没有第二层按份额缩放的底色`,
          (stack.fills ?? []).length > 0 && (stack.fills ?? []).every((fill) => fill.share === 0),
          JSON.stringify(stack.fills)))
        checks.push(check(`${label}：侧栏的色相只由一列一层按同一份额缩放`,
          stack.sidebarRoot === 0 && (stack.glass === '1'
            ? Math.abs((stack.sidebar ?? 0) - 0.341) < 0.002
            : stack.sidebar === 0.55),
          JSON.stringify({ sidebar: stack.sidebar, sidebarRoot: stack.sidebarRoot, glass: stack.glass })))
      }
      checks.push(check('表面不透明度回到 100% 后颗粒层收起，画布整片不透明',
        read.restored?.factor === null && read.restored?.grain.content === 'none' && read.restored.body === 1,
        JSON.stringify({ factor: read.restored?.factor, grain: read.restored?.grain, body: read.restored?.body })))
      checks.push(check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

module.exports = { surfaceOpacityScenario }
