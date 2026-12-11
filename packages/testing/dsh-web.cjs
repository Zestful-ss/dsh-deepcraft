#!/usr/bin/env node
/**
 * dsh-web.cjs — a scratch DSH web instance with this checkout's plugin installed,
 * and a browser page on it (D66).
 *
 * The end-to-end lane needs a real host: the smoke's stand-in page reproduces
 * the structure its author knows, while the timing and ordering the skin leans
 * on only exist in the assembled client. This tool owns that host:
 *
 *   start()   a scratch `$DSH_HOME` under .debug/, the plugin linked into its
 *             web profile once, `dsh --profile web --port 0 --no-open` booted,
 *             and the URL it prints — which carries the launch token — handed
 *             back. The token must be exchanged by a browser: a bare fetch of
 *             the URL without a cookie is answered 401. The host ends with
 *             the process that called start(), however that process ends
 *             (packages/testing/lifeline.cjs).
 *   openPage() a headless Chrome from packages/testing/browser.cjs on that URL.
 *
 * Run it directly to keep an instance up for manual work: it prints the URL and
 * stays until interrupted.
 *
 * Usage: node packages/testing/dsh-web.cjs [--home <dir>] [--profile <name>] [--port <n>]
 */
'use strict'
const { spawn, spawnSync } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { newContextOn, openBrowser } = require('./browser.cjs')
const { argOf } = require('./cli-args.cjs')

const ROOT = path.resolve(__dirname, '..', '..')
/** The scratch host's home: build output, so it lives with the other debug artifacts. */
const DEFAULT_HOME = path.join(ROOT, '.debug', 'e2e', 'home')
/** Preloaded into the host so it ends with the process that started it. */
const LIFELINE = path.join(__dirname, 'lifeline.cjs')
/** A console line the GPU process writes into the page on a runner without one. */
const DRIVER_MESSAGE = /^\[\.WebGL-[^\]]*\]GL Driver Message/

/**
 * What a first-run overlay never is. A phone-width page puts the shell's own
 * navigation in a dialog — the drawer carries `data-shortcut-modal="sidebar"` —
 * and pressing its buttons opens a session instead of closing a form, so the
 * drawer reads as an overlay that never goes away.
 */
const NOT_FIRST_RUN = ':not([data-shortcut-modal])'
const FIRST_RUN_OVERLAYS = `[role="dialog"]${NOT_FIRST_RUN}, [role="presentation"]${NOT_FIRST_RUN}`

/**
 * Give the home a workspace of the lane's own when it has none.
 *
 * A fresh `$DSH_HOME` carries an empty workspace registry, and the shell then
 * asks the reader to pick a directory instead of starting a turn — a step the
 * lane cannot answer. The registered directory lives inside the home, so nothing
 * on the machine running the lane is touched, and a home that already has a
 * registry (a lane run before, a reader's own) keeps it.
 *
 * @param home - the scratch `$DSH_HOME`.
 */
function ensureWorkspace(home) {
  const storages = path.join(home, 'storages')
  const file = path.join(storages, 'workspace.json')
  if (fs.existsSync(file)) return
  const directory = path.join(home, 'workspace')
  fs.mkdirSync(directory, { recursive: true })
  fs.mkdirSync(storages, { recursive: true })
  const id = randomUUID()
  const now = new Date().toISOString()
  fs.writeFileSync(file, `${JSON.stringify({
    unit: { name: 'workspace', version: 2 },
    global: {
      initialized: true,
      workspaceIds: [id],
      archivedSessionIds: [],
      pinnedSessionIds: [],
      defaultWorkspaceId: id,
    },
    tables: {
      workspaces: {
        [id]: { path: directory, title: 'lane-workspace', sessionIds: [], createdAt: now, updatedAt: now },
      },
    },
  }, null, 2)}\n`)
}

