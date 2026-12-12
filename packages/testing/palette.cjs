#!/usr/bin/env node
/**
 * palette.cjs — the skin palette, the reader's own identity and the old
 * configuration, on the real host (D66, D80, D88).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *   palette              the palette's computed colours in light and dark,
 *                        the reader's own name, images, accent and pet kept
 *                        across a palette switch, the accent override and its
 *                        reset, the host palette keeping the host's own button
 *                        text and fill, and the skin's own functional tokens
 *                        following their host aliases under the host palette,
 *                        never moved by the accent override (D88).
 *   paletteLegacyClaude  an older profile's brand `claude` migrates to the one
 *                        skin palette and its per-theme pet to the one chat
 *                        choice.
 *   paletteLegacyDeepseek an older profile's brand `off` migrates to the same
 *                        palette and its per-theme pet likewise.
 *
 * Every setting is written by pressing the real control (or, for the colour
 * well, by the input event the control listens to); no body attribute stands
 * in for a preference. The legacy scenarios boot from a profilePatch the host
 * itself reads, so the migration is exercised where it happens.
 */
'use strict'
const { openSkinSettings, setAccentColor } = require('./settings-route.cjs')
const { contrast, compositeOver, FUNCTIONAL_HOSTS, readTokens, readHostTokens } = require('./contrast.cjs')
const { readPaints } = require('./paint.cjs')
const { EVERGARDEN } = require('./palette-pins.cjs')
const { waitForSkin, dismissOverlays } = require('./dsh-web.cjs')
const { packageZip, upload, waitForGuest } = require('./petdex.cjs')

const SKIN = {
  appearance: /^(外观|Appearance)$/,
  palette: '.dsh-deepcraft-palette-card',
  brandName: '.dsh-deepcraft-settings-input',
  accent: '.dsh-deepcraft-settings-color',
  accentReset: '.dsh-deepcraft-brand-accent .dsh-deepcraft-settings-button',
}

/** The functional tokens' names, from the one table that also names their hosts (contrast.cjs, D88). */
const FUNCTIONAL_NAMES = Object.keys(FUNCTIONAL_HOSTS)

/** The three settings lines judged over the paint they actually sit on (paint.cjs). */
const PAINT_SELECTORS = {
  disabledDesc: '.dsh-deepcraft-settings-row-sub[data-disabled] .dsh-deepcraft-settings-row-desc',
  enabledDesc: '.dsh-deepcraft-settings-row:not(.dsh-deepcraft-settings-row-sub) .dsh-deepcraft-settings-row-desc',
  sliderValue: '.dsh-deepcraft-settings-row-sub[data-disabled] .dsh-deepcraft-amount-value',
}

/** One palette's computed colours and the identity the page paints. */
const readPage = (page) => page.evaluate(() => {
  const style = getComputedStyle(document.body)
  // The body's own fill stands down under a wallpaper (wallpaper.css), so the
  // canvas colour is read on a probe element where the token resolves.
  const canvasProbe = document.createElement('div')
  canvasProbe.style.backgroundColor = 'var(--dsh-deepcraft-canvas)'
  document.body.appendChild(canvasProbe)
  const canvas = getComputedStyle(canvasProbe).backgroundColor
  canvasProbe.remove()
  const art = (selector, pseudo) => {
    const node = document.querySelector(selector)
    if (node === null) return null
    const computed = getComputedStyle(node, pseudo)
    return { image: computed.backgroundImage, mask: computed.maskImage, content: computed.content }
  }
  // The settings lines the walk judges are read through paint.cjs, which
  // composites each text and its ground outward through every ancestor fill
  // and opacity over the canvas the palette paints.
  return {
    palette: document.body.getAttribute('data-dsh-deepcraft-palette'),
    canvas,
    ink: style.color,
    diving: style.getPropertyValue('--dsw-alias-label-deep-diving').trim(),
    accent: style.getPropertyValue('--dsw-alias-brand-primary').trim(),
    accentInk: style.getPropertyValue('--dsw-alias-brand-text').trim(),
    hover: style.getPropertyValue('--dsw-alias-button-primary-hover').trim(),
    buttonFill: style.getPropertyValue('--dsw-alias-button-primary-fill').trim(),
    prose: style.getPropertyValue('--dsh-deepcraft-link').trim(),
    tertiary: style.getPropertyValue('--dsw-alias-label-tertiary').trim(),
    settingsSurface: style.getPropertyValue('--dsw-alias-settings-card-fill').trim(),
    bubble: style.getPropertyValue('--dsw-specific-bubble').trim(),
    selector: style.getPropertyValue('--dsw-specific-selector').trim(),
    mark: art('[data-dsh-deepcraft-part~="brand-mark"]', '::before'),
    word: art('[data-dsh-deepcraft-part~="brand-identity"] > [data-dsh-deepcraft-part~="brand-name"]', '::before'),
  }
})

