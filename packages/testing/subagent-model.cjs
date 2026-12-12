/**
 * subagent-model.cjs — the composer's subagent model entry, and the rule it
 * feeds, on a real host (D66).
 *
 * The entry exists only where a session recorded which routes it may delegate
 * on. This scenario walks its compact trigger, the complete names in the list,
 * saved choices after a reload, and the card in a narrow dark window. The second
 * prompt checks the host rule with calls that omit the route, name an unpicked
 * route, and name the selected route.
 */
'use strict'
const { sendPrompt, waitForTurn } = require('./prompt.cjs')
const { MESSAGES_PATH } = require('./mock-llm.cjs')
const { openSkinSettings, setAccentColor } = require('./settings-route.cjs')

/**
 * The model requests the mock received from `from` on, parsed. The caller
 * takes `requests.length` before it acts, so concurrent scenarios and a shared
 * log directory cannot mix their traffic in (D66). Only `/v1/messages` is
 * parsed: the auxiliary title calls are not conversation requests.
 */
const messagesSince = (requests, from) => requests.slice(from)
  .filter((request) => typeof request.url === 'string' && request.url.startsWith(MESSAGES_PATH))
  .map((request) => JSON.parse(request.body))

/** Whether one model request is a child session's own first call carrying `prompt`. */
const isChildFor = (request, prompt) => Array.isArray(request.messages) &&
  request.messages.length === 1 && JSON.stringify(request.messages).includes(prompt)

/** Every child request among the bodies, duplicates included. */
const childRequests = (bodies, prompt) => bodies.filter((request) => isChildFor(request, prompt))

/** A message's text, whether the host wrote one string or text parts. */
const textOf = (message) => typeof message?.content === 'string'
  ? message.content
  : (Array.isArray(message?.content) ? message.content.map((part) => part.text ?? '').join('') : '')

/** The rule text a parent request carries as its trailing system message. */
function systemText(request) {
  const message = (request?.messages ?? []).findLast((entry) => entry.role === 'system')
  return message === undefined ? '' : textOf(message)
}

/** The parent request for this round's own user prompt, with the rule message. */
const parentFor = (bodies, prompt) => bodies.find((request) => Array.isArray(request.messages) &&
  request.messages.some((entry) => entry.role === 'user' && textOf(entry).includes(prompt)) &&
  request.messages.some((entry) => entry.role === 'system'))

/** Every tool_result the parent sent back to the model, as text. */
function toolResultText(bodies) {
  return bodies.flatMap((request) => (request.messages ?? [])
    .flatMap((message) => Array.isArray(message.content) ? message.content : []))
    .filter((part) => part.type === 'tool_result')
    .map((part) => textOf(part))
    .join('\n')
}

/**
 * Wait for the child request carrying `prompt` to land on its own clock; the
 * page's child-finished text arrives before the child's model call does.
 */
async function waitForChild(requests, from, prompt, timeout = 15000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const bodies = messagesSince(requests, from)
    const child = bodies.find((request) => isChildFor(request, prompt))
    if (child !== undefined) return { child, bodies }
    if (Date.now() >= deadline) return { child: null, bodies }
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
}

/** Two available routes and a long route name absent from the catalog. */
const PROVIDER = 'deepseek-official'
const LONG_MODEL = 'deepseek-v4-flash-opencode-model-with-a-long-provider-route-and-extended-context'
const ROUTES = [
  { provider: PROVIDER, model: 'deepseek-flash' },
  { provider: PROVIDER, model: 'deepseek-v4-pro' },
  { provider: PROVIDER, model: LONG_MODEL },
  // The capsule's own fourth route: the host policy takes it without the
  // catalog naming it, so the count can reach the top rung.
  { provider: PROVIDER, model: `${LONG_MODEL}-capsule` },
]

/**
 * The patch that turns the official settings on with the routes for this boot.
 * The web-app bundle mounts the settings plugin and the standard preset gives
 * the `subagent` tool its model fields; this is the config the Plugins page writes.
 */
const PATCH = [
  '- id: subagent-model-selection-settings',
  '  config:',
  '    enabled: true',
  '    allowedModels:',
  ...ROUTES.flatMap((route) => [`      - provider: ${route.provider}`, `        model: ${route.model}`]),
]

/** Each call's own prompt, so a child request names the call that started it. */
const CHILD = {
  noRoute: 'child no route',
  otherRoute: 'child other route',
  high: 'child picked high',
  backgroundOff: 'child off background',
  askedOff: 'child off asked',
}

/**
 * The scripted answers: three refusals the script makes in order — no pair, an
 * unlisted route and an off-effort call while the pick stands at high — then
 * the one allowed high call. The order is fixed, so every refusal is answered
 * before the allowed call and no call depends on the reader changing the pick
 * mid-turn.
 */
