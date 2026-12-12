#!/usr/bin/env node
/**
 * hierarchy.cjs — the conversation's layers and functional colours as the
 * reader receives them, on the real host (D66, D88).
 *
 * The `layers` script answers one prompt with a successful `glob`, a failing
 * generic tool and a markdown carrying a quote, a nested quote, a fenced block
 * and inline code. The walk opens the turn process, every step group, the
 * thinking row and each tool row with the host's own controls, then reads the
 * real elements in both palette halves.
 */
'use strict'
const { contrast } = require('./contrast.cjs')
const { readPaints } = require('./paint.cjs')

const MARK = '[data-chat-flow-kind="assistant-step"] [data-dsh-deepcraft-part~="markdown"]:has(> blockquote)'

const SELECTORS = {
  quote: `${MARK} > blockquote`,
  prose: `${MARK} > p`,
  fenced: `${MARK} pre:not(blockquote pre)`,
  inline: `${MARK} p:not(blockquote p) code`,
  bubble: '[data-message-bubble]',
  thinking: '[data-chat-flow-kind="assistant-step"] [data-variant="think"] [data-disclosure-header] > [data-disclosure-row]',
  ok: '[data-tool="glob"] [data-disclosure-header] > [data-disclosure-row]',
  error: '[data-tool="dc_layers_probe"] [data-disclosure-header] > [data-disclosure-row]',
}

/** What the paints cannot answer: edges, washes, tokens, Shiki inks, row counts. */
function readExtrasInPage() {
  const mark = document.querySelector('[data-chat-flow-kind="assistant-step"] [data-dsh-deepcraft-part~="markdown"]:has(> blockquote)')
  const quote = mark === null ? null : mark.querySelector(':scope > blockquote')
  const fenced = mark === null ? null : mark.querySelector('pre:not(blockquote pre)')
  const bubble = document.querySelector('[data-message-bubble]')
  const thinking = document.querySelector('[data-chat-flow-kind="assistant-step"] [data-variant="think"] [data-disclosure-header] > [data-disclosure-row]')
  const okRow = document.querySelector('[data-tool="glob"][data-state]')
  const errRow = document.querySelector('[data-tool="dc_layers_probe"][data-state]')
  const toolCard = document.querySelector('[data-dsh-deepcraft-part~="tool-io-card"]')
  const probe = document.createElement('span')
  document.body.appendChild(probe)
  const colourOf = (token) => {
    probe.style.color = `var(${token})`
    const value = getComputedStyle(probe).color
    probe.style.color = ''
    return value
  }
  const fillOf = (token) => {
    probe.style.backgroundColor = `var(${token})`
    const value = getComputedStyle(probe).backgroundColor
    probe.style.backgroundColor = ''
    return value
  }
  const tokens = {
    bubble: fillOf('--dsw-specific-bubble'),
    label: colourOf('--dsw-alias-label-primary'),
    prose: colourOf('--dsh-deepcraft-prose'),
    quote: colourOf('--dsh-deepcraft-quote'),
    quoteBg: fillOf('--dsh-deepcraft-quote-bg'),
    toolBg: fillOf('--dsh-deepcraft-tool-bg'),
    thinking: colourOf('--dsh-deepcraft-thinking'),
    tool: colourOf('--dsh-deepcraft-tool'),
    error: colourOf('--dsh-deepcraft-error'),
    success: colourOf('--dsh-deepcraft-success'),
  }
  probe.remove()
  const paintedWith = (root, colour) => root === null ? 0 : [...root.querySelectorAll('*')].filter((node) => {
    const style = getComputedStyle(node)
    return style.color === colour || style.fill === colour
  }).length
  return {
    quote: quote === null ? null : {
      edge: getComputedStyle(quote).borderLeftColor,
      fill: getComputedStyle(quote).backgroundColor,
      nestedWashes: [...quote.querySelectorAll(':scope blockquote')].map((node) => getComputedStyle(node).backgroundColor),
    },
    bubble: bubble === null ? null : { fill: getComputedStyle(bubble).backgroundColor },
    bubbleInk: bubble === null ? null : (() => {
      let deepest = bubble
      for (const node of bubble.querySelectorAll('*')) {
        if ((node.textContent ?? '').trim() !== '') deepest = node
      }
      return getComputedStyle(deepest).color
    })(),
    thinkingColour: thinking === null ? null : getComputedStyle(thinking).color,
    okSuccess: paintedWith(okRow, tokens.success),
    okErrors: paintedWith(okRow, tokens.error),
    errErrors: paintedWith(errRow, tokens.error),
    errorText: errRow === null ? null : (() => {
      const node = errRow.querySelector('[data-error]')
      return node === null ? null : getComputedStyle(node).color
    })(),
    toolCardFill: toolCard === null ? null : getComputedStyle(toolCard).backgroundColor,
    shiki: fenced === null ? [] : [...fenced.querySelectorAll('span[style*="color"]')]
      .filter((span) => (span.textContent ?? '').trim() !== '')
      .map((span) => getComputedStyle(span).color),
    tokens,
    okState: okRow === null ? null : okRow.getAttribute('data-state'),
    errorState: errRow === null ? null : errRow.getAttribute('data-state'),
    counted: {
      thinkingRows: document.querySelectorAll('[data-chat-flow-kind="assistant-step"] [data-variant="think"] [data-disclosure-header] > [data-disclosure-row]').length,
      toolCards: document.querySelectorAll('[data-dsh-deepcraft-part~="tool-io-card"]').length,
    },
  }
}

