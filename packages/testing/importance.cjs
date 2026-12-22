/**
 * importance.cjs — the lane's `importance` scenario: the walk over the page states (D9, D66).
 *
 * The audit itself is in importance-audit.cjs; this file is the walk that gives
 * it states to read — the empty page and a conversation, a draft in the
 * composer, the answer streaming, each of the skin's popovers and a host menu
 * open, the dark flip, the skin palettes, the host's palette, every preference
 * the skin marks the page with, the settings page with each of its tabs and
 * controls, and the pointer on every element a `:hover` rule waits for. One the
 * states show to change nothing fails the run, and so does a selector no state
 * matches an element with: the ones the walk cannot reach are recorded in
 * importance-unreachable.json, each with its reason, and that record only shrinks.
 *
 * Run it as `node packages/testing/e2e.cjs --scenario importance`. With
 * `DSH_IMPORTANCE_REFERENCE=<stylesheet>` every state is also compared, element
 * by element, with that earlier stylesheet: the proof that a cleanup changed
 * nothing.
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createImportanceAudit, planImportance, dropImportance, ROOT } = require('./importance-audit.cjs')
const { loadModule } = require('../../scripts/shared/ts-module.cjs')
const { openSettingsTab, openSkinSettings } = require('./settings-route.cjs')
const { setSunlight } = require('./paper-sunlight.cjs')
const { readAppearance, compareAppearance, writeAppearance, HOST_DEPENDENT_STATES } = require('./appearance.cjs')
const { SUBAGENT_PATCH } = require('./subagent-model.cjs')
const { PNG_BASE64, uploadPng } = require('./media-fixture.cjs')
const { SKIN, waitSaved, waitShown, waitSource } = require('./wallpaper.cjs')

/** The wallpaper file route (packages/contracts/src/routes.ts). */
const WALLPAPER_FILE_ROUTE = '/dsh-deepcraft/wallpaper/file'

/**
 * The selectors this walk cannot reach, each under the reason it is out of
 * reach, recorded once from a run and reviewed by hand (D9). The list is a
 * debt: a selector the sheet writes that is neither matched in a state nor
 * recorded here fails the scenario, and a recorded one that starts matching
 * fails it too, so the list only shrinks.
 */
const UNREACHABLE_FILE = JSON.parse(fs.readFileSync(path.join(__dirname, 'importance-unreachable.json'), 'utf8'))
const UNREACHABLE = new Map(UNREACHABLE_FILE.groups.flatMap((group) => group.selectors.map((selector) => [selector, group.reason])))
/**
 * A recorded group the walk cannot decide either way: its rules paint inside an
 * animation frame, or dress a row the host's own platform decides to render —
 * the walk reads the page at fixed moments on the machine it runs on, so such a
 * selector is caught in one run and missed in the next. The record holds either
 * way; every other entry still only shrinks.
 */
const EITHER = new Set(UNREACHABLE_FILE.groups.filter((group) => group.either === true).flatMap((group) => group.selectors))
/**
 * Every `!important` the walk proved necessary, with what it beats where it was
 * decided (D9): keyed by the rule's own text and the property, so a build check
 * can compute the same key from the source stylesheet without sharing an index.
 * The run fails when a declaration it needs is not recorded, or a recorded one
 * is no longer needed; `DSH_IMPORTANCE_LEDGER=write` writes the record from the
 * run so the difference is read in the diff.
 */
const LEDGER_FILE = path.join(__dirname, 'importance-ledger.json')
const LEDGER = JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8'))
const evidenceKey = (item) => `${item.ruleKey}|${item.prop}`
/* ---------- the lane's scenario ---------- */

/** The skin's own triggers, each opening the surface its rules paint: its cards open from the composer and the sidebar. */
const SURFACES = []

/**
 * The marks the skin puts on `<body>` for its preferences and for what the
 * reader has supplied, each as `core/prefs.ts` writes it. A state sets one and
 * audits the page as that preference would leave it: no pass follows a write
 * the observation bus does not hear (D9), so the mark stands, and a rule whose
 * surface the page does not render stays unmatched whatever the mark says.
 */
const MARKS = [
  ['motion reduced', 'data-dsh-deepcraft-motion', 'reduced'],
  ['motion full', 'data-dsh-deepcraft-motion', 'full'],
  ['custom brand mark', 'data-dsh-deepcraft-custom-mark', ''],
  ['custom brand word', 'data-dsh-deepcraft-custom-word', 'text'],
  ['custom brand word image', 'data-dsh-deepcraft-custom-word', 'image'],
  ['custom brand tint', 'data-dsh-deepcraft-custom-tint', ''],
  ['custom brand accent', 'data-dsh-deepcraft-accent', '#d97757'],
  ['material radius', 'data-dsh-deepcraft-material-radius', 'reference'],
  ['material shadow', 'data-dsh-deepcraft-material-shadow', 'reference'],
  ['material glass', 'data-dsh-deepcraft-material-glass', '1'],
  ['surface opacity', 'data-dsh-deepcraft-background-opacity', '55'],
  ['the wallpaper plugin', 'data-we-wallpaper', ''],
  ['own wallpaper', 'data-dsh-deepcraft-wallpaper', 'custom'],
  ['own wallpaper lite', 'data-dsh-deepcraft-wallpaper-lite', '1'],
  ['paper texture off', 'data-dsh-deepcraft-paper', 'off'],
  ['paper texture cotton', 'data-dsh-deepcraft-paper', 'cotton'],
  ['paper texture fine', 'data-dsh-deepcraft-paper', 'fine'],
  ['paper strength weakest', 'data-dsh-deepcraft-paper-strength', '1'],
  ['paper strength low', 'data-dsh-deepcraft-paper-strength', '2'],
  ['paper strength high', 'data-dsh-deepcraft-paper-strength', '4'],
  ['paper strength strongest', 'data-dsh-deepcraft-paper-strength', '5'],
  ['paper scope screen', 'data-dsh-deepcraft-paper-scope', 'screen'],
]