/** Run one command line to completion, inheriting its output; throws on a non-zero exit. */
function run(command, options = {}) {
  const result = spawnSync(command, { stdio: 'inherit', shell: true, ...options })
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status}`)
}

/**
 * Give the signed-in user control of a scratch home, with the entry inherited
 * by everything written under it.
 *
 * The host provisions its sandbox inside `$DSH_HOME`: it grants the workspace
 * to the sandbox with SetNamedSecurityInfoW, which needs the user to hold
 * WRITE_OWNER on that directory. A directory carries only the inherited
 * `Modify` entry, and Windows does not derive WRITE_OWNER from it, so the
 * host's own grant fails there (Win32 5, `grantWrite(<home>\workspace)`) and a
 * program the model runs never starts. The lane owns the home, so the lane
 * makes it one the host can provision — inherited, so a workspace the host or a
 * scenario creates under it later is covered too.
 */
function provisionHome(home) {
  if (process.platform !== 'win32') return
  const { USERDOMAIN, USERNAME } = process.env
  if (!USERNAME) throw new Error(`cannot tell which account owns ${home}: USERNAME is unset`)
  const account = USERDOMAIN ? `${USERDOMAIN}\\${USERNAME}` : USERNAME
  const granted = spawnSync('icacls', [home, '/grant:r', `${account}:(OI)(CI)F`], { stdio: 'pipe', encoding: 'utf8' })
  if (granted.status !== 0) {
    throw new Error(`icacls could not give ${account} control of ${home} (exit ${granted.status}): ${granted.stderr.trim()}`)
  }
}

/**
 * Boot one scratch host.
 *
 * @param options.home - the scratch `$DSH_HOME` (created when absent).
 * @param options.profile - the profile to boot.
 * @param options.port - the port; 0 lets the OS pick one.
 * @param options.patch - loader patch entries (YAML text) written into a `--patch`
 *     overlay before boot: how a lane points the host's model adapter at the
 *     scripted service (packages/testing/mock-llm.cjs, D66).
 * @param options.profilePatch - YAML for the scratch profile's writable settings
 *     layer, when a scenario starts with a saved preference.
 * @param options.args - extra arguments for the web app's own command line
 *     (`--trusted-host <name>`, which a page under a non-loopback name needs).
 * @param options.plugins - other plugins' package specs (`name@version`) added
 *     to the profile beside this checkout, from the registry: what a lane
 *     checks against another plugin's real browser half installs it here, in
 *     a home of its own.
 * @param options.env - extra environment for the host process.
 * @param options.resetState - clear the home's sessions and their sidebar cache
 *     first, so a lane that asserts on what the page shows starts from an empty
 *     conversation list, and put the profile's settings layer back to the copy
 *     kept beside it, so the preferences a run's own settings page turned on do
 *     not carry into the next one. The profile stays — it holds the plugin link
 *     and the onboarding steps already answered — and so does the workspace
 *     registry, without which the shell asks for a workspace instead of starting
 *     a turn.
 * @param options.timeoutMs - how long to wait for the printed URL.
 * @param options.prepareHome - runs after the workspace registry is seeded and
 *     before the host process starts, so a scenario can add a second workspace
 *     or other boot-time state to its own home.
 * @returns `{ url, home, stop() }`; `stop` ends the host and everything it spawned.
 */
async function start(options = {}) {
  // Resolved: the home goes into the host's own state (the workspace registry)
  // as a path it has to be able to read, and `--home` may be relative.
  const home = path.resolve(options.home ?? DEFAULT_HOME)
  const profile = options.profile ?? 'web'
  const layer = path.join(home, 'profiles', profile, 'cordis.patch.yml')
  const pristine = path.join(home, 'profiles', profile, 'cordis.patch.pristine.yml')
  const port = options.port ?? 0
  const timeoutMs = options.timeoutMs ?? 120000
  fs.mkdirSync(home, { recursive: true })
  provisionHome(home)
  // The Anthropic faces are the reader's own download and never ship in the
  // package (D75): the lane plants this checkout's copies in the scratch home's
  // drop point, so a capture shows the intended typography instead of falling
  // back per face and logging a 404 for each.
  const dropPoint = path.join(home, 'dsh-deepcraft', 'fonts')
  const faces = path.join(ROOT, 'packages', 'assets', 'src', 'fonts', 'anthropic')
  if (fs.existsSync(faces)) {
    fs.mkdirSync(dropPoint, { recursive: true })
    for (const name of fs.readdirSync(faces)) fs.copyFileSync(path.join(faces, name), path.join(dropPoint, name))
  }
  if (options.resetState === true) {
    for (const entry of ['sessions', path.join('storages', 'session_projcache')]) {
      fs.rmSync(path.join(home, entry), { recursive: true, force: true })
    }
    // The skin's settings page is part of the end-to-end walk, and the choices
    // it leaves behind are persisted in the profile's patch layer: the layer
    // goes back to the copy kept beside it, or that copy is taken now, so a run
    // starts from the same preferences whatever the run before it turned on.
    if (fs.existsSync(layer)) {
      if (fs.existsSync(pristine)) fs.copyFileSync(pristine, layer)
      else fs.copyFileSync(layer, pristine)
    }
  }
  ensureWorkspace(home)
  if (options.prepareHome !== undefined) await options.prepareHome(home)
  // Idempotent: the profile is initialized and the checkout linked into it on
  // the first run, and pnpm reports "already up to date" afterwards.
  run(`dsh plugin --profile ${profile} add "${ROOT}"`, { env: { ...process.env, DSH_HOME: home } })
  for (const spec of options.plugins ?? []) run(`dsh plugin --profile ${profile} add ${spec}`, { env: { ...process.env, DSH_HOME: home } })
  if (options.profilePatch !== undefined) {
    // Preserve the unseeded layer even when this is the profile's first boot.
    if (options.resetState === true && !fs.existsSync(pristine)) fs.copyFileSync(layer, pristine)
    fs.writeFileSync(layer, `${options.profilePatch}\n`)
  }
  // Service routing goes into a separate overlay (`--patch`): the profile's
  // `cordis.patch.yml` is the writable user layer where the shell persists
  // settings such as the answered onboarding steps.
  const overlay = path.join(home, `${profile}.lane.patch.yml`)
  fs.writeFileSync(overlay, `# Written by packages/testing/dsh-web.cjs for this run.\n${options.patch ?? '[]'}\n`)

  const env = { ...process.env, DSH_HOME: home, ...options.env }
  // The host's stdin is its lifeline (packages/testing/lifeline.cjs): this
  // process never writes to it, and its end closes with this process. The path
  // goes in with forward slashes: NODE_OPTIONS reads a backslash inside quotes
  // as an escape.
  env.DSH_WEB_LIFELINE = '1'
  env.NODE_OPTIONS = [env.NODE_OPTIONS, `--require "${LIFELINE.replaceAll('\\', '/')}"`].filter(Boolean).join(' ')
  const command = [`dsh --profile ${profile} --patch "${overlay}" --port ${port} --no-open`, ...options.args ?? []].join(' ')
  const child = spawn(command, {
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
    shell: true,
  })
  const stop = () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
  const url = await new Promise((resolve, reject) => {
    let output = ''
    const timer = setTimeout(() => {
      stop()
      reject(new Error(`dsh web printed no URL within ${timeoutMs} ms; output so far:\n${output}`))
    }, timeoutMs)
    const watch = (chunk) => {
      output += chunk.toString()
      const match = output.match(/dsh web: (http\S+)/)
      if (match === null) return
      clearTimeout(timer)
      resolve(match[1])
    }
    child.stdout.on('data', watch)
    child.stderr.on('data', watch)
    child.on('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`dsh web exited with ${code} before printing a URL:\n${output}`))
    })
  })
  // A host that dies while the page is being driven is a failure, not a state to
  // read past.
  const ended = new Promise((resolve, reject) => {
    child.on('exit', (code) => reject(new Error(`the scratch host exited with ${code}`)))
  })
  ended.catch(() => {})
  return { url, home, stop, exited: ended }
}