/** Both palette halves through the host's own marker, settled before each read. */
async function readBoth(page) {
  const settle = async (dark) => {
    await page.evaluate((on) => {
      if (on) document.body.setAttribute('data-ds-dark-theme', '')
      else document.body.removeAttribute('data-ds-dark-theme')
    }, dark)
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.waitForTimeout(200)
  }
  await settle(false)
  const light = { paints: await readPaints(page, SELECTORS), extras: await page.evaluate(readExtrasInPage) }
  await settle(true)
  const dark = { paints: await readPaints(page, SELECTORS), extras: await page.evaluate(readExtrasInPage) }
  await settle(false)
  return { light, dark }
}

/** Open the turn process and every still-closed step group. */
async function openProcess(page) {
  const turn = page.locator('button[data-turn-process]').first()
  if (await turn.count() === 0) return
  if (await turn.getAttribute('aria-expanded') === 'false') {
    await turn.click()
    await page.waitForFunction(() => document.querySelector('button[data-turn-process]')?.getAttribute('aria-expanded') === 'true', undefined, { timeout: 10000 })
    await page.waitForTimeout(250)
  }
  const closed = page.locator('[data-step-process] button[aria-expanded="false"]')
  for (let at = 0; at < 8 && await closed.count() > 0; at++) {
    await closed.first().click()
    await page.waitForTimeout(200)
  }
}

/** Open the thinking row and every tool row's disclosure. */
async function openRows(page) {
  for (const selector of [SELECTORS.thinking, SELECTORS.ok, SELECTORS.error]) {
    const row = page.locator(selector).first()
    if (await row.count() === 0) continue
    if (await row.getAttribute('aria-expanded') !== 'true') {
      await row.click()
      await page.waitForTimeout(300)
    }
  }
}

