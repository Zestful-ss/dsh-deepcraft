/**
 * long-text.cjs — the long user message's fold cap on the real host, and the
 * long paste's handoff to the host's own quote node (D89), each read where a
 * reader meets them: the folding in the conversation column, the quoting in
 * the composer and in the body the model receives. The lane's smoke case
 * covers the mount and teardown mechanics on the stand-in; this walk is the
 * one that answers timing and ordering against the shipping host.
 */
'use strict'

/**
 * The long paste and first user message: 32 lines well over the fold cap in
 * any layout, with no empty line inside — a `P`-terminated quote would end at
 * the first blank line, and the answer's own reading is simpler when every
 * line carries content. The lines repeat a word so the width never decides
 * the wrap.
 */
const LONG_TEXT = Array.from({ length: 32 }, (_, index) => `line ${index + 1} ${'word '.repeat(24).trim()}`).join('\n')

/**
 * Paste `text` into the focused composer the way a reader's Ctrl+V does: the
 * clipboard is filled through the CDP permission and the keys are the
 * browser's own, so the paste event is a real one, not a dispatched
 * ClipboardEvent — Lexical and the skin both read the trusted event.
 */
async function pasteIntoComposer(page, text) {
  await page.evaluate(async (value) => { await navigator.clipboard.writeText(value) }, text)
  // A real press first: the host's Lexical binding needs the surface focused
  // before the keys land, and a programmatic focus() alone leaves the key
  // events to the page body.
  await page.click('[data-composer-input]')
  await page.waitForTimeout(150)
  await page.keyboard.press('Control+V')
}

/** The fold state of one user row's bubble, as the reader sees it. */
const readFold = (rows, at) => rows.evaluateAll((nodes, index) => {
  const row = nodes[index]
  if (row === undefined) return null
  const bubble = row.querySelector('[data-message-bubble]')
  const toggle = row.querySelector('.dsh-deepcraft-message-fold-toggle')
  return {
    folded: bubble?.hasAttribute('data-dsh-deepcraft-message-folded') ?? false,
    height: bubble?.getBoundingClientRect().height ?? 0,
    toggles: toggle === null ? 0 : 1,
    expanded: toggle?.getAttribute('aria-expanded') ?? null,
    label: toggle?.textContent ?? null,
  }
}, at)

/**
 * The long paste's turn, sent and settled: the shared opening of both
 * scenarios, which then read the row it leaves (the quote intake against the
 * host, or the skin standing down under dsh-npie-fold).
 */
async function pasteTurn(page, session) {
  await session.context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await page.waitForSelector('[data-composer-input]', { timeout: 60000 })
  await pasteIntoComposer(page, LONG_TEXT)
  // The intake replaces the paste with the host's quote chip; a beat lets
  // the capture-phase handoff land before Enter.
  await page.waitForTimeout(600)
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-chat-flow-kind="user"]', { state: 'attached', timeout: 20000 })
  const { waitForTurn } = require('./prompt.cjs')
  await waitForTurn(page)
}

/**
 * The scenario itself: the long paste becomes the host's quote node before it
 * is sent and the model receives the text as a blockquote — a message the
 * host renders back as its own compact chip, which needs no fold. The fold
 * itself is read on a message typed long: inserted as plain text, sent once
 * the paste turn has settled, and expanded and collapsed through the skin's
 * toggle as a reader does (D89).
 */