const SCRIPT = {
  conversation: [
    { text: ['Ready when you are.'] },
    { thinking: ['Delegate without naming a route.'], tool: { name: 'subagent', input: { description: 'no route', prompt: CHILD.noRoute } } },
    { thinking: ['Delegate on the other allowed route.'], tool: { name: 'subagent', input: { description: 'other route', prompt: CHILD.otherRoute, provider: ROUTES[1].provider, model: ROUTES[1].model } } },
    { thinking: ['Delegate off while high.'], tool: { name: 'subagent', input: { description: 'picked route off', prompt: CHILD.backgroundOff, provider: ROUTES[0].provider, model: ROUTES[0].model, reasoning_effort: 'off' } } },
    { thinking: ['Delegate on the route the reader picked.'], tool: { name: 'subagent', input: { description: 'picked route', prompt: CHILD.high, provider: ROUTES[0].provider, model: ROUTES[0].model, reasoning_effort: 'high' } } },
    { text: ['child finished'] },
    { text: ['all done'] },
    // The background subagent's finishing notice is one more turn of its own;
    // its ordinary reply carries no tool call.
    { text: ['child finished'] },
    // The reader's own second prompt, after the pick reads "off".
    { thinking: ['Delegate off again.'], tool: { name: 'subagent', input: { description: 'picked route off', prompt: CHILD.askedOff, provider: ROUTES[0].provider, model: ROUTES[0].model, reasoning_effort: 'off' } } },
    { text: ['child finished'] },
    { text: ['done again'] },
    // The second session's own first turn, after the rule has answered.
    { text: ['Second session here.'] },
  ],
  auxiliary: { text: ['Scripted delegation'] },
}

/** The entry's own button, and the card it opens. */
const TRIGGER = '.dsh-deepcraft-subagent-model-btn'
const CARD = '.dsh-deepcraft-subagent-model-popover'
const OPTION = '.dsh-deepcraft-subagent-model-option'
const ENTRY = '.dsh-deepcraft-subagent-model-entry'
const CLEAR = '.dsh-deepcraft-subagent-model-clear'

/** Press the effort option whose label reads `level`, inside the open card. */
function pickEffort(page, level) {
  return page.evaluate((wanted) => {
    const options = [...document.querySelectorAll('.dsh-deepcraft-subagent-model-popover[data-open="true"] .dsh-deepcraft-subagent-model-effort-option')]
    const target = options.find((o) => (o.textContent ?? '').trim().toLowerCase() === wanted)
    if (target === undefined) return false
    target.click()
    return true
  }, level)
}

/** Wait on the record answering the picked route's effort back, not on a pause. */
function waitForEffort(page, level, timeout = 30000) {
  return page.waitForFunction(async (wanted) => {
    const id = document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? ''
    const r = await fetch(`/dsh-deepcraft/subagent-models?session=${encodeURIComponent(id)}`, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then((x) => x.json()).catch(() => null)
    return r !== null && Array.isArray(r.selected) && r.selected[0]?.reasoningEffort === wanted
  }, level, { timeout })
}

/** Read what the entry shows: its text, its state mark, and the card's rows. */
function readEntry(page) {
  return page.evaluate((selectors) => {
    const trigger = document.querySelector(selectors.trigger)
    const card = document.querySelector(selectors.card)
    const open = card !== null && card.getAttribute('data-open') === 'true'
    const box = (element) => {
      if (element === null) return null
      const rect = element.getBoundingClientRect()
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }
    }
    return {
      present: trigger !== null,
      box: box(trigger),
      text: (trigger?.textContent ?? '').trim(),
      state: trigger?.getAttribute('data-dsh-subagent-model') ?? null,
      label: trigger?.getAttribute('aria-label') ?? null,
      expanded: trigger?.getAttribute('aria-expanded') ?? null,
      card: {
        open,
        box: box(card),
        rows: card === null ? [] : [...card.querySelectorAll(selectors.option)].map((row) => {
          const text = row.querySelector('.dsh-deepcraft-popover-item-text')
          return {
            text: (text?.textContent ?? '').trim(),
            desc: (row.querySelector('.dsh-deepcraft-popover-item-desc')?.textContent ?? '').trim(),
            checked: row.getAttribute('aria-checked'),
            lines: text === null ? 0 : text.scrollHeight / parseFloat(getComputedStyle(text).lineHeight),
            clipped: text === null || text.scrollWidth > text.clientWidth,
          }
        }),
      },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    }
  }, { trigger: TRIGGER, card: CARD, option: OPTION })
}

/** The session the page shows. */
function shownSession(page) {
  return page.evaluate(() => document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? '')
}

/**
 * The record the host keeps for one session — the one the page shows unless
 * `session` names another.
 */
