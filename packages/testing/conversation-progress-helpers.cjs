const fs = require('node:fs')
const path = require('node:path')
const { openSkinSettings, openSettingsTab, openHostSettingsDialog } = require('./settings-route.cjs')
const { MESSAGES_PATH } = require('./mock-llm.cjs')

const GATE_TIMEOUT_MS = 20000
const CONFIG_WAIT_MS = 15000

const SELECTORS = {
  scroll: '[data-conversation-scroll]',
  flow: '[data-chat-flow]',
  running: '[data-chat-running]',
  history: '.dsh-deepcraft-progress-history',
  earlier: '[data-dsh-deepcraft-progress-earlier]',
  thinkingMark: '[data-dsh-deepcraft-progress-thinking]',
  label: '.dsh-deepcraft-progress-label',
  action: '.dsh-deepcraft-progress-action',
  status: '.dsh-deepcraft-progress-status',
  turnProcess: 'button[data-turn-process]',
  stepProcess: '[data-step-process]',
  groupHeader: 'button[data-process-activity]',
  thinkingRow: '[data-variant="think"] [data-disclosure-header] > [data-disclosure-row]',
  toolRow: '[data-tool] [data-disclosure-header] > [data-disclosure-row]',
  workspaceRow: '[data-row-key^="workspace:"]',
  hostSessionRow: '[data-row-key^="session:"]',
  stop: 'button[aria-label="停止生成"], button[aria-label="Stop generating"]',
}

const COPY = {
  apply: /应用 Codex 会话预设|Apply Codex conversation preset/,
  disable: /关闭进度聚合|Turn off progress grouping/,
  enable: /开启进度聚合|Turn on progress grouping/,
  showEarlier: /查看此前过程|Show earlier work/,
  hideEarlier: /收起此前过程|Hide earlier work/,
  thinking: /正在思考|Thinking/,
  paused: /DSH 设置已更改，进度聚合已暂停|DSH settings changed; progress grouping is paused/,
  stopped: /已停止|Stopped/,
  duration: /已完成|用时|Worked|Took/,
}

/** One checkpoint's arrival and release signals; the mock model waits on the release. */
function createGate(name) {
  let entered = false
  let arrivedResolve
  let releaseResolve
  let released = false
  const arrived = new Promise((resolve) => { arrivedResolve = resolve })
  const freed = new Promise((resolve) => { releaseResolve = resolve })
  return {
    name,
    entered: () => entered,
    arrival: () => withTimeout(arrived, `${name} arrival`),
    async enter() {
      if (!entered) {
        entered = true
        arrivedResolve()
      }
      await withTimeout(freed, `${name} release`)
    },
    release() {
      if (released) return
      released = true
      releaseResolve()
    },
  }
}

function withTimeout(promise, label) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`checkpoint "${label}" timed out after 20 s`)), GATE_TIMEOUT_MS)
    }),
  ]).finally(() => { clearTimeout(timer) })
}

function createSignals() {
  const gates = new Map()
  for (const name of ['reply2:arguments', 'reply3:thinking', 'reply4:arguments', 'reply5:arguments', 'reply8:thinking']) {
    gates.set(name, createGate(name))
  }
  return {
    gate: (name) => {
      const gate = gates.get(name)
      if (gate === undefined) throw new Error(`no checkpoint named "${name}"`)
      return gate
    },
    releaseArrived() {
      for (const gate of gates.values()) if (gate.entered()) gate.release()
    },
  }
}

let activeSignals = null

/** Establish this run's independent arrival and release signals for every checkpoint. */
function startSignals() {
  activeSignals = createSignals()
  return activeSignals
}

function checkpointFor(name, expected) {
  return (phase) => {
    if (phase !== expected) return undefined
    if (activeSignals === null) throw new Error(`checkpoint ${name} (${phase}) arrived before the run's signals existed`)
    return activeSignals.gate(name).enter()
  }
}

/** Count the model requests carrying a tool catalog: the conversation calls, not the title request. */
function conversationRequests(requests) {
  let count = 0
  for (const request of requests) {
    if (typeof request.url !== 'string' || !request.url.includes(MESSAGES_PATH)) continue
    let body
    try { body = JSON.parse(request.body) } catch { continue }
    if (Array.isArray(body.tools) && body.tools.length > 0) count += 1
  }
  return count
}