function longTextScenario({ check }) {
  return {
    script: 'greeting',
    prompt: 'a short closing message',
    async beforeSend({ page, session }) {
      await pasteTurn(page, session)
      // The typed turn follows the paste turn: the lane's own closing prompt
      // lands after both, so the assert reads three user rows — the quote
      // chip, the long typed message, the short one.
      await page.click('[data-composer-input]')
      await page.waitForTimeout(150)
      await page.keyboard.insertText(LONG_TEXT)
      await page.waitForTimeout(200)
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.querySelectorAll('[data-chat-flow-kind="user"]').length >= 2, undefined, { timeout: 20000 })
      const { waitForTurn } = require('./prompt.cjs')
      await waitForTurn(page)
    },
    async assert({ page, session, requests }) {
      const checks = []

      // The model-side evidence: the first conversation request's user message.
      const bodies = requests
        .filter((request) => typeof request.url === 'string' && request.url.includes('/v1/messages'))
        .map((request) => { try { return JSON.parse(request.body) } catch { return null } })
        .filter((body) => body !== null)
      const firstCall = bodies.find((body) => Array.isArray(body.messages) && body.messages.some((entry) => {
        const text = typeof entry.content === 'string' ? entry.content
          : Array.isArray(entry.content) ? entry.content.map((part) => part.text ?? '').join('') : ''
        return entry.role === 'user' && text.includes('line 1 ')
      }))
      const userText = firstCall === undefined ? '' : (() => {
        const entry = firstCall.messages.find((item) => item.role === 'user')
        return typeof entry.content === 'string' ? entry.content
          : Array.isArray(entry.content) ? entry.content.map((part) => part.text ?? '').join('') : ''
      })()
      const lines = userText.split('\n')
      const quoted = lines.filter((line) => line.startsWith('>')).length
      const missing = Array.from({ length: 32 }, (_, index) => `line ${index + 1} `).filter((marker) => !userText.includes(marker))
      checks.push(check('长粘贴的正文作为宿主 Markdown 引用完整到达模型',
        firstCall !== undefined && quoted >= 32 && missing.length === 0,
        JSON.stringify({ found: firstCall !== undefined, quoted, missing: missing.length, head: userText.slice(0, 80) })))

      // The paste row is the host's own compact quote chip: no fold, no toggle.
      const rows = page.locator('[data-chat-flow-kind="user"]')
      const pasteRow = await rows.evaluateAll((nodes) => {
        const row = nodes[0]
        if (row === undefined) return null
        const bubble = row.querySelector('[data-message-bubble]')
        return {
          chip: row.querySelector('[data-quote-preview]') !== null,
          height: bubble === null ? -1 : bubble.getBoundingClientRect().height,
          folded: bubble?.hasAttribute('data-dsh-deepcraft-message-folded') ?? false,
          toggles: row.querySelectorAll('.dsh-deepcraft-message-fold-toggle').length,
        }
      })
      checks.push(check('引用消息渲染为宿主的紧凑芯片,无折叠无开关',
        pasteRow !== null && pasteRow.chip === true && pasteRow.folded === false && pasteRow.toggles === 0,
        JSON.stringify(pasteRow)))

      // The fold: the second user row is the message typed long, the last the
      // walk's own short closing prompt.
      const long = await readFold(rows, 1)
      checks.push(check('键入的长用户消息折叠在一个开关后面',
        long !== null && long.folded === true && long.toggles === 1,
        JSON.stringify(long)))
      if (long !== null && long.toggles === 1) {
        await rows.nth(1).locator('.dsh-deepcraft-message-fold-toggle').click()
        await page.waitForTimeout(300)
        const opened = await readFold(rows, 1)
        checks.push(check('按下开关后气泡展开,折叠属性离开,aria-expanded 翻转',
          opened !== null && opened.folded === false && opened.expanded === 'true' && opened.height > 500,
          JSON.stringify(opened)))
        await rows.nth(1).locator('.dsh-deepcraft-message-fold-toggle').click()
        await page.waitForTimeout(300)
        const closed = await readFold(rows, 1)
        checks.push(check('再次按下后气泡收回折叠状态',
          closed !== null && closed.folded === true && closed.expanded === 'false',
          JSON.stringify(closed)))
      }
      const total = await rows.count()
      const short = await readFold(rows, total - 1)
      checks.push(check('短消息保持宿主原样,无折叠无开关',
        total === 3 && short !== null && short.folded === false && short.toggles === 0,
        JSON.stringify({ total, short })))
      checks.push(check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

/**
 * The peer arbitration read against the real plugin: with dsh-npie-fold
 * installed the skin's folding stands down entirely, its own toggles never
 * appear and its stylesheet stays — the peer owns the fold while it runs
 * (D89).
 */
function npieFoldScenario({ check }) {
  return {
    script: 'greeting',
    prompt: 'a short second message',
    plugins: ['git+https://github.com/BannyLon/dsh-npie-hostkit.git#path:/dsh-npie-fold'],
    beforeSend: ({ page, session }) => pasteTurn(page, session),
    async assert({ page, session }) {
      const checks = []
      const rows = page.locator('[data-chat-flow-kind="user"]')
      const state = await rows.evaluateAll((nodes) => {
        const row = nodes[0]
        if (row === undefined) return null
        const bubble = row.querySelector('[data-message-bubble]')
        return {
          deepcraftFolded: bubble?.hasAttribute('data-dsh-deepcraft-message-folded') ?? false,
          deepcraftToggles: document.querySelectorAll('.dsh-deepcraft-message-fold-toggle').length,
          peerActive: document.querySelector('style[data-plugin="dsh-npie-fold"]') !== null,
        }
      })
      checks.push(check('dsh-npie-fold 运行时页面带着它的运行标记',
        state !== null && state.peerActive === true, JSON.stringify(state)))
      checks.push(check('皮肤的长文折叠整体退让:无自己的折叠属性也无开关',
        state !== null && state.deepcraftFolded === false && state.deepcraftToggles === 0,
        JSON.stringify(state)))
      checks.push(check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

module.exports = { longTextScenario, npieFoldScenario }