function readRecord(page, session) {
  return page.evaluate(async (asked) => {
    const id = asked.session === undefined
      ? document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? ''
      : asked.session
    const response = await fetch(`${asked.path}?session=${encodeURIComponent(id)}`, { credentials: 'same-origin', headers: { accept: 'application/json' } })
    return response.json()
  }, { path: '/dsh-deepcraft/subagent-models', session })
}

/** Open the card unless it is already up: a press on the trigger toggles it. */
async function ensureCardOpen(page) {
  const open = await page.evaluate((selectors) => document.querySelector(selectors.card)?.getAttribute('data-open') === 'true', { card: CARD })
  if (!open) await page.click(TRIGGER)
  await page.waitForSelector(`${CARD}[data-open="true"]`, { timeout: 5000 }).catch(() => {})
}

/** Wait until the entry's accessible name carries the chosen route. */
async function waitForLabel(page, text, timeout = 8000) {
  await page.waitForFunction((wanted) => {
    const trigger = document.querySelector(wanted.selector)
    return trigger !== null && (trigger.getAttribute('aria-label') ?? '').includes(wanted.text)
  }, { selector: TRIGGER, text }, { timeout }).catch(() => {})
}

/** Wait until the entry is in `state` again. */
async function waitForState(page, state, timeout = 8000) {
  await page.waitForFunction((wanted) => document.querySelector(wanted.selector)?.getAttribute('data-dsh-subagent-model') === wanted.state,
    { selector: TRIGGER, state }, { timeout }).catch(() => {})
}

/** The capsule mark's value, both halves' boxes and their computed outline colours. */
function readCapsule(page) {
  return page.evaluate((selectors) => {
    const parent = document.querySelector(selectors.capsule)
    const subagent = document.querySelector(selectors.trigger)
    const model = document.querySelector(selectors.model)
    const box = (element) => {
      if (element === null) return null
      const rect = element.getBoundingClientRect()
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height }
    }
    const colour = (shadow) => String(shadow).match(/rgba?\([^)]+\)/)?.[0] ?? String(shadow)
    return {
      value: parent?.getAttribute(selectors.attr) ?? null,
      label: subagent?.getAttribute('aria-label') ?? '',
      subagent: box(subagent),
      model: box(model),
      subagentColour: colour(subagent === null ? '' : getComputedStyle(subagent).boxShadow),
      modelColour: colour(model === null ? '' : getComputedStyle(model).boxShadow),
      subagentRadius: subagent === null ? null : getComputedStyle(subagent).borderRadius,
      modelRadius: model === null ? null : getComputedStyle(model).borderRadius,
      subagentBorder: subagent === null ? null : parseFloat(getComputedStyle(subagent).borderTopWidth),
      modelBorder: model === null ? null : parseFloat(getComputedStyle(model).borderTopWidth),
      modelShadow: model === null ? null : getComputedStyle(model).boxShadow,
      parentDisplay: parent === null ? null : getComputedStyle(parent).display,
      gap: parent === null ? null : getComputedStyle(parent).gap,
    }
  }, { capsule: '[data-dsh-deepcraft-model-capsule]', attr: 'data-dsh-deepcraft-model-capsule', trigger: TRIGGER, model: '[data-dsh-deepcraft-model-capsule-part="model"]' })
}

/** Wait until the capsule carries `value`; the write follows the host's answer. */
function waitForCapsule(page, value, timeout = 10000) {
  return page.waitForFunction((wanted) => document.querySelector(wanted.selector)?.getAttribute(wanted.attr) === wanted.value,
    { selector: '[data-dsh-deepcraft-model-capsule]', attr: 'data-dsh-deepcraft-model-capsule', value }, { timeout })
    .then(() => true, () => false)
}

/**
 * The capsule's rung, the edge colour and the two halves' ink, each against
 * the token the active palette states: the skin's palettes draw the rung in
 * the model ink and the subagent half in the agent ink, and following the host
 * keeps its own accent and the ink its own chosen-entry rule writes.
 */
