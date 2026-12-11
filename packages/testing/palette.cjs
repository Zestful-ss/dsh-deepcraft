#!/usr/bin/env node
/**
 * palette.cjs — the skin palette, the reader's own identity and the old
 * configuration, on the real host (D66, D80).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *   palette              the palette's computed colours in light and dark,
 *                        the reader's own name, images, accent and pet kept
 *                        across a palette switch, the accent override and its
 *                        reset, and the host palette taking none of them.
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
const { waitForSkin, dismissOverlays } = require('./dsh-web.cjs')
const { packageZip, upload, waitForGuest } = require('./petdex.cjs')

const SKIN = {
  appearance: /^(外观|Appearance)$/,
  palette: '.dsh-deepcraft-palette-card',
  brandName: '.dsh-deepcraft-settings-input',
  accent: '.dsh-deepcraft-settings-color',
  accentReset: '.dsh-deepcraft-brand-accent .dsh-deepcraft-settings-button',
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
  // A colour as the eye compositing it: alpha channels and the `color(srgb …)`
  // shape Chromium writes for a `color-mix` ground. What a token lookup cannot
  // answer is which surface actually stands under the text — the settings
  // sheet's cards are translucent answers of their own — so the ground is
  // walked off the live page, never assumed.
  const channels = (css) => {
    const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(String(css).trim())
    if (srgb !== null) return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255]
    const parts = String(css).match(/[\d.]+/g) ?? []
    return [Number(parts[0] ?? 0), Number(parts[1] ?? 0), Number(parts[2] ?? 0)]
  }
  const alphaOf = (css) => {
    if (/^color\(srgb\s/.test(String(css).trim())) {
      const slash = /\)\s*\/\s*([\d.]+)/.exec(String(css)) ?? /\s\/\s*([\d.]+)\)$/.exec(String(css))
      return slash === null ? 1 : Number(slash[1])
    }
    const parts = String(css).match(/[\d.]+/g) ?? []
    return parts.length > 3 ? Number(parts[3]) : 1
  }
  const composite = (text, under, cover) => {
    const over = channels(text)
    const base = channels(under)
    return `rgb(${over.map((value, at) => Math.round(value * cover + base[at] * (1 - cover))).join(', ')})`
  }
  const groundUnder = (node) => {
    let base = canvas
    for (let ancestor = node.parentElement; ancestor !== null && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
      const fill = getComputedStyle(ancestor).backgroundColor
      const cover = alphaOf(fill)
      if (cover > 0) base = composite(fill, base, cover)
    }
    return base
  }
  const reading = (node) => {
    if (node === null) return null
    let opacity = 1
    for (let ancestor = node; ancestor !== null; ancestor = ancestor.parentElement) opacity *= Number(getComputedStyle(ancestor).opacity)
    return { color: getComputedStyle(node).color, opacity, ground: groundUnder(node) }
  }
  // A disabled sub-row's description as the eye reads it: every ancestor's
  // opacity multiplies down onto the text, and a row that dims as a whole
  // takes the words with it.
  const desc = document.querySelector('.dsh-deepcraft-settings-row-sub[data-disabled] .dsh-deepcraft-settings-row-desc')
  const enabledDesc = document.querySelector('.dsh-deepcraft-settings-row:not(.dsh-deepcraft-settings-row-sub) .dsh-deepcraft-settings-row-desc')
  const sliderValue = document.querySelector('.dsh-deepcraft-settings-row-sub[data-disabled] .dsh-deepcraft-settings-wallpaper-value')
  return {
    palette: document.body.getAttribute('data-dsh-deepcraft-palette'),
    disabledDesc: reading(desc),
    enabledDesc: reading(enabledDesc),
    sliderValue: reading(sliderValue),
    canvas,
    ink: style.color,
    diving: style.getPropertyValue('--dsw-alias-label-deep-diving').trim(),
    accent: style.getPropertyValue('--dsw-alias-brand-primary').trim(),
    accentInk: style.getPropertyValue('--dsw-alias-brand-text').trim(),
    hover: style.getPropertyValue('--dsw-alias-button-primary-hover').trim(),
    prose: style.getPropertyValue('--dsh-deepcraft-link').trim(),
    tertiary: style.getPropertyValue('--dsw-alias-label-tertiary').trim(),
    settingsSurface: style.getPropertyValue('--dsw-alias-settings-card-fill').trim(),
    bubble: style.getPropertyValue('--dsw-specific-bubble').trim(),
    selector: style.getPropertyValue('--dsw-specific-selector').trim(),
    mark: art('[data-dsh-deepcraft-part~="brand-mark"]', '::before'),
    word: art('[data-dsh-deepcraft-part~="brand-identity"] > [data-dsh-deepcraft-part~="brand-name"]', '::before'),
  }
})

/** The dark reading of one palette, with the host's marker set for a moment. */
async function readBoth(page) {
  const light = await readPage(page)
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  const dark = await readPage(page)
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

/** A WCAG contrast ratio between two `rgb()`/`#rrggbb` readings. */
function contrast(a, b) {
  const luminance = (css) => {
    const hex = /^#([0-9a-f]{6})$/i.exec(String(css).trim())
    const raw = hex === null ? String(css).match(/[\d.]+/g).slice(0, 3) : [0, 2, 4].map((at) => String(parseInt(hex[1].slice(at, at + 2), 16)))
    const channels = raw.map((value) => Number(value) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  }
  const one = luminance(a)
  const two = luminance(b)
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)
}

/** A computed colour as 0–255 channels; `color(srgb …)` writes them 0–1. */
function colourChannels(css) {
  const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(String(css).trim())
  if (srgb !== null) return [Number(srgb[1]), Number(srgb[2]), Number(srgb[3])].map((value) => value * 255)
  const hex = /^#([0-9a-f]{6})$/i.exec(String(css).trim())
  if (hex !== null) return [0, 2, 4].map((at) => parseInt(hex[1].slice(at, at + 2), 16))
  return String(css).match(/[\d.]+/g).slice(0, 3).map(Number)
}

/** A colour read at an opacity step over its surface: the row's text as the eye sees it. */
function blended(text, surface, opacity) {
  const over = colourChannels(text)
  const under = colourChannels(surface)
  return `rgb(${over.map((value, at) => Math.round(value * opacity + under[at] * (1 - opacity))).join(', ')})`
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
      // The reader's accent over the skin palette.
      await pickPalette(page, 'evergarden')
      await setAccentColor(page, '#1a7f5a')
      await page.waitForFunction(() => document.body.hasAttribute('data-dsh-deepcraft-accent'), null, { timeout: 15000 })
      await waitForSaved(page)
      read.tinted = { evergarden: await readPage(page) }
      // The host palette takes none of the override; back on a skin palette the
      // stored colour returns, and the reset hands the palette's own back.
      await pickPalette(page, 'host')
      read.tinted.host = await readPage(page)
      read.hostAccentDisabled = await page.locator(SKIN.accent).isDisabled()
      await pickPalette(page, 'evergarden')
      read.tinted.back = await readPage(page)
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
        evergarden: { accent: '#456A80', darkAccent: '#C99AAF', prose: '#456A80', darkCanvas: 'rgb(59, 74, 84)' },
      }
      const checks = []
      for (const [id, want] of Object.entries(expected)) {
        const pair = palettes[id] || {}
        const light = pair.light || {}
        const dark = pair.dark || {}
        checks.push(check(`${id}：浅色与深色的画布、强调色、按钮悬停与正文链接来自本套配色`,
          light.palette === id && light.accent === want.accent && light.prose === want.prose &&
            dark.accent === (want.darkAccent ?? want.accent) && dark.canvas === want.darkCanvas,
          JSON.stringify({ light, dark })))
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
        // under it, walked off the element's ancestors: the settings sheet's
        // card answers are translucent over the canvas, so a contrast decided
        // against the card's token alone passes text the reader cannot make
        // out on the lit ground beneath it.
        const descContrast = (page) => page?.enabledDesc === null || page?.enabledDesc === undefined
          ? null
          : contrast(page.enabledDesc.color, page.enabledDesc.ground)
        checks.push(check(`${id}：设置说明文字在其真实地面上的对比度不低于 4.5:1`,
          (descContrast(light) ?? 0) >= 4.5 && (descContrast(dark) ?? 0) >= 4.5,
          JSON.stringify({
            lightDesc: descContrast(light)?.toFixed(2),
            darkDesc: descContrast(dark)?.toFixed(2),
          })))
        // The row's own opacity, not only the colour token: a disabled row
        // that dims as a whole multiplies the description's colour away.
        const disabledDescContrast = (page) => page?.disabledDesc === null || page?.disabledDesc === undefined
          ? null
          : contrast(blended(page.disabledDesc.color, page.disabledDesc.ground, page.disabledDesc.opacity), page.disabledDesc.ground)
        const lightDisabled = disabledDescContrast(palettes.evergarden?.light)
        const darkDisabled = disabledDescContrast(palettes.evergarden?.dark)
        checks.push(check(`${id}：禁用子行的说明文字按整行不透明度合成后仍不低于 4.5:1`,
          lightDisabled !== null && darkDisabled !== null && lightDisabled >= 4.5 && darkDisabled >= 4.5,
          JSON.stringify({
            lightDisabled: lightDisabled?.toFixed(2),
            darkDisabled: darkDisabled?.toFixed(2),
            lightOpacity: palettes.evergarden?.light?.disabledDesc?.opacity,
            darkOpacity: palettes.evergarden?.dark?.disabledDesc?.opacity,
          })))
        // A disabled control's dimming belongs to what refuses input; the
        // slider's readout is information the row still owes the reader, so
        // it answers at full strength over the same real ground.
        const sliderValueContrast = (page) => page?.sliderValue === null || page?.sliderValue === undefined
          ? null
          : contrast(blended(page.sliderValue.color, page.sliderValue.ground, page.sliderValue.opacity), page.sliderValue.ground)
        const lightSliderValue = sliderValueContrast(palettes.evergarden?.light)
        const darkSliderValue = sliderValueContrast(palettes.evergarden?.dark)
        checks.push(check(`${id}：禁用滑块的数值读数不被控件的变暗拖下去，对比度不低于 4.5:1`,
          lightSliderValue !== null && darkSliderValue !== null && lightSliderValue >= 4.5 && darkSliderValue >= 4.5,
          JSON.stringify({
            lightSliderValue: lightSliderValue?.toFixed(2),
            darkSliderValue: darkSliderValue?.toFixed(2),
            lightOpacity: palettes.evergarden?.light?.sliderValue?.opacity,
            darkOpacity: palettes.evergarden?.dark?.sliderValue?.opacity,
          })))
      }
      const tinted = read.tinted || {}
      const kept = (page) => page !== undefined && page.accent === '#1a7f5a'
      checks.push(check('自定义强调色覆盖本套配色的强调',
        kept(tinted.evergarden), JSON.stringify(tinted)))
      checks.push(check('切到跟随宿主时不覆盖宿主颜色，强调色控件禁用',
        tinted.host?.palette === 'host' && read.hostAccentDisabled === true, JSON.stringify({ host: tinted.host, disabled: read.hostAccentDisabled })))
      checks.push(check('切回内置配色后自定义强调色立即恢复，清除后回到本套配色的强调色',
        kept(tinted.back) && read.reset?.accent === '#456A80', JSON.stringify({ back: tinted.back, reset: read.reset })))
      const identity = (page) => page !== undefined && /brand\/mark/.test(page.mark?.image || '') &&
        /brand\/wordmark/.test(page.word?.image || '')
      checks.push(check('名称、标志与字标画同一份读者上传的图',
        identity(palettes.evergarden?.light),
        JSON.stringify({ mark: palettes.evergarden?.light?.mark })))
      checks.push(check('聊天框宠物只保留 Petdex 宠物与关闭', read.mascotChoices.length === 2 &&
        read.mascotChoices.every((label) => /^(Petdex 宠物|Petdex pet|关闭|Off)$/.test(label.trim())), JSON.stringify(read.mascotChoices)))
      checks.push(check('首页与对话画的是同一套默认配色，页面不带旧品牌属性',
        read.home?.light?.accent === '#456A80' && read.conversation?.light?.accent === '#456A80' && read.brandAttr === false,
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