/**
 * Open a headless browser page on a scratch host.
 *
 * @param url - the URL `start()` printed, token included.
 * @param options.headless - run without a window (default true).
 * @param options.args - extra Chrome switches.
 * @param options.width/height - the viewport.
 * @param options.initScript - a function the page runs before any of its own
 *     scripts, for a reading that has to be in place before the first frame.
 * @param options.browser - a browser to open the page on, from
 *     packages/testing/browser.cjs; a lane that drives several pages at once
 *     starts one browser and passes it, and `close()` then closes this page's
 *     own context alone.
 * @returns `{ page, context, browser, close() }`.
 */
async function openPage(url, options = {}) {
  const opened = options.browser === undefined
    ? await openBrowser({
      headless: options.headless,
      args: options.args,
      width: options.width,
      height: options.height,
      reducedMotion: options.reducedMotion,
      initScript: options.initScript,
    })
    : await sharedOn(options.browser, options)
  const problems = []
  opened.page.on('console', (message) => {
    const problem = consoleProblem(message)
    if (problem !== null) problems.push(problem)
  })
  opened.page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  await opened.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  return { page: opened.page, context: opened.context, browser: opened.browser, problems, close: opened.close }
}

/**
 * What one console message means for a check that reads the page's problems:
 * an error or a warning the page itself wrote. The GPU process speaks through
 * the page's console on a runner without one, and a driver message is the
 * machine's, not the page's.
 *
 * @param message - a Playwright console message.
 * @returns the problem's line, or null when the message is not the page's.
 */
function consoleProblem(message) {
  if (DRIVER_MESSAGE.test(message.text())) return null
  if (message.type() !== 'error' && message.type() !== 'warning') return null
  // A failed resource load names nothing in its text; the location is the
  // failing URL, which is the difference between the host refusing a route
  // and the skin's own asset going missing.
  const where = message.location()?.url
  const suffix = typeof where === 'string' && where !== '' && !message.text().includes(where) ? ` <${where.slice(0, 200)}>` : ''
  return `${message.type()}: ${message.text()}${suffix}`
}

/** One page in a context of its own on a browser the caller owns. */
async function sharedOn(browser, options) {
  const context = await newContextOn(browser, options)
  const page = await context.newPage()
  return { page, context, browser, close: () => context.close() }
}