function readCapsuleEdge(page, selector) {
  return page.evaluate((selector) => {
    const part = document.querySelector(`${selector} [data-dsh-deepcraft-model-capsule-part="subagent"]`)
    const model = document.querySelector(`${selector} [data-dsh-deepcraft-model-capsule-part="model"]`)
    const parent = document.querySelector(selector)
    const palette = document.body.getAttribute('data-dsh-deepcraft-palette')
    const host = palette === 'host'
    /** The colour one token resolves to in this palette, read off a probe element. */
    const resolve = (value) => {
      const probe = document.createElement('span')
      probe.style.color = value
      document.body.appendChild(probe)
      const resolved = getComputedStyle(probe).color
      probe.remove()
      return resolved
    }
    return {
      value: parent?.getAttribute('data-dsh-deepcraft-model-capsule') ?? null,
      palette,
      dark: document.body.hasAttribute('data-ds-dark-theme'),
      accent: document.body.hasAttribute('data-dsh-deepcraft-accent'),
      customAccent: document.body.hasAttribute('data-dsh-deepcraft-accent') ? resolve('var(--dsh-deepcraft-custom-accent)') : null,
      state: part?.getAttribute('data-dsh-subagent-model') ?? null,
      edge: (String(part === null ? '' : getComputedStyle(part).boxShadow).match(/rgba?\([^)]+\)/) ?? [''])[0],
      // The consumer's own token, spelled out per palette: a fallback chain
      // would let a regression that drops it pass by matching the fallback.
      expected: resolve(host ? 'var(--dsw-alias-state-business-primary)' : 'var(--dsh-deepcraft-model)'),
      ink: part === null ? null : getComputedStyle(part).color,
      expectedInk: resolve(host ? 'var(--dsw-alias-brand-primary)' : 'var(--dsh-deepcraft-agent)'),
      radius: part === null ? null : getComputedStyle(part).borderTopLeftRadius,
      seam: part === null ? null : getComputedStyle(part).borderTopRightRadius,
      modelSeam: model === null ? null : getComputedStyle(model).borderTopLeftRadius,
    }
  }, selector)
}

/** The catalog's own name for the first route's model. */
const PICKED = 'DeepSeek-V4.1-Flash'
/** The catalog's own name for the provider group those routes belong to. */
const PROVIDER_NAME = 'DeepSeek API'

/**
 * What the host's rule says when it refuses a call the reader's pick excludes,
 * and when it refuses one that names no route at all.
 */
const DENIED_NO_PAIR = 'Pass provider and model together from that list'
const DENIED_NOT_PICKED = 'is not one of them'
/** The async fourth call carries "off" while the picked route stands at "high". */
const DENIED_EFFORT = 'Pass reasoning_effort "high", not "off"'
/** What the prompt says while exactly one route is picked. */
const ONLY_ROUTE = 'That is the only route this session delegates on'

/**
 * The scenario itself.
 *
 * @param options.check - the lane's own assertion shape.
 * @returns the scenario the table registers.
 */