/** Read the `ui-chat` entry's fields from the scratch profile's patch file. */
function readChatConfig(home) {
  const file = path.join(home, 'profiles', 'web', 'cordis.patch.yml')
  if (!fs.existsSync(file)) return {}
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  const out = {}
  for (let i = 0; i < lines.length; i++) {
    if (!/^-\s+id:\s*['"]?ui-chat['"]?\s*$/.test(lines[i])) continue
    let inConfig = false
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j]
      if (/^-\s/.test(line)) break
      if (/^\s+config:\s*$/.test(line)) { inConfig = true; continue }
      if (!inConfig) continue
      if (/^\s{0,2}\S/.test(line)) break
      const match = /^\s+([A-Za-z0-9_]+):\s*(.*?)\s*$/.exec(line)
      if (match !== null) out[match[1]] = match[2].replace(/^['"]|['"]$/g, '')
    }
  }
  return out
}

async function waitForConfig(home, expected, what, timeoutMs = CONFIG_WAIT_MS) {
  const started = Date.now()
  for (;;) {
    const read = readChatConfig(home)
    if (Object.entries(expected).every(([key, value]) => read[key] === value)) return read
    if (Date.now() - started > timeoutMs) {
      throw new Error(`${what}: ui-chat config did not reach ${JSON.stringify(expected)} within ${timeoutMs} ms; read ${JSON.stringify(read)}`)
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

async function waitFor(page, fn, arg, what, timeout = 20000) {
  try {
    return await page.waitForFunction(fn, arg, { timeout })
  } catch (error) {
    throw new Error(`${what}: ${error.message}`)
  }
}

/** Wait until a visible live group header names `activity` and shows `detail` in its text. */
function waitForLiveAction(page, activity, detail) {
  return waitFor(page, (args) => {
    const shown = (element) => {
      if (!(element instanceof Element)) return false
      const style = getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden') return false
      const rect = element.getBoundingClientRect()
      return rect.width > 0 && rect.height > 0 && element.checkVisibility()
    }
    for (const button of document.querySelectorAll(args.groupHeader)) {
      if (button.getAttribute('data-process-activity') !== args.activity || !shown(button)) continue
      if ((button.textContent ?? '').includes(args.detail)) return true
    }
    return false
  }, { ...SELECTORS, activity, detail }, `live ${activity} action showing ${detail}`)
}

/** Wait until the running turn shows the latest explanation and has folded the earlier one behind the button. */
function waitForFocusedTurn(page, latestText) {
  return waitFor(page, (args) => {
    const flow = document.querySelector(args.flow)
    if (flow === null) return false
    const history = document.querySelector(args.history)
    if (history === null || !history.checkVisibility()) return false
    const text = flow.innerText
    return text.includes(args.latestText) && !text.includes(args.firstText)
  }, { ...SELECTORS, latestText, firstText: '先查找时序图。' }, 'focused running turn')
}

/** Wait until the running turn has folded an earlier row behind its visible reveal button. */
function waitForAggregated(page) {
  return waitFor(page, (args) => {
    const history = document.querySelector(args.history)
    return history !== null && history.checkVisibility() && document.querySelectorAll(args.earlier).length > 0
  }, SELECTORS, 'aggregation visible')
}

/** The newest turn number currently drawn in the conversation. */
function currentTurn(page) {
  return page.evaluate(() => {
    const values = [...document.querySelectorAll('[data-chat-turn]')]
      .map((node) => Number(node.getAttribute('data-chat-turn')))
      .filter((value) => Number.isFinite(value))
    return values.length === 0 ? 0 : Math.max(...values)
  })
}

/** Wait until the named turn shows its completion control and the running row is gone. */
function waitForTurnControl(page, turn, waitStreaming) {
  return waitFor(page, (args) => {
    const button = document.querySelector(`button[data-turn-process="${args.turn}"]`)
    if (button === null || !button.checkVisibility() || document.querySelector(args.running) !== null) return false
    return !args.waitStreaming || document.querySelectorAll('[data-streaming]').length === 0
  }, { turn, running: SELECTORS.running, waitStreaming }, `turn ${turn} completion`)
}

/** Read the plugin's marks and the visible state of the current conversation. */
function readPresentationInPage(args) {
  const shown = (element) => {
    if (!(element instanceof Element)) return false
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
    const rect = element.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return false
    return element.checkVisibility()
  }
  const flow = document.querySelector(args.flow)
  const scroller = document.querySelector(args.scroll)
  const buttons = [...document.querySelectorAll(args.history)]
  const history = buttons[0] ?? null
  const markedThinking = [...document.querySelectorAll(args.thinkingMark)]
  const labels = [...document.querySelectorAll(args.label)]
  const liveHeader = (() => {
    for (const button of document.querySelectorAll(args.groupHeader)) {
      if (button.querySelector(':scope > [data-shimmer]') !== null && shown(button)) return button
    }
    return null
  })()
  const earlierRows = [...document.querySelectorAll(args.earlier)]
  const firstOld = (() => {
    if (flow === null) return null
    for (const element of flow.querySelectorAll('[data-chat-flow-key]')) {
      if ((element.textContent ?? '').includes(args.firstText)) return element
    }
    return null
  })()
  const visibleText = flow === null ? '' : flow.innerText
  const liveHeaders = []
  for (const button of document.querySelectorAll(args.groupHeader)) {
    if (!shown(button)) continue
    const group = button.closest(args.stepProcess)
    liveHeaders.push({
      activity: button.getAttribute('data-process-activity'),
      text: (button.innerText ?? '').replace(/\s+/g, ' ').trim(),
      live: button.querySelector(':scope > [data-shimmer]') !== null,
      expanded: button.getAttribute('aria-expanded'),
      labelVisible: shown(button.querySelector(`:scope > ${args.label}`)),
      labelText: (button.querySelector(`:scope > ${args.label}`)?.textContent ?? '').trim(),
      shimmerDisplay: (() => {
        const shimmer = button.querySelector(':scope > [data-shimmer]')
        return shimmer === null ? null : getComputedStyle(shimmer).display
      })(),
      groupHidden: group === null ? null : !shown(group),
      groupText: group === null ? '' : (group.textContent ?? ''),
    })
  }
  return {
    running: document.querySelector(args.running) !== null,
    holding: document.querySelector(`${args.running}[data-holding]`) !== null,
    history: history === null ? null : {
      visible: shown(history),
      expanded: history.getAttribute('aria-expanded'),
      controls: history.getAttribute('aria-controls'),
      text: (history.textContent ?? '').trim(),
      quiet: history.hasAttribute('data-dsh-deepcraft-quiet'),
    },
    historyCount: buttons.length,
    earlierCount: earlierRows.length,
    markedThinkingCount: markedThinking.length,
    labelCount: labels.length,
    labelVisible: labels.some((label) => shown(label)),
    labelTexts: labels.map((label) => (label.textContent ?? '').trim()),
    firstOldShown: shown(firstOld),
    firstOldHeight: firstOld === null ? null : Math.round(firstOld.getBoundingClientRect().height),
    firstOldTextVisible: visibleText.includes(args.firstText ?? ''),
    latestVisible: visibleText.includes(args.latestText ?? ''),
    liveHeader: liveHeader === null ? null : {
      activity: liveHeader.getAttribute('data-process-activity'),
      text: (liveHeader.innerText ?? '').replace(/\s+/g, ' ').trim(),
      marked: liveHeader.hasAttribute('data-dsh-deepcraft-progress-thinking'),
      labelVisible: shown(liveHeader.querySelector(`:scope > ${args.label}`)),
      labelText: (liveHeader.querySelector(`:scope > ${args.label}`)?.textContent ?? '').trim(),
      shimmerDisplay: (() => {
        const shimmer = liveHeader.querySelector(':scope > [data-shimmer]')
        return shimmer === null ? null : getComputedStyle(shimmer).display
      })(),
    },
    liveHeaders,
    turnProcess: [...document.querySelectorAll(args.turnProcess)].map((button) => ({
      turn: button.getAttribute('data-turn-process'),
      expanded: button.getAttribute('aria-expanded'),
      text: (button.innerText ?? '').replace(/\s+/g, ' ').trim(),
      visible: shown(button),
      disabled: button.disabled,
    })),
    stop: [...document.querySelectorAll(args.stop)].map((button) => ({ visible: shown(button), disabled: button.disabled })),
    composer: (() => {
      const input = document.querySelector('[data-composer-input]')
      return input !== null && shown(input)
    })(),
    scroller: scroller === null ? null : {
      top: Math.round(scroller.scrollTop),
      height: Math.round(scroller.scrollHeight),
      client: Math.round(scroller.clientHeight),
      gap: Math.round(scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop),
      following: document.querySelector('[data-chat-following-tail]') !== null,
    },
    dark: document.body.hasAttribute('data-ds-dark-theme'),
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}

function readPresentation(page, extra) {
  return page.evaluate(readPresentationInPage, {
    ...SELECTORS,
    firstText: extra?.firstText ?? '先查找时序图。',
    latestText: extra?.latestText ?? '正在核对时序图。',
  })
}

/** Open the native disclosure rows of the settled turn so their contents are visible. */
async function openNativeDetails(page) {
  let clicks = 0
  for (let pass = 0; pass < 20; pass++) {
    const clicked = await page.evaluate((args) => {
      const visible = (element) => {
        if (!(element instanceof Element)) return false
        const style = getComputedStyle(element)
        const rect = element.getBoundingClientRect()
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0 && element.checkVisibility()
      }
      for (const button of document.querySelectorAll(`${args.stepProcess} ${args.groupHeader}`)) {
        if (button.getAttribute('aria-expanded') !== 'false' || !visible(button)) continue
        if (button.querySelector(':scope > [data-shimmer]') !== null) continue
        button.click()
        return true
      }
      for (const selector of [args.thinkingRow, args.toolRow]) {
        for (const row of document.querySelectorAll(selector)) {
          if (row.getAttribute('aria-expanded') !== 'false' || !visible(row)) continue
          row.click()
          return true
        }
      }
      return false
    }, SELECTORS)
    if (!clicked) break
    clicks += 1
    await page.waitForTimeout(120)
  }
  return clicks
}

/** Open the skin settings dialog at a width where the sidebar footer is visible, then return to the narrow viewport. */
async function openSkinSettingsNarrow(page) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.waitForTimeout(150)
  await openSkinSettings(page)
  await openSettingsTab(page, 'conversation')
  await page.setViewportSize({ width: 390, height: 640 })
  await page.waitForTimeout(150)
}

/** Click the native PreferenceRow for replies after collapse and pick "all replies". */
async function setFoldedRepliesToAll(page) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.waitForTimeout(150)
  await openHostSettingsDialog(page)
  await page.setViewportSize({ width: 390, height: 640 })
  await page.waitForTimeout(150)
  const nav = page.locator('[role="dialog"][data-shortcut-modal="settings"] nav button')
  const count = await nav.count()
  let picked = false
  for (let i = 0; i < count; i++) {
    const text = (await nav.nth(i).innerText()).trim()
    if (/^(通用设置|General|一般)$/i.test(text)) {
      await nav.nth(i).click()
      picked = true
      break
    }
  }
  if (!picked) throw new Error('native settings General section button not found')
  await waitFor(page, () => {
    const dialog = document.querySelector('[role="dialog"][data-shortcut-modal="settings"]')
    return dialog !== null && /收起后显示的回复|Replies After Collapse/.test(dialog.innerText)
  }, null, 'native replies-after-collapse row')
  const clicked = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"][data-shortcut-modal="settings"]')
    if (dialog === null) return false
    const titles = ['收起后显示的回复', 'Replies After Collapse']
    for (const node of dialog.querySelectorAll('div')) {
      if (node.children.length !== 0) continue
      const text = (node.textContent ?? '').trim()
      if (!titles.includes(text)) continue
      const row = node.parentElement?.parentElement
      const button = row?.querySelector('button[aria-haspopup="menu"]')
      if (button !== undefined && button !== null) {
        button.click()
        return true
      }
    }
    return false
  })
  if (!clicked) throw new Error('native folded-replies selector button not found')
  await waitFor(page, () => {
    for (const item of document.querySelectorAll('[role="menu"] [role="menuitem"]')) {
      const text = (item.textContent ?? '').trim()
      if ((text === '全部回复' || text === 'All replies') && item.checkVisibility()) return true
    }
    return false
  }, null, 'native all-replies menu item')
  const chosen = await page.evaluate(() => {
    for (const item of document.querySelectorAll('[role="menu"] [role="menuitem"]')) {
      const text = (item.textContent ?? '').trim()
      if ((text === '全部回复' || text === 'All replies') && item.checkVisibility()) {
        item.click()
        return true
      }
    }
    return false
  })
  if (!chosen) throw new Error('native all-replies menu item did not click')
}

/** Read the settings control's visible actions and whether they fit the narrow viewport. */
function readSettingsControl(page) {
  return page.evaluate((args) => {
    const shown = (element) => {
      if (!(element instanceof Element) || !element.checkVisibility()) return false
      const style = getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden') return false
      const box = element.getBoundingClientRect()
      return box.width > 0 && box.height > 0
    }
    const root = document.querySelector('.dsh-deepcraft-settings')
    const buttons = [...document.querySelectorAll(args.action)]
    const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(shown)
    const dialog = dialogs.at(-1) ?? null
    const box = dialog === null ? null : dialog.getBoundingClientRect()
    return {
      buttons: buttons.map((button) => {
        const rect = button.getBoundingClientRect()
        return {
          text: (button.textContent ?? '').trim(),
          visible: shown(button),
          disabled: button.disabled,
          inside: box === null ? true : rect.left >= box.left - 1 && rect.right <= box.right + 1,
          rect: { left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), height: Math.round(rect.height) },
        }
      }),
      status: [...document.querySelectorAll(args.status)].map((node) => (node.textContent ?? '').trim()),
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      dialogOverflow: dialog === null ? false : dialog.scrollWidth > dialog.clientWidth + 1,
      viewport: window.innerWidth,
      root: root !== null,
    }
  }, SELECTORS)
}

module.exports = {
  COPY,
  SELECTORS,
  checkpointFor,
  conversationRequests,
  currentTurn,
  openNativeDetails,
  openSkinSettingsNarrow,
  readChatConfig,
  readPresentation,
  readSettingsControl,
  setFoldedRepliesToAll,
  startSignals,
  waitFor,
  waitForAggregated,
  waitForConfig,
  waitForFocusedTurn,
  waitForLiveAction,
  waitForTurnControl,
}