function hierarchyScenario({ check }) {
  const read = {}
  return {
    script: 'layers',
    prompt: 'look at the workspace',
    viewport: { width: 1440, height: 900 },
    deadlineMs: 360000,
    async afterTurn({ page }) {
      await openProcess(page)
      await openRows(page)
      read.first = await readBoth(page)
      read.opened = await page.evaluate(() => ({
        thinkingRows: document.querySelectorAll('[data-chat-flow-kind="assistant-step"] [data-variant="think"] [data-disclosure-header] > [data-disclosure-row]').length,
        okRows: document.querySelectorAll('[data-tool="glob"][data-state]').length,
        errorRows: document.querySelectorAll('[data-tool="dc_layers_probe"][data-state]').length,
        toolCards: document.querySelectorAll('[data-dsh-deepcraft-part~="tool-io-card"]').length,
      }))
    },
    async assert({ session }) {
      const checks = []
      for (const scheme of ['light', 'dark']) {
        const side = read.first?.[scheme]
        const label = scheme === 'light' ? '浅色' : '深色'
        if (side === undefined || side === null) {
          checks.push(check(`${label}：对话层次的读取在页面上完成`, false, 'no reading'))
          continue
        }
        const { paints, extras } = side
        const ratio = (line) => (line === null || line === undefined ? null : contrast(line.text, line.ground))
        const ratios = {
          prose: ratio(paints.prose),
          quote: ratio(paints.quote),
          fenced: ratio(paints.fenced),
          inline: ratio(paints.inline),
          bubble: ratio(paints.bubble),
          thinking: ratio(paints.thinking),
          ok: ratio(paints.ok),
          error: ratio(paints.error),
        }
        checks.push(check(`${label}：正文、引文、行内代码与代码块文字在各自真实地面上都不低于 4.5:1`,
          Object.values({ prose: ratios.prose, quote: ratios.quote, fenced: ratios.fenced, inline: ratios.inline })
            .every((value) => value !== null && value >= 4.5),
          JSON.stringify(ratios)))
        checks.push(check(`${label}：引文左边描边逐字节等于引文令牌，淡底逐字节等于引文淡底令牌，嵌套引文不再叠底`,
          extras.quote !== null &&
            extras.tokens.quote !== '' && extras.quote.edge === extras.tokens.quote &&
            extras.tokens.quoteBg !== '' && extras.quote.fill === extras.tokens.quoteBg &&
            extras.quote.nestedWashes.length >= 1 &&
            extras.quote.nestedWashes.every((fill) => fill === 'rgba(0, 0, 0, 0)'),
          JSON.stringify(extras.quote)))
        checks.push(check(`${label}：正文墨色逐字节读正文令牌`,
          paints.prose !== null && paints.prose.colour === extras.tokens.prose,
          JSON.stringify({ prose: paints.prose?.colour, token: extras.tokens.prose })))
        checks.push(check(`${label}：围栏代码块保留原生语法着色`,
          extras.shiki.length >= 2 && new Set(extras.shiki).size >= 2 && extras.shiki.some((colour) => colour !== extras.tokens.prose),
          JSON.stringify({ inks: extras.shiki.slice(0, 6) })))
        checks.push(check(`${label}：用户气泡由宿主气泡令牌着色且可读，文字保持宿主正文色`,
          extras.bubble !== null && paints.bubble !== null &&
            extras.bubble.fill === extras.tokens.bubble &&
            extras.bubbleInk === extras.tokens.label &&
            extras.tokens.label !== extras.tokens.prose && ratios.bubble !== null && ratios.bubble >= 4.5,
          JSON.stringify({ fill: extras.bubble?.fill, ink: extras.bubbleInk, label: extras.tokens.label, ratio: ratios.bubble })))
        checks.push(check(`${label}：思考行读思考令牌`,
          paints.thinking !== null && extras.thinkingColour === extras.tokens.thinking,
          JSON.stringify({ row: extras.thinkingColour, token: extras.tokens.thinking })))
        // Tool rows: the successful call wears the tool ink and a success
        // mark; the failed generic call wears the error ink and its error
        // text, and never the tool ink (D88).
        checks.push(check(`${label}：成功的工具行读工具令牌并画出成功色，错误工具行读错误令牌、错误文字着错误色且不读工具色`,
          extras.okState === 'ok' && paints.ok !== null && paints.ok.colour === extras.tokens.tool &&
            extras.okSuccess >= 1 && extras.okErrors === 0 &&
            extras.errorState === 'error' && paints.error !== null && paints.error.colour === extras.tokens.error &&
            extras.errorText === extras.tokens.error && extras.errErrors >= 1,
          JSON.stringify({ okState: extras.okState, ok: paints.ok?.colour, okSuccess: extras.okSuccess, okErrors: extras.okErrors, errorState: extras.errorState, error: paints.error?.colour, errorText: extras.errorText, errErrors: extras.errErrors, tokens: { tool: extras.tokens.tool, error: extras.tokens.error, success: extras.tokens.success } })))
        checks.push(check(`${label}：展开的工具卡片底色逐字节等于工具淡底令牌`,
          extras.toolCardFill !== null && extras.toolCardFill === extras.tokens.toolBg,
          JSON.stringify({ fill: extras.toolCardFill, token: extras.tokens.toolBg })))
      }
      checks.push(check('思考行、成功工具行、错误工具行与通用工具卡片都真实出现并展开',
        read.opened?.thinkingRows >= 1 && read.opened?.okRows >= 1 && read.opened?.errorRows >= 1 && read.opened?.toolCards >= 1,
        JSON.stringify(read.opened)))
      const [light, dark] = [read.first?.light?.extras, read.first?.dark?.extras]
      const statuses = ['thinking', 'tool', 'prose', 'quote']
      checks.push(check('明暗两态的功能前景令牌都解析为实色',
        light !== undefined && dark !== undefined && statuses.every((name) => {
          for (const side of [light, dark]) {
            const value = side.tokens?.[name] ?? ''
            if (value === '' || value === 'rgba(0, 0, 0, 0)') return false
          }
          return true
        }),
        JSON.stringify({ light: light?.tokens, dark: dark?.tokens })))
      checks.push(check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

module.exports = { hierarchyScenario, openProcess, openRows }