/** Wait until the skin has taken the page (its build id is on `<body>`). */
async function waitForSkin(page, timeoutMs = 30000) {
  await page.waitForFunction(() => document.body.hasAttribute('data-dsh-deepcraft'), undefined, { timeout: timeoutMs })
}

const CLOSE_WORDS = ['关闭', 'Close', 'Cancel', '取消']

/** Read and act in the same browser turn so a disappearing overlay cannot leave a locator waiting. */
function overlayStep(page, selector, tried, canAct, deadline) {
  return page.evaluate(({ selector, tried, canAct, deadline, closeWords }) => {
    const shown = (node) => node.checkVisibility() && node.getBoundingClientRect().width > 0
    const layers = Array.from(document.querySelectorAll(selector)).filter(shown)
    if (layers.length === 0) return { open: false }
    if (!canAct || Date.now() >= deadline) return { open: true }

    const dialog = layers.findLast(node => node.getAttribute('role') === 'dialog')
    if (dialog !== undefined) {
      const text = dialog.innerText
      const buttons = Array.from(dialog.querySelectorAll('button:enabled')).filter(shown)
      const close = buttons.find(button => closeWords.includes(button.textContent.trim())
        || closeWords.includes(button.getAttribute('aria-label') ?? ''))
      const at = Object.hasOwn(tried, text) ? tried[text] : 0
      const button = close ?? buttons[at]
      if (button !== undefined && Date.now() < deadline) {
        button.click()
        return { open: true, acted: true, text, next: close === undefined ? at + 1 : at }
      }
    }
    const layer = layers.findLast(node => node.getAttribute('role') === 'presentation')
    if (layer === undefined) return { open: true }
    const button = Array.from(layer.querySelectorAll('button:enabled')).find(shown)
    if (Date.now() >= deadline) return { open: true }
    if (button !== undefined) button.click()
    else (document.activeElement ?? layer).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    return { open: true, acted: true }
  }, { selector, tried, canAct, deadline, closeWords: CLOSE_WORDS })
}

/**
 * Two quiet windows cover an overlay that mounts as the preceding one closes.
 * Presses in either window spend the same allowance and end at one deadline.
 * The scenario drives an ordinary settings dialog through `beforeRetry` and
 * scopes the same walk to that dialog.
 */
async function dismissOverlays(page, { limit = 6, quietMs = 1000, settleMs = 8000,
  selector = FIRST_RUN_OVERLAYS, beforeRetry } = {}) {
  const deadline = Date.now() + settleMs
  const tried = new Map()
  let actions = limit * 3
  let timer
  async function pass() {
    let quietSince
    while (Date.now() < deadline) {
      const step = await overlayStep(page, selector, Object.fromEntries(tried), actions > 0, deadline)
      const now = Date.now()
      if (now >= deadline) return false
      if (step.acted) {
        actions -= 1
        if (step.text !== undefined) tried.set(step.text, step.next)
      }
      if (step.open) quietSince = undefined
      else {
        quietSince ??= now
        if (now - quietSince >= quietMs) return true
      }
      const pause = Math.min(step.acted ? 500 : 150, deadline - now)
      if (pause > 0) await new Promise(resolve => setTimeout(resolve, pause))
    }
    return false
  }
  async function dismiss() {
    // Success is the two quiet windows themselves: the deadline lapsing always
    // answers false, however empty the page read on the last poll — an overlay
    // mounted in the final gap would otherwise walk into the composer with the
    // dismissal's blessing.
    if (!(await pass()) || Date.now() >= deadline) return false
    if (beforeRetry !== undefined) await beforeRetry()
    return pass()
  }
  const expired = new Promise(resolve => { timer = setTimeout(() => resolve(false), settleMs) })
  try {
    return await Promise.race([expired, dismiss()])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The text of the first-run overlay still on the page, for a failure message.
 *
 * @returns one line of its text, or an empty string when nothing is open.
 */
async function firstRunOverlayText(page) {
  const open = page.locator(FIRST_RUN_OVERLAYS).filter({ visible: true })
  if (await open.count() === 0) return ''
  const text = await open.last().innerText().catch(() => '')
  return text.replace(/\s+/g, ' ').trim().slice(0, 200)
}

module.exports = { start, openPage, waitForSkin, dismissOverlays, firstRunOverlayText, consoleProblem, DEFAULT_HOME }

if (require.main === module) {
  const home = argOf('home')
  start({ home, profile: argOf('profile'), port: argOf('port') === undefined ? 0 : Number(argOf('port')) }).then((instance) => {
    console.log(`dsh web: ${instance.url}\nDSH_HOME: ${instance.home}\nCtrl+C to stop.`)
    process.on('SIGINT', () => {
      instance.stop()
      process.exit(0)
    })
  }).catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