function subagentModelScenario({ check }) {
  return {
    script: SCRIPT,
    prompt: 'hello there',
    patch: PATCH,
    async assert({ page, requests }) {
      const checks = []
      await page.waitForSelector(TRIGGER, { timeout: 20000 }).catch(() => {})
      const first = await readEntry(page)
      const firstSession = await shownSession(page)
      const started = await readRecord(page)
      checks.push(check('会话已允许子代理模型时，输入框右侧出现这个入口',
        first.present && first.state === 'empty', JSON.stringify({ present: first.present, state: first.state, text: first.text, record: started })))

      await ensureCardOpen(page)
      const opened = await readEntry(page)
      checks.push(check('弹层按官方允许列表列出每条路由，并写出所属 provider',
        opened.card.rows.length === ROUTES.length && opened.card.rows.every((row) => row.desc === PROVIDER_NAME) &&
          opened.card.rows.some((row) => row.text === PICKED),
        JSON.stringify(opened.card.rows)))
      const longRow = opened.card.rows.find((row) => row.text === LONG_MODEL)
      checks.push(check('长模型名称在面板内换行，完整内容可见',
        longRow !== undefined && longRow.lines > 1 && longRow.clipped === false,
        JSON.stringify(longRow)))
      checks.push(check('弹层开口朝上并落在窗口之内',
        opened.card.box !== null && opened.card.box.top >= 0 && opened.card.box.bottom <= opened.viewport.height &&
          opened.card.box.left >= 0 && opened.card.box.right <= opened.viewport.width,
        JSON.stringify({ box: opened.card.box, viewport: opened.viewport })))

      await page.click(`${CARD}[data-open="true"] ${ENTRY}:nth-child(1) ${OPTION}`, { timeout: 5000 }).catch(() => {})
      await waitForLabel(page, PICKED)
      const picked = await readEntry(page)
      checks.push(check('选中后入口保持紧凑，完整模型名可以从入口名称与勾选行读出',
        picked.text === '' && picked.box !== null && picked.box.width <= 32 && picked.label?.includes(PICKED) &&
          picked.state === 'chosen' && picked.card.rows[0].checked === 'true',
        JSON.stringify({ box: picked.box, label: picked.label, state: picked.state, rows: picked.card.rows })))

      const stored = await readRecord(page)
      checks.push(check('这一条已经写进宿主保存的记录里，并且回到官方允许列表',
        Array.isArray(stored.selected) && stored.selected.length === 1 && stored.selected[0].model === ROUTES[0].model &&
          stored.allowed.length === ROUTES.length && stored.reason === undefined,
        JSON.stringify(stored)))

      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector(TRIGGER, { timeout: 20000 }).catch(() => {})
      await waitForLabel(page, PICKED, 15000)
      const reopened = await readEntry(page)
      checks.push(check('重新打开页面后，入口仍说明这条选择',
        reopened.label?.includes(PICKED) && reopened.state === 'chosen', JSON.stringify({ label: reopened.label, state: reopened.state })))

      await ensureCardOpen(page)
      await page.click(`${CARD}[data-open="true"] ${CLEAR}`)
      await waitForState(page, 'empty')
      const cleared = await readEntry(page)
      const afterClear = await readRecord(page)
      checks.push(check('清除选择后入口回到未选状态，记录里也不再留下这条',
        cleared.state === 'empty' && Array.isArray(afterClear.selected) && afterClear.selected.length === 0,
        JSON.stringify({ state: cleared.state, record: afterClear })))

      // The rule itself: the session delegates again, this time through the
      // scripted calls the mock answers with. The picked route also carries the
      // effort the reader set, so the delegation must name it.
      await ensureCardOpen(page)
      await page.click(`${CARD}[data-open="true"] ${ENTRY}:nth-child(1) ${OPTION}`)
      await waitForLabel(page, PICKED)
      // Set the picked route's effort to "high" through its own sub-list: the
      // last option of the declared ladder.
      const highSet = await pickEffort(page, 'high')
      await waitForEffort(page, 'high')
      const sentAt = requests.length
      await sendPrompt(page, 'delegate now')
      // The turn makes four calls: three refusals, then the allowed high one.
      // Wait on the rows and the child's answer, then read startup from the
      // model requests themselves (D79).
      await page.waitForFunction(() => document.querySelectorAll('[data-chat-flow-kind="tool-call"]').length >= 4 &&
        document.querySelectorAll('[data-streaming]').length === 0, undefined, { timeout: 90000 }).catch(() => {})
      await page.waitForFunction(() => (document.querySelector('[data-chat-flow]')?.textContent ?? '').includes('child finished'),
        undefined, { timeout: 90000 }).catch(() => {})
      const flow = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-chat-flow-kind="tool-call"]')]
        const calls = [...document.querySelectorAll('[data-chat-call-id]')].map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim())
        return {
          toolRows: rows.length,
          calls,
          whole: (document.querySelector('[data-chat-flow]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        }
      })
      const { child: pickedChild, bodies } = await waitForChild(requests, sentAt, CHILD.high)
      const highChildren = childRequests(bodies, CHILD.high)
      const deniedChildren = [CHILD.noRoute, CHILD.otherRoute, CHILD.backgroundOff].flatMap((prompt) => childRequests(bodies, prompt))
      const highEffort = pickedChild?.output_config?.effort
      const highParent = parentFor(bodies, 'delegate now')
      const highInstruction = systemText(highParent)
      const results = toolResultText(bodies)
      checks.push(check('high 档按下成功，本轮首个父请求的系统指令要求 only-route 与 reasoning_effort high',
        highSet === true && highParent !== undefined && highInstruction.includes(ONLY_ROUTE) &&
          highInstruction.includes('reasoning_effort "high"'),
        JSON.stringify({ picked: highSet, parent: highParent !== undefined, onlyRoute: highInstruction.includes(ONLY_ROUTE), effort: highInstruction.includes('reasoning_effort "high"') })))
      // The three refusals: the page keeps their sentences, and the parent's
      // own tool_result echoes carry the same evidence back to the model.
      const refusals = [DENIED_NO_PAIR, DENIED_NOT_PICKED, DENIED_EFFORT]
      checks.push(check('三条被拒绝的调用各自给出拒绝理由：缺参数、不在选择里、强度不符',
        refusals.every((sentence) => flow.whole.includes(sentence)) &&
          refusals.every((sentence) => results.includes(sentence)),
        JSON.stringify({ toolRows: flow.toolRows, calls: flow.calls.length,
          page: refusals.filter((sentence) => flow.whole.includes(sentence)).length,
          toolResults: refusals.filter((sentence) => results.includes(sentence)).length })))
      checks.push(check('三条被拒绝的调用都没有启动子智能体，唯一真实子请求来自被选中的 high',
        highChildren.length === 1 && deniedChildren.length === 0 && highEffort === 'high',
        JSON.stringify({ high: highChildren.length, denied: deniedChildren.length, effort: highEffort ?? null })))
      checks.push(check('选中的那条放行，子代理的答复回到父会话里',
        flow.whole.includes('child finished'), flow.whole.slice(-240)))

      // The narrow window and the dark palette: the same card, still whole.
      await page.setViewportSize({ width: 390, height: 760 })
      await page.evaluate(() => { document.body.setAttribute('data-ds-dark-theme', '') })
      await ensureCardOpen(page)
      const narrow = await readEntry(page)
      checks.push(check('窄窗口与深色下，弹层仍然整块落在窗口之内',
        narrow.card.box !== null && narrow.card.box.left >= 0 && narrow.card.box.right <= narrow.viewport.width &&
          narrow.card.box.top >= 0 && narrow.card.box.bottom <= narrow.viewport.height,
        JSON.stringify({ box: narrow.card.box, viewport: narrow.viewport })))

      // The same route at "off": a second pick overwrites the first's level,
      // the guard now asks for "off", and the provider answers
      // `thinking.type: "disabled"` with no `output_config` at all (its
      // mapping in @deepseek-ai/dsh-llm-deepseek).
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.evaluate(() => { document.body.removeAttribute('data-ds-dark-theme') })
      await ensureCardOpen(page)
      const offSet = await pickEffort(page, 'off')
      // The write can wait on the route resolving the model's ladder while a
      // turn is still in flight, so the record is the gate before the prompt.
      await waitForEffort(page, 'off')
      const offSentAt = requests.length
      await sendPrompt(page, 'delegate again')
      await page.waitForFunction((marker) => document.body.innerText.includes(marker), 'Delegate off again.', { timeout: 20000 }).catch(() => {})
      await waitForTurn(page)
      // The allowed off call starts a child of its own; wait on that request,
      // then read the provider's own fields: thinking disabled, no effort.
      const { child: offChild, bodies: offBodies } = await waitForChild(requests, offSentAt, CHILD.askedOff)
      const offInstruction = systemText(parentFor(offBodies, 'delegate again'))
      const offChildren = childRequests(offBodies, CHILD.askedOff)
      const strayOff = childRequests(offBodies, CHILD.backgroundOff)
      checks.push(check('off 档按下成功，本轮首个父请求的系统指令要求 only-route 与 reasoning_effort off',
        offSet === true && offInstruction.includes(ONLY_ROUTE) && offInstruction.includes('reasoning_effort "off"'),
        JSON.stringify({ picked: offSet, onlyRoute: offInstruction.includes(ONLY_ROUTE), effort: offInstruction.includes('reasoning_effort "off"') })))
      checks.push(check('改选 off 后唯一的子请求把思考关掉，且不再带 effort',
        offChildren.length === 1 && strayOff.length === 0 &&
          offChild?.thinking?.type === 'disabled' && offChild?.output_config === undefined,
        JSON.stringify({ children: offChildren.length, stray: strayOff.length,
          thinking: offChild?.thinking?.type ?? null, outputConfig: offChild?.output_config === undefined ? 'none' : 'present' })))

      // A second session of its own: several routes here, and the first
      // session's single pick is still its own.
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.evaluate(() => { document.body.removeAttribute('data-ds-dark-theme') })
      // The host's own New session row; the skin no longer marks it (D81).
      await page.locator('button[class*="_newSession"]').first().click()
      // The shell swaps the composer for the new-session page's own: typing
      // into the one it replaces lands in a node that is about to leave, and
      // the press then submits nothing.
      await page.waitForFunction((previous) => {
        const shown = document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? ''
        return shown !== previous
      }, firstSession, { timeout: 15000 })
      await sendPrompt(page, 'second session')
      await waitForTurn(page)
      await page.waitForSelector(TRIGGER, { timeout: 20000 }).catch(() => {})
      await ensureCardOpen(page)
      const secondOpened = await readEntry(page)
      const secondRows = secondOpened.card.rows.length
      await page.click(`${CARD}[data-open="true"] ${ENTRY}:nth-child(1) ${OPTION}`, { timeout: 5000 }).catch(() => {})
      await page.waitForSelector(`${CARD}[data-open="true"] ${ENTRY}:nth-child(2) ${OPTION}`, { timeout: 5000 }).catch(() => {})
      await page.click(`${CARD}[data-open="true"] ${ENTRY}:nth-child(2) ${OPTION}`, { timeout: 5000 }).catch(() => {})
      // The accessible name changes when the second write lands.
      await page.waitForFunction((selector) => {
        const trigger = document.querySelector(selector)
        return trigger !== null && /2/.test(trigger.getAttribute('aria-label') ?? '')
      }, TRIGGER, { timeout: 8000 }).catch(() => {})
      const second = await readEntry(page)
      const secondSession = await shownSession(page)
      const secondRecord = await readRecord(page)
      const firstRecord = await readRecord(page, firstSession)
      checks.push(check('另一条会话可以同时选两条，入口说明选择数量',
        secondSession !== firstSession && /2/.test(second.label ?? '') && second.card.rows.length === secondRows &&
          second.card.rows.slice(0, 2).every((row) => row.checked === 'true') && second.card.rows[2]?.checked === 'false',
        JSON.stringify({ second: secondSession, first: firstSession, label: second.label, rows: second.card.rows })))
      checks.push(check('两条会话各自保存自己的选择，互不改写',
        Array.isArray(secondRecord.selected) && secondRecord.selected.length === 2 &&
          Array.isArray(firstRecord.selected) && firstRecord.selected.length === 1 && firstRecord.selected[0].model === ROUTES[0].model &&
          firstRecord.selected[0].reasoningEffort === 'off',
        JSON.stringify({ second: secondRecord.selected, first: firstRecord.selected })))

      // The capsule: no pick, then every rung the count can reach.
      await ensureCardOpen(page)
      await page.click(`${CARD}[data-open="true"] ${CLEAR}`)
      const atZero = await waitForCapsule(page, '0')
      const zero = await readCapsule(page)
      const rungs = []
      for (let n = 1; n <= ROUTES.length; n++) {
        await ensureCardOpen(page)
        await page.click(`${CARD}[data-open="true"] ${ENTRY}:nth-child(${n}) ${OPTION}`, { timeout: 5000 }).catch(() => {})
        // The count in the accessible name is the host's answer; the capsule
        // value alone repeats its previous rung until the write lands.
        await waitForLabel(page, String(n), 15000)
        const wanted = String(Math.min(n, 3))
        if (!await waitForCapsule(page, wanted)) break
        rungs.push(await readCapsule(page))
      }
      const atOne = rungs[0]
      const atTwo = rungs[1]
      const atThree = rungs[2]
      const atFour = rungs[3]
      const colours = [zero, atOne, atTwo, atThree].map((reading) => reading?.subagentColour ?? '')
      checks.push(check('未选时入口已排成胶囊，外框是中性色', atZero && zero.value === '0' && zero.parentDisplay === 'flex' && zero.gap === '0px' && zero.subagentColour !== '', JSON.stringify(zero)))
      checks.push(check('胶囊右端封口：模型半带右侧圆角与右内描边，两半都没有自己的边框',
        zero.subagentRadius === '7px 0px 0px 7px' && zero.modelRadius === '0px 7px 7px 0px' &&
          /-1px 0px 0px 0px inset/.test(zero.modelShadow || '') && zero.subagentBorder === 0 && zero.modelBorder === 0,
        JSON.stringify({ subagentRadius: zero.subagentRadius, modelRadius: zero.modelRadius, modelShadow: zero.modelShadow, borders: [zero.subagentBorder, zero.modelBorder] })))
      checks.push(check('选择 1、2、3 条各取一档外框颜色，三档互不相同',
        colours.length === 4 && new Set(colours).size === 4, JSON.stringify(colours)))
      checks.push(check('第 4 条选择停在同一最高档，两半外框同色且等高相接',
        atFour !== undefined && atFour.value === '3' && atFour.subagentColour === atThree?.subagentColour &&
          atFour.subagent !== null && atFour.model !== null &&
          Math.round(atFour.subagent.height) === 28 && Math.round(atFour.model.height) === 28 &&
          Math.abs(atFour.subagent.right - atFour.model.left) <= 1,
        JSON.stringify(atFour)))
      checks.push(check('无障碍名称与鼠标提示说出未选、1 条与 4 条',
        /未选择|none selected/i.test(zero.label) && /1/.test(atOne?.label ?? '') && /4/.test(atFour?.label ?? ''),
        JSON.stringify({ zero: zero.label, one: atOne?.label, four: atFour?.label })))

      // The host's own model menu and this card are independent: the host
      // keeps its list open while this one opens beside it.
      await page.keyboard.press('Escape')
      await page.click('[data-slot="conversation.input.model"] button')
      await page.waitForSelector('[role="menu"]', { timeout: 5000 }).catch(() => {})
      await page.click(TRIGGER)
      await page.waitForSelector(`${CARD}[data-open="true"]`, { timeout: 5000 }).catch(() => {})
      const menus = await page.evaluate((selectors) => ({
        model: document.querySelector(selectors.model) !== null,
        subagent: document.querySelector(selectors.card) !== null,
      }), { model: '[role="menu"]', card: `${CARD}[data-open="true"]` })
      checks.push(check('宿主的模型菜单与子代理面板互不干扰，两个入口都可打开', menus.subagent && menus.model, JSON.stringify(menus)))
      await page.keyboard.press('Escape')

      // A reload keeps the count, and each session draws its own.
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector(TRIGGER, { timeout: 20000 }).catch(() => {})
      const keptCount = await waitForCapsule(page, '3')
      await waitForLabel(page, '4', 15000)
      const afterReload = await readCapsule(page)
      await page.click(`[data-row-key="session:${firstSession}"]`)
      await page.waitForFunction((id) => (document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? '') === id, firstSession, { timeout: 15000 }).catch(() => {})
      const firstDrawn = await waitForCapsule(page, '1')
      const inFirst = await readCapsule(page)
      checks.push(check('刷新后颜色按保存的数量恢复，切换会话后换成该会话自己的数量',
        keptCount && afterReload.value === '3' && firstDrawn && inFirst.value === '1', JSON.stringify({ afterReload: afterReload.value, first: inFirst.value })))

      // Back to the session with four routes for the theme and width readings.
      await page.click(`[data-row-key="session:${secondSession}"]`)
      await page.waitForFunction((id) => (document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? '') === id, secondSession, { timeout: 15000 }).catch(() => {})
      await waitForCapsule(page, '3')

      // The skin palette, the host palette, both light and dark, and a custom
      // accent: the top rung is the model ink under the skin's palettes and
      // the host's accent when following the host, and the subagent half is
      // the agent ink in the first case and the host's own entry ink after.
      await openSkinSettings(page)
      await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: /^(外观|Appearance)$/ }).first().click()
      // The readings are of resting controls: a pointer left on the capsule
      // would put its hover ink over the entry's own.
      await page.mouse.move(4, 4)
      const paletteReadings = []
      const paletteIds = ['evergarden', 'host']
      for (const id of paletteIds) {
        await page.locator(`.dsh-deepcraft-palette-card[data-palette="${id}"]`).click()
        await page.waitForFunction((wanted) => document.body.getAttribute('data-dsh-deepcraft-palette') === wanted, id, { timeout: 15000 }).catch(() => {})
        const light = await readCapsuleEdge(page, '[data-dsh-deepcraft-model-capsule]')
        await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const dark = await readCapsuleEdge(page, '[data-dsh-deepcraft-model-capsule]')
        await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
        paletteReadings.push({ palette: id, light, dark })
      }
      checks.push(check('内置配色把最高档画成模型色，跟随宿主仍画宿主强调色，浅色与深色一致',
        paletteReadings.every(({ palette, light, dark }) => light.value === '3' && dark.value === '3' &&
          light.palette === palette && dark.palette === palette &&
          light.edge === light.expected && dark.edge === dark.expected),
        JSON.stringify(paletteReadings.map(({ palette, light, dark }) => ({ palette, light: [light.edge, light.expected], dark: [dark.edge, dark.expected] })))))
      checks.push(check('子代理入口在内置配色下读代理色，跟随宿主时读宿主入口墨色，浅色与深色一致',
        paletteReadings.every(({ light, dark }) => light.state === 'chosen' && dark.state === 'chosen' &&
          light.ink === light.expectedInk && dark.ink === dark.expectedInk),
        JSON.stringify(paletteReadings.map(({ palette, light, dark }) => ({ palette, state: light.state, light: [light.ink, light.expectedInk], dark: [dark.ink, dark.expectedInk] })))))

      await page.locator('.dsh-deepcraft-palette-card[data-palette="evergarden"]').click()
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-palette') === 'evergarden', undefined, { timeout: 15000 }).catch(() => {})
      await setAccentColor(page, '#1a7f5a')
      await page.waitForFunction(() => document.body.hasAttribute('data-dsh-deepcraft-accent'), undefined, { timeout: 15000 }).catch(() => {})
      const accentReading = await readCapsuleEdge(page, '[data-dsh-deepcraft-model-capsule]')
      checks.push(check('自定义强调色不改写最高档外框与子代理入口的颜色',
        accentReading.accent && accentReading.value === '3' &&
          accentReading.edge === accentReading.expected && accentReading.ink === accentReading.expectedInk &&
          accentReading.edge !== accentReading.customAccent && accentReading.ink !== accentReading.customAccent,
        JSON.stringify({ accent: accentReading.accent, custom: accentReading.customAccent, edge: accentReading.edge, expected: accentReading.expected, ink: accentReading.ink, expectedInk: accentReading.expectedInk })))
      await page.keyboard.press('Escape')
      await page.locator('[role="dialog"]').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {})

      // Two narrow widths: the capsule stays inside the window and keeps its seam.
      const narrowReadings = []
      for (const width of [390, 330]) {
        await page.setViewportSize({ width, height: 760 })
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        await waitForCapsule(page, '3')
        narrowReadings.push({ width, ...await readCapsule(page) })
      }
      checks.push(check('390 与 330 像素宽时胶囊仍在窗口内且两半相接',
        narrowReadings.every((reading) => reading.value === '3' && reading.subagent !== null && reading.model !== null &&
          reading.subagent.left >= 0 && reading.model.right <= reading.width + 1 &&
          Math.abs(reading.subagent.right - reading.model.left) <= 1),
        JSON.stringify(narrowReadings.map(({ width, subagent, model }) => ({ width, subagent: subagent?.left, right: model?.right })))))

      return checks
    },
  }
}

module.exports = { subagentModelScenario, SUBAGENT_PATCH: PATCH }