/** The palette's own functional tokens beside the reading (contrast.cjs, D88). */
const readPageAndTokens = async (page) => {
  const reading = await readPage(page)
  Object.assign(reading, await readPaints(page, PAINT_SELECTORS))
  reading.tokens = await page.evaluate(readTokens, FUNCTIONAL_NAMES)
  return reading
}

/** The dark reading of one palette, with the host's marker set for a moment. */
async function readBoth(page) {
  const light = await readPageAndTokens(page)
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  const dark = await readPageAndTokens(page)
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
  return { light, dark }
}

/** Wait until no preference write is in flight: only then does a mirrored attribute mean a settled value. */
async function waitForSaved(page) {
  await page.waitForFunction(() => !document.body.hasAttribute('data-dsh-deepcraft-saving'), null, { timeout: 15000 })
}

/** Open the Appearance tab, press one palette's card and wait for the write to settle. */
async function pickPalette(page, id) {
  await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
  await page.waitForTimeout(200)
  await page.locator(`.dsh-deepcraft-palette-card[data-palette="${id}"]`).click()
  await page.waitForFunction((wanted) => document.body.getAttribute('data-dsh-deepcraft-palette') === wanted, id, { timeout: 15000 })
  await waitForSaved(page)
  await page.waitForTimeout(150)
}

/** What the reader receives of one line, in the page's own compositing: the text over its ground. */
const readContrast = (page, key) => {
  const line = page?.[key]
  return line === null || line === undefined ? null : contrast(line.text, line.ground)
}

function paletteScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    viewport: { width: 1440, height: 900 },
    deadlineMs: 360000,
    async beforeSend({ page, url }) {
      read.palettes = {}
      await openSkinSettings(page)
      await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
      read.mascotChoices = await page.locator('.dsh-deepcraft-settings-row').filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: /^(聊天框宠物|Chat pet)$/ }) }).first()
        .getByRole('button').allTextContents()
      // The reader's own name.
      const name = page.locator(SKIN.brandName).first()
      await name.fill('Acme')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(300)
      // The reload must not race the name's write: the settings row's saving
      // marker has to clear first, or the adopted page can lose the settled
      // preference (and the host generation behind it) mid-walk.
      await waitForSaved(page)
      // The reader's own images, through the host half's routes, then a reload
      // so the page adopts them.
      read.mark = await page.evaluate(async () => {
        const sheet = document.createElement('canvas')
        sheet.width = 16
        sheet.height = 16
        const paint = sheet.getContext('2d')
        paint.fillStyle = '#1a7f5a'
        paint.fillRect(4, 4, 8, 8)
        const raster = await new Promise((settle) => sheet.toBlob(settle, 'image/png'))
        const lettering = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50"><circle cx="25" cy="25" r="20"/></svg>'
        const put = async (path, type, body) => (await fetch(path, { method: 'PUT', headers: { 'content-type': type }, body })).status
        return {
          mark: await put('/dsh-deepcraft/brand/mark', 'image/png', raster),
          word: await put('/dsh-deepcraft/brand/wordmark', 'image/svg+xml', new Blob([lettering], { type: 'image/svg+xml' })),
        }
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await waitForSkin(page)
      await openSkinSettings(page)
      await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
      for (const id of ['evergarden']) {
        await pickPalette(page, id)
        read.palettes[id] = await readBoth(page)
      }
      // The host palette's own button text and fill, before any custom accent
      // stands: the later host reading must answer these byte for byte.
      await pickPalette(page, 'host')
      read.hostBaseline = await readPage(page)
      // The reader's accent over the skin palette.
      await pickPalette(page, 'evergarden')
      await setAccentColor(page, '#1a7f5a')
      await page.waitForFunction(() => document.body.hasAttribute('data-dsh-deepcraft-accent'), null, { timeout: 15000 })
      await waitForSaved(page)
      read.tinted = { evergarden: await readPageAndTokens(page) }
      // The host palette takes none of the override; back on a skin palette the
      // stored colour returns, and the reset hands the palette's own back.
      await pickPalette(page, 'host')
      read.tinted.host = await readPageAndTokens(page)
      read.tinted.hostHosts = await readHostTokens(page)
      read.hostAccentDisabled = await page.locator(SKIN.accent).isDisabled()
      await pickPalette(page, 'evergarden')
      read.tinted.back = await readPageAndTokens(page)
      await page.locator(SKIN.accentReset).click()
      await waitForSaved(page)
      read.reset = await readPage(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)

      // The home page, then a conversation: the identity stands on both — read
      // only once every write the walk queued has settled into the store.
      await waitForSaved(page)
      await page.goto(new URL('/', url).href)
      await waitForSkin(page)
      await page.waitForTimeout(600)
      read.home = await readBoth(page)
      // The shared scratch home ends without the images this walk uploaded, so
      // the custom-brand scenario still starts from its own clean state.
      await page.evaluate(async () => {
        for (const path of ['/dsh-deepcraft/brand/mark', '/dsh-deepcraft/brand/wordmark']) {
          await fetch(path, { method: 'DELETE' })
        }
      })
    },
    async afterTurn({ page }) {
      read.conversation = await readBoth(page)
      read.brandAttr = await page.evaluate(() => document.body.hasAttribute('data-dsh-deepcraft-brand'))
    },
    async assert({ session }) {
      const palettes = read.palettes
      const expected = {
        evergarden: { canvas: EVERGARDEN.canvas, accent: EVERGARDEN.accent, hover: EVERGARDEN.hover, prose: EVERGARDEN.prose },
      }
      const checks = []
      for (const [id, want] of Object.entries(expected)) {
        const pair = palettes[id] || {}
        const light = pair.light || {}
        const dark = pair.dark || {}
        checks.push(check(`${id}：明暗两态的画布、强调色、按钮悬停与正文链接都取自本套配色`,
          light.palette === id &&
            light.canvas === want.canvas.light && dark.canvas === want.canvas.dark &&
            light.accent === want.accent.light && dark.accent === want.accent.dark &&
            light.hover === want.hover.light && dark.hover === want.hover.dark &&
            light.prose === want.prose.light && dark.prose === want.prose.dark,
          JSON.stringify({
            light: { canvas: light.canvas, accent: light.accent, hover: light.hover, prose: light.prose },
            dark: { canvas: dark.canvas, accent: dark.accent, hover: dark.hover, prose: dark.prose },
          })))
        checks.push(check(`${id}：深度求索状态行跟着本套配色的功能色，不留在宿主的蓝色`,
          light.diving === light.prose && dark.diving === dark.prose,
          JSON.stringify({ light: [light.diving, light.prose], dark: [dark.diving, dark.prose] })))
        const isPaint = (value) => /^(#|rgba?\(|color-mix\()/.test(value || '')
        checks.push(check(`${id}：选中、悬停与气泡的底色都跟着这套配色`,
          isPaint(light.bubble) && isPaint(light.selector) && isPaint(light.hover),
          JSON.stringify({ bubble: light.bubble, selector: light.selector, hover: light.hover })))
        checks.push(check(`${id}：主体文字、按钮文字与正文链接在画布上的对比度不低于 4.5:1`,
          contrast(light.ink, light.canvas) >= 4.5 && contrast(dark.ink, dark.canvas) >= 4.5 &&
            contrast(light.accentInk, light.accent) >= 4.5 && contrast(dark.accentInk, dark.accent) >= 4.5 &&
            contrast(light.prose, light.canvas) >= 4.5,
          JSON.stringify({
            lightInk: contrast(light.ink, light.canvas).toFixed(2),
            darkInk: contrast(dark.ink, dark.canvas).toFixed(2),
            lightButton: contrast(light.accentInk, light.accent).toFixed(2),
            darkButton: contrast(dark.accentInk, dark.accent).toFixed(2),
            link: contrast(light.prose, light.canvas).toFixed(2),
          })))
        // The description's ground is the surface the page actually paints
        // under it, walked off the element's ancestors from the outside in:
        // the settings sheet's cards are translucent over the canvas, and the
        // words themselves carry an alpha of their own, so a contrast decided
        // against the card's token alone passes text the reader cannot make
        // out on the lit ground beneath it.
        const lightDesc = readContrast(palettes.evergarden?.light, 'enabledDesc')
        const darkDesc = readContrast(palettes.evergarden?.dark, 'enabledDesc')
        checks.push(check(`${id}：设置说明文字在其真实地面上的对比度不低于 4.5:1`,
          lightDesc !== null && darkDesc !== null && lightDesc >= 4.5 && darkDesc >= 4.5,
          JSON.stringify({ lightDesc: lightDesc?.toFixed(2), darkDesc: darkDesc?.toFixed(2) })))
        // The row's own opacity, not only the colour token: a control that
        // dims as a whole multiplies the description's colour away.
        const lightDisabled = readContrast(palettes.evergarden?.light, 'disabledDesc')
        const darkDisabled = readContrast(palettes.evergarden?.dark, 'disabledDesc')
        checks.push(check(`${id}：禁用子行的说明文字按控件祖先的不透明度合成后仍不低于 4.5:1`,
          lightDisabled !== null && darkDisabled !== null && lightDisabled >= 4.5 && darkDisabled >= 4.5,
          JSON.stringify({
            lightDisabled: lightDisabled?.toFixed(2),
            darkDisabled: darkDisabled?.toFixed(2),
          })))
        // A disabled control's dimming belongs to what refuses input; the
        // slider's readout is information the row still owes the reader, so
        // it answers at full strength over the same real ground.
        const lightSliderValue = readContrast(palettes.evergarden?.light, 'sliderValue')
        const darkSliderValue = readContrast(palettes.evergarden?.dark, 'sliderValue')
        checks.push(check(`${id}：禁用滑块的数值读数不被控件的变暗拖下去，对比度不低于 4.5:1`,
          lightSliderValue !== null && darkSliderValue !== null && lightSliderValue >= 4.5 && darkSliderValue >= 4.5,
          JSON.stringify({
            lightSliderValue: lightSliderValue?.toFixed(2),
            darkSliderValue: darkSliderValue?.toFixed(2),
          })))
        // The semantic tokens the skin owns (D88): every one resolves on both
        // halves of the palette, the foregrounds read over the canvas at the
        // contract's 4.5:1, and the two washes are real paints of their own —
        // never the bare canvas, never transparent.
        const washes = FUNCTIONAL_NAMES.filter((name) => name.endsWith('-bg'))
        const foregrounds = Object.keys(light.tokens ?? {}).filter((name) => !name.endsWith('-bg'))
        const resolved = (tokens) => tokens !== undefined && Object.keys(tokens).length === FUNCTIONAL_NAMES.length && Object.values(tokens).every((value) => value !== '')
        // Each foreground is judged over the bed it actually sits on (D88):
        // the quote ink over the quote wash, the tool ink over the tool wash,
        // and the rest over the canvas.
        // The washes are translucent, so their ground is the wash composited
        // over the canvas — the paint the reader actually receives — never the
        // raw alpha token.
        const groundOf = (side, name) => {
          const wash = name === 'quote' ? side.tokens?.['quote-bg'] : name === 'tool' ? side.tokens?.['tool-bg'] : undefined
          return wash === undefined || wash === '' ? side.canvas : compositeOver(wash, side.canvas)
        }
        const lowContrast = Object.entries({ light, dark }).flatMap(([scheme, side]) =>
          foregrounds.filter((name) => contrast(side.tokens?.[name] ?? 'rgb(0,0,0)', groundOf(side, name)) < 4.5)
            .map((name) => `${scheme}.${name}=${contrast(side.tokens?.[name] ?? 'rgb(0,0,0)', groundOf(side, name)).toFixed(2)}`))
        checks.push(check(`${id}：功能状态与对话层次的十三个令牌在明暗两态都解析为实色，前景在其真实底色上不低于 4.5:1`,
          resolved(light.tokens) && resolved(dark.tokens) && lowContrast.length === 0,
          JSON.stringify({ missing: Object.entries(light.tokens ?? {}).filter(([, value]) => value === '').map(([name]) => name), lowContrast })))
        checks.push(check(`${id}：引文与工具两块淡底叠到画布上后确实改变画布`,
          washes.every((name) => {
            for (const side of [light, dark]) {
              const value = side.tokens?.[name] ?? ''
              if (value === '' || compositeOver(value, side.canvas) === side.canvas) return false
            }
            return true
          }),
          JSON.stringify({
            light: washes.map((name) => compositeOver(light.tokens?.[name] ?? '', light.canvas)),
            dark: washes.map((name) => compositeOver(dark.tokens?.[name] ?? '', dark.canvas)),
          })))
      }
      // The accent override rebuilds the accent alone (D88): the functional
      // tokens answer byte for byte what the unoverridden palette answered,
      // and under the host palette each one follows its host variable instead.
      const untintedTokens = palettes.evergarden?.light?.tokens ?? {}
      const tintedTokens = read.tinted?.evergarden?.tokens ?? {}
      const drifted = Object.keys(untintedTokens).filter((name) => tintedTokens[name] !== untintedTokens[name])
      checks.push(check('自定义强调色不沾染任何一个功能令牌',
        Object.keys(untintedTokens).length === FUNCTIONAL_NAMES.length && drifted.length === 0,
        JSON.stringify({ drifted, untinted: untintedTokens, tinted: tintedTokens })))
      const hostTokens = read.tinted?.hostHosts ?? {}
      const hostDrifted = Object.entries(FUNCTIONAL_HOSTS).filter(([name, host]) => {
        const entry = hostTokens[name]
        if (entry === undefined) return true
        return entry.value !== entry.host || (host !== 'none' && entry.host === '')
      })
      checks.push(check('跟随宿主时，每个功能令牌逐一等于对应宿主变量的值，无宿主的令牌读 none',
        Object.keys(hostTokens).length === FUNCTIONAL_NAMES.length && hostDrifted.length === 0,
        JSON.stringify({ drifted: hostDrifted.map(([name]) => name), hostTokens })))
      const hostPaint = (value) => typeof value === 'string' && value !== '' && value !== 'none'
      checks.push(check('切到跟随宿主时宿主按钮的文字与填充保持宿主自己的值，不被自定义强调色覆盖',
        hostPaint(read.tinted?.host?.accentInk) && hostPaint(read.tinted?.host?.buttonFill) &&
          read.tinted?.host?.accentInk === read.hostBaseline?.accentInk &&
          read.tinted?.host?.buttonFill === read.hostBaseline?.buttonFill,
        JSON.stringify({
          host: { text: read.tinted?.host?.accentInk, fill: read.tinted?.host?.buttonFill },
          baseline: { text: read.hostBaseline?.accentInk, fill: read.hostBaseline?.buttonFill },
        })))
      const tinted = read.tinted || {}
      const kept = (page) => page !== undefined && page.accent === '#1a7f5a'
      checks.push(check('自定义强调色覆盖本套配色的强调',
        kept(tinted.evergarden), JSON.stringify(tinted)))
      checks.push(check('切到跟随宿主时不覆盖宿主颜色，强调色控件禁用',
        tinted.host?.palette === 'host' && read.hostAccentDisabled === true, JSON.stringify({ host: tinted.host, disabled: read.hostAccentDisabled })))
      checks.push(check('切回内置配色后自定义强调色立即恢复，清除后回到本套配色的强调色',
        kept(tinted.back) && read.reset?.accent === EVERGARDEN.accent.light, JSON.stringify({ back: tinted.back, reset: read.reset })))
      const identity = (page) => page !== undefined && /brand\/mark/.test(page.mark?.image || '') &&
        /brand\/wordmark/.test(page.word?.image || '')
      checks.push(check('名称、标志与字标画同一份读者上传的图',
        identity(palettes.evergarden?.light),
        JSON.stringify({ mark: palettes.evergarden?.light?.mark })))
      checks.push(check('聊天框宠物只保留 Petdex 宠物与关闭', read.mascotChoices.length === 2 &&
        read.mascotChoices.every((label) => /^(Petdex 宠物|Petdex pet|关闭|Off)$/.test(label.trim())), JSON.stringify(read.mascotChoices)))
      checks.push(check('首页与对话画的是同一套默认配色，页面不带旧品牌属性',
        read.home?.light?.accent === EVERGARDEN.accent.light && read.conversation?.light?.accent === EVERGARDEN.accent.light && read.brandAttr === false,
        JSON.stringify({ home: read.home?.light?.accent, conversation: read.conversation?.light?.accent, brandAttr: read.brandAttr })))
      checks.push(check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

/** One older profile: the brand and palette it stored, and the pet it picked. */
const LEGACY = {
  claude: {
    brand: 'claude',
    chatPet: 'my-crab',
    profile: ['- id: ui-skin-deepcraft', '  config:', '    brand: claude', `    palette: claude`, `    chatPetClaude: my-crab`],
    palette: 'evergarden',
    id: 'my-crab',
  },
  deepseek: {
    brand: 'off',
    chatPet: 'my-whale',
    profile: ['- id: ui-skin-deepcraft', '  config:', '    brand: \'off\'', `    palette: claude`, `    chatPetDeepseek: my-whale`],
    palette: 'evergarden',
    id: 'my-whale',
  },
}

function legacyScenario(name, { check }) {
  const spec = LEGACY[name]
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    profilePatch: spec.profile,
    deadlineMs: 360000,
    async beforeSend({ page, url }) {
      await openSkinSettings(page)
      // A complete package through the host half's own import route, so the
      // migrated choice names something that really exists.
      read.imported = await upload(page, packageZip(spec.id, name === 'claude' ? 5 : 6))
      await page.reload({ waitUntil: 'domcontentloaded' })
      await waitForSkin(page)
      await openSkinSettings(page)
      await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
      read.paletteAttr = await page.evaluate(() => document.body.getAttribute('data-dsh-deepcraft-palette'))
      read.pet = await page.locator('.dsh-deepcraft-settings-row .dsh-deepcraft-settings-pet-select').first().inputValue()
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
      await page.goto(new URL('/', url).href)
      await waitForSkin(page)
      read.guest = await waitForGuest(page, spec.id)
    },
    async assert({ session }) {
      // The stored pet is imported after the page's first boot, so the first
      // fetch of a package the library does not hold yet is expected noise.
      const expected = new RegExp(`the chat pet "${spec.id}" could not be loaded|status of 404`)
      const problems = session.problems.filter((line) => !expected.test(line))
      return [
        check(`旧配置的品牌 ${JSON.stringify(spec.brand)} 迁移到 ${spec.palette} 配色`,
          read.paletteAttr === spec.palette, `palette=${read.paletteAttr}`),
        check('旧的按主题宠物迁移为唯一一项聊天宠物，且选择留在设置里',
          read.imported?.status === 200 && read.pet === spec.id, JSON.stringify({ imported: read.imported?.status, pet: read.pet })),
        check('首页画的是迁移后的那只宠物',
          read.guest?.id === spec.id && read.guest?.ready === true, JSON.stringify(read.guest)),
        check('控制台除导入前的这一次取用外没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { paletteScenario, legacyScenario }