/**
 * Where on the page an element can take the pointer: the centre of the first
 * visible match that is the topmost thing at its own centre.
 */
function pointAtInPage(selectors) {
  for (const selector of selectors) {
    let elements = []
    try { elements = [...document.querySelectorAll(selector)] } catch { continue }
    for (const element of elements) {
      const box = element.getBoundingClientRect()
      if (box.width < 2 || box.height < 2 || box.bottom < 0 || box.top > innerHeight) continue
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      const top = document.elementFromPoint(x, y)
      if (top !== null && (top === element || element.contains(top))) return { x, y }
    }
  }
  return null
}

/**
 * The lane's `importance` scenario (packages/testing/e2e.cjs): the skin's
 * `!important` declarations audited across the page states the scratch host
 * reaches — the empty page and a conversation, a draft in the composer, the
 * answer streaming, each of the skin's popovers and a host menu open, the dark
 * flip, the skin palettes, the host's palette, the pointer on every element
 * a `:hover` rule waits for, and the settings page with each of its tabs. One
 * the states show to change nothing fails it; so does a selector no state
 * matches an element with. The full verdict is written to
 * importance-verdicts.json.
 *
 * @param lane - the lane's `check`, `sendPrompt`, `waitForTurn` and its table of host marks.
 */
function importanceScenario(lane) {
  /** Type a draft into the composer without sending it, audit, and clear it again. */
  const withDraft = async (page, audit, name) => {
    await page.click('[data-composer-input]')
    await page.keyboard.type('a draft that stays in the composer')
    await page.waitForTimeout(300)
    await audit.state(name)
    await page.keyboard.press('Control+A')
    await page.keyboard.press('Backspace')
    await page.waitForTimeout(300)
  }
  /** Open what each visible trigger opens, audit, and close it with Escape. */
  const withOpen = async (page, audit, name, selector, limit = 1) => {
    const triggers = page.locator(selector).filter({ visible: true })
    const count = Math.min(await triggers.count(), limit)
    for (let at = 0; at < count; at++) {
      await triggers.nth(at).click()
      await page.waitForTimeout(500)
      await audit.state(count === 1 ? name : `${name} ${at + 1}`)
      await page.keyboard.press('Escape')
      await page.mouse.move(1, 1)
      await page.waitForTimeout(400)
    }
  }
  /** The host's own menus and dialogs: every visible trigger the page offers. */
  const HOST_TRIGGERS = '[aria-haspopup="menu"]:not(:is([class^="dsh-deepcraft"], [class*=" dsh-deepcraft"])), button[aria-haspopup="dialog"]:not(:is([class^="dsh-deepcraft"], [class*=" dsh-deepcraft"]))'
  /**
   * What pressing a settings button mirrors onto `<body>` (core/prefs.ts).
   * Waiting for the mirrored attribute prevents a slower host `savePrefs`
   * round-trip from racing the audit while keeping 500ms for unmirrored ones.
   */
  const mirroredControlTarget = (el) => {
    const title = el.closest('.dsh-deepcraft-settings-row')?.querySelector('.dsh-deepcraft-settings-row-title')?.textContent?.trim() ?? ''
    if (el.getAttribute('role') === 'switch') {
      const expected = el.getAttribute('aria-checked') === 'true' ? '' : '1'
      const switches = [
        [/^(玻璃侧栏|Glass sidebar)$/, 'data-dsh-deepcraft-material-glass'],
        [/^(低功耗|Low power)$/, 'data-dsh-deepcraft-wallpaper-lite'],
        [/^(晴天树影|Sunlit leaf shadows)$/, 'data-dsh-deepcraft-sunlight'],
      ]
      const hit = switches.find(([re]) => re.test(title))
      return hit === undefined ? null : { attr: hit[1], expected }
    }
    if (el.getAttribute('aria-pressed') === 'true') return null
    const label = el.textContent?.trim() ?? ''
    const systemMotion = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full')
    const segments = [
      [/^(配色|Colours)$/, 'data-dsh-deepcraft-palette', [[/Evergarden$/, 'evergarden'], [/(跟随宿主|Follow the host)$/, 'host']]],
      [/^(动画效果|Animation)$/, 'data-dsh-deepcraft-motion', [[/^(随系统|Follow the system)$/, systemMotion], [/^(减弱|Reduced)$/, 'reduced'], [/^(总是|Always)$/, 'full']]],
      [/^(聊天框宠物|Chat pet)$/, 'data-dsh-deepcraft-mascot', [[/^(Petdex 宠物|Petdex pet)$/, 'petdex'], [/^(关闭|Off)$/, 'off']]],
      [/^(圆角|Corners)$/, 'data-dsh-deepcraft-material-radius', [[/^(参考档位|Reference scale)$/, 'reference'], [/^(跟随宿主|Follow the host)$/, 'host']]],
      [/^(阴影|Shadows)$/, 'data-dsh-deepcraft-material-shadow', [[/^(参考阴影|Reference shadows)$/, 'reference'], [/^(平铺|Flat)$/, 'flat'], [/^(跟随宿主|Follow the host)$/, 'host']]],
      [/^(壁纸|Wallpaper)$/, 'data-dsh-deepcraft-wallpaper', [[/^(关闭|Off)$/, 'off'], [/^(自定义|Custom)$/, 'custom'], [/^(内置|Built-in)$/, 'builtin'], [/^(动态|Dynamic)$/, 'dynamic']]],
      [/^(纸张质感|Paper texture)$/, 'data-dsh-deepcraft-paper', [[/^(关闭|Off)$/, 'off'], [/^(宣纸|Rice paper)$/, 'rice'], [/^(棉纸|Cotton paper)$/, 'cotton'], [/^(细颗粒|Fine grain)$/, 'fine']]],
      [/^(纸纹范围|Paper texture scope)$/, 'data-dsh-deepcraft-paper-scope', [[/^(仅桌面|Desktop only)$/, 'desktop'], [/^(整块屏幕|Entire screen)$/, 'screen']]],
    ]
    for (const [rowRe, attr, choices] of segments) {
      if (!rowRe.test(title)) continue
      for (const [labelRe, value] of choices) {
        if (labelRe.test(label)) return { attr, expected: typeof value === 'function' ? value() : value }
      }
      return null
    }
    if (/^(内置壁纸|Built-in wallpaper)$/.test(title)) {
      return { attr: 'data-dsh-deepcraft-wallpaper', expected: 'builtin' }
    }
    return null
  }

  /**
   * Every control the open settings tab offers, one state each: a preference
   * that renders the skin's own markup (the mascot, the workspace pin block, a
   * search style's own box) only puts its elements on the page once the
   * preference is on, and this is where the walk turns them on. The image
   * buttons are left alone — they open a file picker rather than turn a
   * preference on — and so are the fields that take typing.
   */
  const withControls = async (page, audit, tab) => {
    const controls = page.locator('.dsh-deepcraft-settings-rows button:not([disabled]):not(.dsh-deepcraft-settings-button)')
      // The local collection replaces the upload buttons and adds a variable number of tiles. Walk it by name below.
      .filter({ hasNotText: SKIN.gallery })
    const many = await controls.count()
    for (let index = 0; index < many; index++) {
      const control = controls.nth(index)
      if (!await control.isVisible()) continue
      const target = await control.evaluate(mirroredControlTarget)
      const current = target === null ? null : await page.evaluate((key) => document.body.getAttribute(key), target.attr)
      await control.click({ force: true })
      // The press's write has to land before the state is audited: the mirrored
      // attribute can answer early while the save is still queued (held and
      // hovered controls defer it), so the saving mark — up from the call until
      // the write settles — is the signal, not the mirror.
      await waitSaved(page)
      if (target !== null && current !== target.expected) {
        await page.waitForFunction(([key, want]) => document.body.getAttribute(key) === want, [target.attr, target.expected], { timeout: 5000 })
        await page.waitForTimeout(100)
      } else {
        await page.waitForTimeout(500)
      }
      await audit.state(`settings control ${tab}.${index + 1}`)
    }
  }

  /** The row under one title, read by the label the interface language gives it. */
  const rowTitled = (page, title) => page.locator('.dsh-deepcraft-settings-row')
    .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: title }) }).first()

  /**
   * The settings page, which most of the sheet dresses and no pointer on the
   * conversation opens: the walk enters it by the host's own shortcut, audits it
   * and then every tab of it with each of the tab's controls pressed. It runs
   * last, since the dialog covers the page and the controls leave the reader's
   * choices behind.
   */
  const withSettings = async (page, audit) => {
    await openSkinSettings(page)
    await page.waitForTimeout(600)
    await audit.state('settings')
    const tabs = ['general', 'appearance', 'conversation', 'background', 'brand', 'companion']
    for (let at = 0; at < tabs.length; at++) {
      await openSettingsTab(page, tabs[at])
      await page.waitForTimeout(500)
      // The wallpaper rows answer the source and media kind (D92): pressing
      // the built-in choice first gives the walk the widest shape on background.
      if (tabs[at] === 'background') {
        // The appearance controls may have left the host palette standing;
        // the leaf shadows mount only over a skin palette.
        await openSettingsTab(page, 'appearance')
        await page.locator('.dsh-deepcraft-palette-card[data-palette="evergarden"]').click()
        await waitSaved(page)
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-palette') === 'evergarden', undefined, { timeout: 5000 })
        await openSettingsTab(page, 'background')
        const source = page.locator('.dsh-deepcraft-settings-wallpaper button').filter({ hasText: /^(内置|Built-in)$/ }).first()
        if (await source.count() > 0 && !await source.isDisabled()) {
          await source.click()
          // The source's children answer its adoption, and the sunlight switch
          // below queues the next write: the save lands before the mirror is
          // read, since a held mirror can show the choice the store has not
          // taken yet.
          await waitSaved(page)
          await page.waitForFunction((key) => document.body.getAttribute(key) === 'builtin', 'data-dsh-deepcraft-wallpaper', { timeout: 5000 })
          await page.waitForTimeout(400)
        }
        // The shadows are a mounted layer, not a mark: the switch opens it and
        // the layer has to be on the page before the state reads it.
        await setSunlight(page, true)
        await page.waitForFunction(() => document.querySelector('[data-dsh-deepcraft-sunlight-layer]') !== null, null, { timeout: 15000 })
        await page.waitForTimeout(400)
        await audit.state('sunlight shadows')
        await setSunlight(page, false)
        await page.waitForFunction(() => document.querySelector('[data-dsh-deepcraft-sunlight-layer]') === null, null, { timeout: 15000 })
        await page.waitForTimeout(400)
      }
      await audit.state(`settings tab ${at + 1}`)
      await withControls(page, audit, at + 1)
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
  /**
   * Set or remove a body attribute, then let the page answer it: the skin's
   * theme flip holds transitions off for the frames around a palette change, and
   * a state audited inside that window would read the hold, not the page.
   */
  const attribute = async (page, name, value) => {
    await page.evaluate(([key, to]) => {
      if (to === null) document.body.removeAttribute(key)
      else document.body.setAttribute(key, to)
    }, [name, value])
    await page.waitForTimeout(400)
  }

  return {
    script: 'inspect',
    prompt: 'look at the workspace',
    // Signed in against the scripted platform, so the account card and the
    // footer carry a reader and a picture (packages/testing/mock-platform.cjs).
    account: true,
    // A slow stream, so the second answer is still arriving while it is audited.
    delayMs: 400,
    // The official subagent allow-list, so the host draws the model slot the
    // skin's capsule stands beside and the capsule's own card can be audited.
    patch: SUBAGENT_PATCH,
    // A hundred-odd states, each trialing its declarations one pass at a time,
    // is minutes of page work before the shared lane slows it further; the
    // walk names the deadline it needs rather than squeezing the states.
    deadlineMs: 10 * 60 * 1000,
    async beforeSend(context) {
      const { page } = context
      const reference = process.env.DSH_IMPORTANCE_REFERENCE
      const audit = await createImportanceAudit(page, reference === undefined ? undefined : fs.readFileSync(reference, 'utf8'))
      // Every state the walk audits is also read for the appearance layer
      // (appearance.cjs, D66): once the audit has landed the state's animations
      // and put the skin's own sheet back, so the reading is the page the
      // reader gets.
      context.appearance = {}
      const auditState = audit.state
      audit.state = async (name, only) => {
        const audited = await auditState(name, only)
        // The states read inside the host's own menus are audited but not
        // snapshotted: which controls the walk's query finds and what each menu
        // holds belong to the host version it runs against, so the readings of
        // one host describe another (appearance.cjs, HOST_DEPENDENT_STATES).
        if (!HOST_DEPENDENT_STATES.test(name)) context.appearance[name] = await readAppearance(page)
        return audited
      }
      context.audit = audit
      // Whether the host's own autofocus has reached the composer by the first
      // reading depends on how fast the page came up, and the composer stack
      // dresses its rows by that focus: the walk puts it there itself.
      await page.focus('[data-composer-input]')
      await context.audit.state('hero')
      await withDraft(page, context.audit, 'hero draft')
      await withOpen(page, context.audit, 'hero host surface', HOST_TRIGGERS, 6)
    },
    async afterTurn(context) {
      const { page, audit } = context
      await audit.state('conversation')
      await withDraft(page, audit, 'conversation draft')
      for (const [name, selector] of SURFACES) await withOpen(page, audit, name, selector)
      await withOpen(page, audit, 'host surface', HOST_TRIGGERS, 8)
      // A second turn: audited while its answer streams in (once the skin's pass
      // has marked the stop button), then with two turns in the rail.
      const second = lane.sendPrompt(page, 'look again')
      await page.waitForSelector(lane.host.streaming, { state: 'attached', timeout: 20000 })
      await page.waitForTimeout(150)
      await audit.state('streaming')
      await second
      await lane.waitForTurn(page)
      const rail = await page.evaluate(pointAtInPage, ['.dsh-deepcraft-turn-rail'])
      if (rail !== null) {
        await page.mouse.move(rail.x, rail.y)
        await page.waitForTimeout(400)
        await audit.state('turn navigator')
        await page.mouse.move(1, 1)
        await page.waitForTimeout(400)
      }
      for (const target of audit.hoverTargets()) {
        const point = await page.evaluate(pointAtInPage, target.selectors)
        if (point === null) continue
        await page.mouse.move(point.x, point.y)
        await page.waitForTimeout(200)
        await audit.state(`hover ${target.id}`, target.only)
        await page.mouse.move(1, 1)
        await page.waitForTimeout(200)
      }
      // An image waiting in the composer: the attachment rail and its card.
      const picker = page.locator('input[type="file"]').first()
      if (await picker.count() > 0) {
        await picker.setInputFiles(path.join(ROOT, 'packages', 'assets', 'src', 'brand', 'deepseek-mark.svg'))
        await page.waitForTimeout(800)
        await audit.state('attachment')
      }
      // The document attributes the stylesheet switches on, each as the page
      // itself carries it: the dark flip, the skin palettes, and the host's own
      // palette and the three font roles.
      await attribute(page, 'data-ds-dark-theme', '')
      await audit.state('dark')
      // Every palette owns a light and a dark gate in the token sheet; walk
      // both halves of each, not just the shipped default's. The list is the
      // contract's own: a palette the page may choose and the walk skips leaves
      // its gates matchable only by the accident of a control being pressed in
      // some other state, which is how four palettes once went unaudited.
      const { SKIN_PALETTES } = loadModule('packages/contracts/src/prefs.ts')
      for (const palette of SKIN_PALETTES) {
        if (palette === 'evergarden') continue
        await attribute(page, 'data-dsh-deepcraft-palette', palette)
        await audit.state(`${palette} dark`)
        await attribute(page, 'data-ds-dark-theme', null)
        await audit.state(`${palette} light`)
        await attribute(page, 'data-ds-dark-theme', '')
      }
      await attribute(page, 'data-dsh-deepcraft-palette', 'evergarden')
      await audit.state('evergarden dark')
      await attribute(page, 'data-ds-dark-theme', null)
      await audit.state('evergarden light')
      // The palette in the dark, and the reader's own accent in the dark: each
      // is a rule of its own in the palette and accent sheets.
      await attribute(page, 'data-ds-dark-theme', '')
      await attribute(page, 'data-dsh-deepcraft-accent', '#d97757')
      await audit.state('evergarden dark accent')
      await attribute(page, 'data-dsh-deepcraft-accent', null)
      await attribute(page, 'data-ds-dark-theme', null)
      const MATERIAL_ATTRS = [
        ['radius', 'data-dsh-deepcraft-material-radius'],
        ['shadow', 'data-dsh-deepcraft-material-shadow'],
        ['glass', 'data-dsh-deepcraft-material-glass'],
      ]
      // The material layer every aspect off: the page as the host draws it, so
      // the rules that stand in for the reference shape have a state to leave.
      for (const [, key] of MATERIAL_ATTRS) await attribute(page, key, null)
      await audit.state('host material')
      for (const [label, key] of MATERIAL_ATTRS) {
        await attribute(page, key, key === 'data-dsh-deepcraft-material-glass' ? '1' : 'reference')
        await audit.state(`material ${label}`)
      }
      await attribute(page, 'data-ds-dark-theme', '')
      await audit.state('material glass dark')
      await attribute(page, 'data-ds-dark-theme', null)
      await attribute(page, 'data-dsh-deepcraft-material-shadow', 'flat')
      await audit.state('material shadow flat')
      await attribute(page, 'data-dsh-deepcraft-material-shadow', 'reference')
      await attribute(page, 'data-dsh-deepcraft-palette', 'host')
      await attribute(page, 'data-dsh-deepcraft-font-ui', 'host')
      await attribute(page, 'data-dsh-deepcraft-font-prose', 'follow')
      await attribute(page, 'data-dsh-deepcraft-font-code', 'host')
      await audit.state('host palette')
      await attribute(page, 'data-dsh-deepcraft-palette', 'evergarden')
      await attribute(page, 'data-dsh-deepcraft-font-ui', 'anthropic')
      await attribute(page, 'data-dsh-deepcraft-font-prose', 'anthropic-serif')
      await attribute(page, 'data-dsh-deepcraft-font-code', 'anthropic-mono')
      await audit.state('theme fonts')
      // Every font role choice has a rule of its own: one state each, so a
      // removed option cannot leave a selector nobody ever matches.
      const FONT_CHOICES = [
        ['font ui', 'data-dsh-deepcraft-font-ui', ['inter', 'geist', 'fixel', 'atkinson', 'anthropic', 'custom']],
        ['font prose', 'data-dsh-deepcraft-font-prose', ['follow', 'noto-serif', 'source-serif', 'literata', 'anthropic-serif', 'custom']],
        ['font code', 'data-dsh-deepcraft-font-code', ['jetbrains', 'geist-mono', 'fira-code', 'commit-mono', 'anthropic-mono', 'custom']],
      ]
      for (const [label, key, values] of FONT_CHOICES) {
        for (const value of values) {
          await attribute(page, key, value)
          await audit.state(`${label} ${value}`)
          await attribute(page, key, null)
        }
      }
      // The preferences the skin marks the page with, one state each. The
      // opacity attribute never stands on the real page without the factor
      // custom property the mirror writes with it, so the mark carries both:
      // without it every calc() falls back to one and the state answers the
      // unscaled paint it was set up to leave behind.
      for (const [name, key, value] of MARKS) {
        await attribute(page, key, value)
        if (key === 'data-dsh-deepcraft-background-opacity') await page.evaluate((factor) => document.body.style.setProperty('--dsh-deepcraft-background-opacity', factor), '0.55')
        await audit.state(name)
        await attribute(page, key, null)
        if (key === 'data-dsh-deepcraft-background-opacity') await page.evaluate((property) => document.body.style.removeProperty(property), '--dsh-deepcraft-background-opacity')
      }
      // A lowered surface opacity in glass dark: the sidebar rules read all
      // three attributes together, so the combination is one audited state of
      // its own rather than one of the marks. Glass is applied here by hand:
      // the marks loop above cleared it after its own state, and the mirror
      // only writes it when the preferences are adopted again. The factor
      // custom property goes with the attribute the way the mirror writes
      // both: the calc() expressions read it, and the attribute alone would
      // leave every share at the fallback of one.
      await attribute(page, 'data-dsh-deepcraft-material-glass', '1')
      await attribute(page, 'data-dsh-deepcraft-background-opacity', '55')
      await page.evaluate((value) => document.body.style.setProperty('--dsh-deepcraft-background-opacity', value), '0.55')
      await attribute(page, 'data-ds-dark-theme', '')
      await audit.state('material opacity glass dark')
      await attribute(page, 'data-ds-dark-theme', null)
      await attribute(page, 'data-dsh-deepcraft-background-opacity', null)
      await page.evaluate((name) => document.body.style.removeProperty(name), '--dsh-deepcraft-background-opacity')
      // A custom family list draws the input row's own field, so the settings
      // page is audited once with it on show.
      await withSettings(page, audit)
      await openSkinSettings(page)
      await openSettingsTab(page, 'appearance')
      const uiRoleRow = rowTitled(page, /^(界面字体|Interface font)$/)
      await uiRoleRow.locator('select').selectOption('custom')
      await waitSaved(page)
      await page.waitForTimeout(500)
      await audit.state('settings custom font')
      // The next preference write must not queue behind this one.
      await uiRoleRow.locator('select').selectOption('anthropic')
      await waitSaved(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
      // The subagent model entry: the capsule beside the host's model slot, its
      // card open, a route taken and an effort rung pressed. The scenario's
      // patch gives this scratch session the official allowed list, so the host
      // renders the slot the capsule stands beside
      // (packages/testing/subagent-model.cjs).
      const capsule = page.locator('.dsh-deepcraft-subagent-model-btn')
      if (await capsule.count() > 0 && await capsule.first().isVisible()) {
        await capsule.first().click()
        await page.waitForTimeout(600)
        await audit.state('subagent card')
        const entries = page.locator('.dsh-deepcraft-subagent-model-popover[data-open="true"] .dsh-deepcraft-subagent-model-entry')
        if (await entries.count() > 0) {
          await entries.first().click()
          await page.waitForTimeout(600)
          const effort = page.locator('.dsh-deepcraft-subagent-model-popover[data-open="true"] .dsh-deepcraft-subagent-model-effort-option')
          if (await effort.count() > 0) {
            await effort.first().click()
            await page.waitForTimeout(500)
            await audit.state('subagent effort')
          }
          await page.keyboard.press('Escape')
          await page.waitForTimeout(400)
          await audit.state('subagent chosen')
        }
      }
      // The row's host menu, open: the row reports the state on its own button,
      // and the menu itself is the host's.
      const recentMenu = page.locator('.dsh-deepcraft-session-block-recent .dsh-deepcraft-session-menu').first()
      if (await recentMenu.count() > 0) {
        await recentMenu.click({ force: true })
        await page.waitForTimeout(500)
        await audit.state('recent row menu')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(400)
      }
      // The recent block's delete card: the row's trash opens it, the card is
      // audited with its two buttons, and Escape puts it away again.
      const recentRow = page.locator('.dsh-deepcraft-session-block-recent .dsh-deepcraft-session-row').first()
      if (await recentRow.count() > 0) {
        await recentRow.hover()
        await recentRow.locator('.dsh-deepcraft-session-delete').click({ force: true })
        await page.waitForTimeout(400)
        await audit.state('recent delete card')
        await page.keyboard.press('Escape')
        // The next state must read the page with the card gone, not mid-fade.
        await page.locator('.dsh-deepcraft-session-delete-card').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
        await page.waitForTimeout(300)
      }
      // The reader's own wallpaper: the file through the host half's route, the
      // source switched on by its own control, the page audited with the layer
      // standing, then the control switched off again and the file removed — the
      // scratch home stays as the next scenario expects it.
      await uploadPng(page, WALLPAPER_FILE_ROUTE)
      await openSkinSettings(page)
      await openSettingsTab(page, 'appearance')
      await rowTitled(page, /^(配色|Colours)$/).locator('.dsh-deepcraft-palette-card[data-palette="evergarden"]').click()
      // The card previews on the way in, and a held mirror answers the click
      // before the store has taken it: the write has to land before the mirror
      // is read or the next preference write is queued behind it, or a queued
      // adoption can paint the page in the palette the controls loop left behind.
      await waitSaved(page)
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-palette') === 'evergarden', undefined, { timeout: 5000 })
      await openSettingsTab(page, 'background')
      const wallpaperRow = rowTitled(page, SKIN.rowTitle)
      const album = path.join(context.home, 'dsh-deepcraft', 'wallpapers', 'Local')
      fs.mkdirSync(album, { recursive: true })
      fs.writeFileSync(path.join(album, 'Meadow.png'), PNG_BASE64, 'base64')
      await wallpaperRow.getByRole('button', { name: SKIN.gallery }).click()
      await waitSource(page, 'gallery')
      const picture = wallpaperRow.getByRole('button', { name: 'Meadow', exact: true })
      await picture.click()
      await waitSaved(page)
      await waitShown(page)
      await audit.state('local wallpaper gallery')
      await wallpaperRow.getByRole('button', { name: SKIN.custom }).click()
      await waitSource(page, 'custom')
      await page.keyboard.press('Escape')
      // The bake paints the canvas after the source write; the state below is
      // only meaningful with the picture mounted, so a missing mount is this
      // walk's failure rather than a state to record without it. The shown
      // marker is what the shell's fills answer, and it now lands after the
      // file's decode rather than with the mount — the state means the
      // wallpaper standing, so the walk waits for the marker that defines it.
      await page.waitForFunction(() => document.documentElement.getAttribute('data-dsh-deepcraft-wallpaper-mount') === 'image', undefined, { timeout: 15000 })
      await waitShown(page)
      // Every preference write the block queued has to land before the audit:
      // a source adoption settling mid-sweep unmounts the feature and takes
      // the layer down under the reading.
      await waitSaved(page)
      await page.waitForTimeout(400)
      await audit.state('own wallpaper layer')
      // The host's plugin manager page under the layer: its sticky head bar
      // carries the skin's holds-mark only there, so the rules that glass it
      // have their one state. The page keeps no route of its own and the
      // entry does not toggle back, so the conversation is returned to with
      // a reload, which lands on the session the workspace remembers.
      const pluginsEntry = page.getByRole('button', { name: /^(插件|Plugins)$/, exact: true }).first()
      if (await pluginsEntry.count() > 0) {
        await pluginsEntry.click()
        await page.waitForTimeout(1500)
        await audit.state('plugin manager wallpaper')
        await page.reload()
        await page.waitForSelector('[data-composer-input]', { timeout: 20000 })
        // A navigation wipes the audit's page helper; the skin mounts its sheet
        // anew with the same text, so rebinding is all the audit needs.
        await audit.rebind()
        await page.waitForTimeout(1200)
      }
      await openSkinSettings(page)
      await openSettingsTab(page, 'background')
      await rowTitled(page, /^(壁纸|Wallpaper)$/).getByRole('button', { name: /^(关闭|Off)$/ }).click()
      await openSettingsTab(page, 'companion')
      await rowTitled(page, /^(聊天框宠物|Chat pet)$/).getByRole('button', { name: /^(Petdex 宠物|Petdex pet)$/ }).click()
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-mascot') === 'petdex', undefined, { timeout: 5000 }).catch(() => {})
      await page.locator('.dsh-deepcraft-settings-row .dsh-deepcraft-settings-pet-select').first().selectOption('cindy')
      await waitSaved(page)
      await page.waitForTimeout(300)
      await page.keyboard.press('Escape')
      // Every preference the settings visit wrote has to settle before the
      // page is read again: an adoption landing late would paint the island
      // in whatever state the write carried.
      await waitSaved(page)
      await page.evaluate(async () => { await fetch('/dsh-deepcraft/wallpaper/file', { method: 'DELETE' }) })
      await page.waitForTimeout(400)
      // Switch to an island pet and audit its stack mount plus a held drag
      // lift, then open a fresh session via the host's workspace + control.
      const island = page.locator('.dsh-deepcraft-island[data-ready]')
      await island.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
      await audit.state('island idle')
      const hitBox = await page.locator('.dsh-deepcraft-island-hit').first().boundingBox()
      if (hitBox !== null) {
        const cx = hitBox.x + hitBox.width / 2
        const cy = hitBox.y + hitBox.height / 2
        await page.mouse.move(cx, cy)
        await page.mouse.down()
        await page.mouse.move(cx, cy - 12)
        await page.locator('.dsh-deepcraft-island[data-animation="drag"]').waitFor({ state: 'attached', timeout: 5000 }).catch(() => {})
        await audit.state('island drag')
        await page.mouse.up()
        await page.waitForTimeout(300)
      }
      const workspaceRow = page.locator('[data-row-key^="workspace:"]').first()
      if (await workspaceRow.count() > 0 && await workspaceRow.isVisible()) {
        await workspaceRow.hover()
        await workspaceRow.locator('button').nth(1).click()
        await page.waitForTimeout(1500)
        await audit.state('hero after preferences')
      }
    },
    async assert({ session, audit, out, appearance }) {
      const { states, declarations, drift, sheet, sweep, evidence } = audit.result()
      fs.writeFileSync(path.join(out, 'importance-verdicts.json'), `${JSON.stringify({ states, declarations, drift, sweep, evidence }, null, 2)}\n`)
      // The stylesheet the verdicts number their rules in, for whoever acts on them.
      fs.writeFileSync(path.join(out, 'importance-sheet.css'), sheet)
      const count = (verdict) => declarations.filter((item) => item.verdict === verdict).length
      const idle = declarations.filter((item) => item.verdict === 'removable')
      const hovered = states.filter((item) => item.name.startsWith('hover ')).length
      const named = states.filter((item) => !item.name.startsWith('hover '))
      const dead = new Set(sweep.dead)
      const unrecorded = sweep.dead.filter((selector) => !UNREACHABLE.has(selector))
      const reached = [...UNREACHABLE.keys()].filter((selector) => !dead.has(selector) && !EITHER.has(selector))
      if (process.env.DSH_IMPORTANCE_LEDGER === 'write') {
        const entries = {}
        for (const item of declarations) {
          const beaten = evidence.find((own) => own.ruleKey === item.ruleKey && own.prop === item.prop)
          entries[evidenceKey(item)] = beaten === undefined
            ? { selector: item.selector, prop: item.prop, verdict: item.verdict }
            : { selector: item.selector, prop: item.prop, verdict: item.verdict, state: beaten.state, opponents: beaten.opponents }
        }
        fs.writeFileSync(LEDGER_FILE, `${JSON.stringify({ note: LEDGER.note, entries }, null, 2)}\n`)
      }
      const ledgerNow = process.env.DSH_IMPORTANCE_LEDGER === 'write' ? JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8')) : LEDGER
      const recorded = new Set(Object.keys(ledgerNow.entries))
      const needed = declarations.filter((item) => item.verdict === 'needed')
      const missingEvidence = needed.filter((item) => !recorded.has(evidenceKey(item)))
      const unrecordedDeclarations = declarations.filter((item) => !recorded.has(evidenceKey(item)))
      const runKeys = new Set(declarations.map(evidenceKey))
      const unknownEvidence = [...recorded].filter((key) => !runKeys.has(key))
      const withOpponents = declarations.filter((item) => (ledgerNow.entries[evidenceKey(item)]?.opponents ?? []).length > 0)
      const briefKeys = (keys) => keys.slice(0, 3).map((key) => key.replace(/\s+/g, ' ').slice(0, 90)).join('；')
      const brief = (selectors) => selectors.slice(0, 3).map((selector) => selector.replace(/\s+/g, ' ').slice(0, 90)).join('；')
      const recordedGroups = UNREACHABLE_FILE.groups.map((group) => `${group.reason} ${group.selectors.length}`).join('，')
      const checks = [
        lane.check('每个页面形态都审过', named.length >= 12, `${named.map((item) => `${item.name}: ${item.removable}/${item.needed}${item.sentBack === 0 ? '' : `/退回 ${item.sentBack}`}`).join('；')}；悬停 ${hovered} 处`),
        // Every `!important` the walk found necessary is written down with what
        // it beats where it was decided (D9). The set of declarations is
        // enforced: a run that needs one the ledger has not recorded, or no
        // longer needs one it records, fails until the ledger is written again
        // and the difference read.
        lane.check('每处 !important 都在台账里，需要的那些记着对手', unrecordedDeclarations.length === 0 && unknownEvidence.length === 0 && missingEvidence.length === 0,
          `${declarations.length} 处声明，台账记着 ${recorded.size} 处，其中 ${withOpponents.length} 处认出了对手（${[...new Set(withOpponents.flatMap((item) => (ledgerNow.entries[evidenceKey(item)].opponents ?? []).map((entry) => entry.kind)))].join('、') || '无'}）；本次未记录的 ${unrecordedDeclarations.length} 处（${briefKeys(unrecordedDeclarations.map(evidenceKey))}），台账里多出的 ${unknownEvidence.length} 处（${briefKeys(unknownEvidence)}）`),
        lane.check('没有多余的 !important', idle.length === 0, `${declarations.length} 处：需要 ${count('needed')}，多余 ${idle.length}${idle.length === 0 ? '' : `（${idle.slice(0, 3).map((item) => `${item.selector.replace(/\s+/g, ' ').slice(0, 70)} { ${item.prop} }`).join('；')}…）`}；另有 ${count('unmatched')} 处从未匹配到元素（本次页面形态未覆盖），${count('declared twice')} 处重复声明，${count('third-party')} 处属于第三方应答，${count('transient state')} 处只在短暂标记下生效，${count('unreadable pseudo-element')} 处伪元素读不到计算值`),
        // The other half of "every line is necessary": a selector no state
        // matches an element with is a rule the page never reads. One the walk
        // cannot reach is recorded with its reason; anything else fails, and so
        // does a recorded selector the page has started matching — the record
        // is a debt, and it is only allowed to shrink.
        lane.observe('没有从不匹配元素的皮肤选择器', unrecorded.length === 0, `${sweep.total} 个选择器：${sweep.matched} 个在某个页面形态里匹配到元素，${sweep.dead.length} 个从未匹配（登记在册 ${sweep.dead.length - unrecorded.length}${recordedGroups === '' ? '' : `：${recordedGroups}`}${unrecorded.length === 0 ? '' : `；未登记 ${unrecorded.length}：${brief(unrecorded)}…`}）${sweep.unparsed.length === 0 ? '' : `；${sweep.unparsed.length} 个页面解析不了（${sweep.unparsed.slice(0, 2).join('；')}）`}；${Object.entries(sweep.excused).map(([keep, many]) => `${many} 个按契约不扫（${keep}）`).join('，') || '没有按契约豁免的'}`),
        lane.observe('登记在册的选择器都还匹配不上', reached.length === 0, `登记表里 ${reached.length} 个已经能匹配到元素或规则已删除，该划掉：${brief(reached)}${EITHER.size === 0 ? '' : `；另有 ${EITHER.size} 条记录，抓到与否都算数`}`),
        lane.check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')),
      ]
      // The appearance layer's snapshot is judged on the platform the cloud's
      // lane runs (D66); `DSH_APPEARANCE=write` records it from this walk.
      fs.writeFileSync(path.join(out, 'appearance-reading.json'), `${JSON.stringify(appearance, null, 2)}\n`)
      if (process.env.DSH_APPEARANCE === 'write') writeAppearance(appearance)
      const looks = compareAppearance(appearance)
      const parts = Object.values(appearance).reduce((sum, state) => sum + Object.keys(state).length, 0)
      checks.push(lane.observe('每个页面形态的外观与快照逐项一致', looks.length === 0,
        looks.length === 0 ? `${Object.keys(appearance).length} 个页面形态、${parts} 处部件读数` : `${looks.length} 处不同：${looks.slice(0, 4).join('；')}`))
      if (process.env.DSH_IMPORTANCE_REFERENCE !== undefined) {
        checks.push(lane.check('与参照样式表画出的页面一致', drift.length === 0, drift.length === 0 ? `${states.length} 个状态逐元素比对` : drift.map((item) => `${item.state}: ${item.count} 处，如 ${JSON.stringify(item.first[0])}`).join('；')))
      }
      return checks
    },
  }
}

module.exports = { createImportanceAudit, importanceScenario, planImportance, dropImportance }
