#!/usr/bin/env node
/**
 * paper-sunlight.cjs — the paper texture grades and the sunlit leaf shadows
 * on the real host (D66, D88).
 *
 * The paperSunlight scenario reads the computed paper, ground and dapple
 * styles with and without wallpaper and records motion before and after
 * selecting Reduced.
 */
'use strict'
const { openSettingsTab, openSkinSettings } = require('./settings-route.cjs')
const { pressSource, pickBuiltin, waitShown, waitBare, waitSaved, SKIN: WALLPAPER } = require('./wallpaper.cjs')
const { setAmount, setOpacity } = require('./surface-opacity.cjs')
const settingsCopy = require('../client/src/features/settings/settings.copy.json')
const sunlightCopy = require('../client/src/features/sunlight/sunlight.copy.json')

const label = ({ zh, en }) => new RegExp(`^(?:${[zh, en].map(text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`)

const SKIN = {
  paper: label(settingsCopy.paperTextureTitle),
  paperStrength: label(settingsCopy.paperStrengthTitle),
  paperScope: label(settingsCopy.paperScopeTitle),
  paperDesktop: label(settingsCopy.paperScopeDesktop),
  paperScreen: label(settingsCopy.paperScopeScreen),
  sunlight: label(sunlightCopy.sunlightTitle),
  time: label(sunlightCopy.sunlightTimeTitle),
  noon: label(sunlightCopy.sunlightTimeNoon),
  morning: label(sunlightCopy.sunlightTimeMorning),
  dusk: label(sunlightCopy.sunlightTimeDusk),
  strength: label(sunlightCopy.sunlightStrengthTitle),
  animation: label(settingsCopy.motionTitle),
  reduced: label(settingsCopy.motionReduced),
  always: label(settingsCopy.motionFull),
  system: label(settingsCopy.motionSystem),
  off: label(settingsCopy.paperOff),
  rice: label(settingsCopy.paperRice),
  cotton: label(settingsCopy.paperCotton),
  fine: label(settingsCopy.paperFine),
}

/** The settings row under one title. */
const rowTitled = (page, title) => page.locator('.dsh-deepcraft-settings-row')
  .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: title }) }).first()

/** The surfaces the paper and the shadows paint on, as the page computes them. Runs inside the page. */
function readSurface() {
  const root = document.querySelector('#root')
  const column = document.querySelector('[data-dsh-deepcraft-part~="center-column"]')
  const before = getComputedStyle(document.body, '::before')
  const layer = document.querySelector('[data-dsh-deepcraft-sunlight-layer]')
  const rootStyle = root === null ? null : getComputedStyle(root)
  const after = getComputedStyle(document.body, '::after')
  const dapples = layer === null ? [] : [...layer.querySelectorAll('.dsh-deepcraft-sunlight-dapple')].map((span) => {
    const style = getComputedStyle(span)
    return {
      image: style.backgroundImage !== 'none' || style.maskImage !== 'none',
      background: style.backgroundImage,
      animation: style.animationName,
      duration: style.animationDuration,
      delay: style.animationDelay,
      opacity: Number(style.opacity),
    }
  })
  return {
    paper: document.body.getAttribute('data-dsh-deepcraft-paper'),
    paperStrength: document.body.getAttribute('data-dsh-deepcraft-paper-strength'),
    paperScope: document.body.getAttribute('data-dsh-deepcraft-paper-scope'),
    palette: document.body.getAttribute('data-dsh-deepcraft-palette'),
    dark: document.body.hasAttribute('data-ds-dark-theme'),
    root: rootStyle?.backgroundImage ?? null,
    rootFill: rootStyle?.backgroundColor ?? null,
    column: column === null ? null : getComputedStyle(column).backgroundImage,
    before: {
      image: before.backgroundImage,
      drawn: before.content !== 'none' && before.content !== 'normal',
      opacity: Number(before.opacity),
    },
    after: {
      image: after.backgroundImage,
      drawn: after.content !== 'none' && after.content !== 'normal',
      position: after.position,
      pointerEvents: after.pointerEvents,
      zIndex: after.zIndex,
    },
    wallpaper: document.body.getAttribute('data-dsh-deepcraft-wallpaper'),
    shown: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'),
    media: document.body.getAttribute('data-dsh-deepcraft-wallpaper-media'),
    dynamic: document.body.hasAttribute('data-dsh-deepcraft-dynamic-wallpaper'),
    sunlight: document.body.getAttribute('data-dsh-deepcraft-sunlight'),
    sunlightTime: layer === null ? null : layer.getAttribute('data-dsh-deepcraft-sunlight-time'),
    layer: layer !== null,
    layerBehindShell: layer !== null && root !== null && layer.parentElement === root &&
      rootStyle.isolation === 'isolate' && getComputedStyle(layer).zIndex === '-1',
    motion: document.body.getAttribute('data-dsh-deepcraft-motion'),
    strength: document.body.style.getPropertyValue('--dsh-deepcraft-sunlight-strength').trim(),
    duration: getComputedStyle(document.body).getPropertyValue('--dsh-deepcraft-duration-sunlight').trim(),
    dapples,
  }
}

/** Sample each dapple's transform on the same set of animation frames. */
function recordSway(page, frames = 30) {
  return page.evaluate((count) => new Promise((resolve) => {
    const dapples = [...document.querySelectorAll('[data-dsh-deepcraft-sunlight-layer] .dsh-deepcraft-sunlight-dapple')]
    if (dapples.length === 0) { resolve([]); return }
    const readings = dapples.map(() => [])
    const tick = () => {
      dapples.forEach((dapple, index) => readings[index].push(getComputedStyle(dapple).transform))
      if (readings[0].length < count) requestAnimationFrame(tick)
      else resolve(readings)
    }
    requestAnimationFrame(tick)
  }), frames)
}

/** Press one grade of the paper row's segmented control and wait for the mirror to settle. */
async function pickPaper(page, choice, value) {
  await openSettingsTab(page, 'appearance')
  const row = rowTitled(page, SKIN.paper)
  await row.getByRole('button', { name: choice }).click()
  await page.waitForFunction((wanted) =>
    !document.body.hasAttribute('data-dsh-deepcraft-saving') && document.body.getAttribute('data-dsh-deepcraft-paper') === wanted,
    value, { timeout: 15000 })
  await page.waitForTimeout(200)
}

/** Press one scope of the paper row and wait for the mirror to settle. */
async function pickPaperScope(page, choice, value) {
  await openSettingsTab(page, 'appearance')
  const row = rowTitled(page, SKIN.paperScope)
  await row.getByRole('button', { name: choice }).click()
  await page.waitForFunction((wanted) =>
    !document.body.hasAttribute('data-dsh-deepcraft-saving') &&
      document.body.getAttribute('data-dsh-deepcraft-paper-scope') === wanted,
    value, { timeout: 15000 })
  await page.waitForTimeout(200)
}

/** Put the sunlight switch where the walk wants it. */
async function setSunlight(page, on) {
  await openSettingsTab(page, 'background')
  const control = rowTitled(page, SKIN.sunlight).locator('[role="switch"]')
  if (((await control.getAttribute('aria-checked')) === 'true') !== on) await control.click()
  await page.waitForFunction((wanted) =>
    !document.body.hasAttribute('data-dsh-deepcraft-saving') && (document.body.getAttribute('data-dsh-deepcraft-sunlight') === '1') === wanted,
    on, { timeout: 15000 })
  await page.waitForTimeout(200)
}

/** Put the Animation preference on one choice by its own segmented control. */
async function pickMotion(page, choice) {
  await openSettingsTab(page, 'appearance')
  await rowTitled(page, SKIN.animation).getByRole('button', { name: choice }).click()
  await waitSaved(page)
  await page.waitForTimeout(200)
}

/** Open the Appearance tab of the settings page. */
async function openAppearance(page) {
  await openSkinSettings(page)
  await openSettingsTab(page, 'appearance')
}

function paperSunlightScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    viewport: { width: 1440, height: 900 },
    deadlineMs: 360000,
    async beforeSend({ page }) {
      await openAppearance(page)
      read.factory = await page.evaluate(readSurface)
      // Read the dark rice-paper tile separately from the bundled light tile.
      await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
      read.factoryDark = await page.evaluate(readSurface)
      await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))

      // ---- the four grades, five strengths and two scopes on their own controls
      read.grades = {}
      await pickPaper(page, SKIN.off, 'off')
      read.offExtras = {
        strengthRows: await rowTitled(page, SKIN.paperStrength).count(),
        scopeRows: await rowTitled(page, SKIN.paperScope).count(),
      }
      read.grades.off = await page.evaluate(readSurface)
      for (const [choice, value] of [[SKIN.cotton, 'cotton'], [SKIN.fine, 'fine'], [SKIN.rice, 'rice']]) {
        await pickPaper(page, choice, value)
        read.grades[value] = await page.evaluate(readSurface)
      }
      read.gradeRows = {
        strengthRows: await rowTitled(page, SKIN.paperStrength).count(),
        scopeRows: await rowTitled(page, SKIN.paperScope).count(),
      }
      read.strengths = {}
      for (const level of [1, 2, 3, 4, 5]) {
        await setAmount(page, SKIN.paperStrength, level)
        await page.waitForFunction((wanted) =>
          !document.body.hasAttribute('data-dsh-deepcraft-saving') &&
            document.body.getAttribute('data-dsh-deepcraft-paper-strength') === String(wanted),
        level, { timeout: 15000 })
        await page.waitForTimeout(150)
        read.strengths[level] = await page.evaluate(readSurface)
      }
      await setAmount(page, SKIN.paperStrength, 3)
      await page.waitForTimeout(150)
      read.paperDefault = await page.evaluate(readSurface)
      await pickPaperScope(page, SKIN.paperScreen, 'screen')
      read.scopeScreen = await page.evaluate(readSurface)
      await pickPaperScope(page, SKIN.paperDesktop, 'desktop')
      read.scopeDesktop = await page.evaluate(readSurface)
      read.paperRestored = await page.evaluate(readSurface)

      read.sunlightOff = await page.evaluate(readSurface)
      await pickMotion(page, SKIN.always)
      await setSunlight(page, true)
      read.sunlightOn = await page.evaluate(readSurface)
      read.sway = await recordSway(page)
      await rowTitled(page, SKIN.time).getByRole('button', { name: SKIN.morning }).click()
      await waitSaved(page)
      await page.waitForTimeout(200)
      read.sunlightMorning = await page.evaluate(readSurface)
      await rowTitled(page, SKIN.time).getByRole('button', { name: SKIN.dusk }).click()
      await waitSaved(page)
      await page.waitForTimeout(200)
      read.sunlightDusk = await page.evaluate(readSurface)
      await rowTitled(page, SKIN.time).getByRole('button', { name: SKIN.noon }).click()
      await waitSaved(page)
      await page.waitForTimeout(200)
      read.sunlightNoon = await page.evaluate(readSurface)

      const slider = rowTitled(page, SKIN.strength).locator('input[type="range"]')
      const initialStrength = Number(await slider.inputValue())
      await slider.press('Home')
      await waitSaved(page)
      await page.waitForTimeout(200)
      read.strengthZero = await page.evaluate(readSurface)
      await slider.press('End')
      await waitSaved(page)
      await page.waitForTimeout(200)
      read.strengthMax = await page.evaluate(readSurface)

      await setAmount(page, SKIN.strength, 0.7)
      read.strength = await page.evaluate(readSurface)
      await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
      read.strengthDark = await page.evaluate(readSurface)
      await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
      await setAmount(page, SKIN.strength, initialStrength)

      await setOpacity(page, 55)
      read.sunlightWithOpacity = await page.evaluate(readSurface)
      await pickBuiltin(page, WALLPAPER.image)
      await waitShown(page)
      read.overWallpaper = await page.evaluate(readSurface)
      await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
      read.overWallpaperDark = await page.evaluate(readSurface)
      await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
      await pickPaperScope(page, SKIN.paperScreen, 'screen')
      read.scopeScreenOverWallpaper = await page.evaluate(readSurface)
      await pickPaperScope(page, SKIN.paperDesktop, 'desktop')

      read.videoSupported = await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"') !== '')
      if (read.videoSupported) {
        await pickBuiltin(page, WALLPAPER.video)
        await page.waitForFunction(() =>
          document.body.getAttribute('data-dsh-deepcraft-wallpaper-media') === 'video' &&
          document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'), null, { timeout: 15000 })
        read.overVideo = await page.evaluate(readSurface)
      }

      await pressSource(page, WALLPAPER.dynamic)
      await page.waitForFunction(() => document.body.hasAttribute('data-dsh-deepcraft-dynamic-wallpaper'), null, { timeout: 15000 })
      read.overDynamic = await page.evaluate(readSurface)
      await pressSource(page, WALLPAPER.off)
      await waitBare(page)
      await waitSaved(page)
      await setOpacity(page, 100)

      await openSettingsTab(page, 'appearance')
      await page.locator('.dsh-deepcraft-palette-card[data-palette="host"]').click()
      await waitSaved(page)
      await page.waitForFunction(() =>
        document.body.getAttribute('data-dsh-deepcraft-palette') === 'host' &&
        !document.querySelector('[data-dsh-deepcraft-sunlight-layer]'), null, { timeout: 15000 })
      read.host = await page.evaluate(readSurface)
      await page.locator('.dsh-deepcraft-palette-card[data-palette="evergarden"]').click()
      await waitSaved(page)
      await page.waitForFunction(() =>
        document.body.getAttribute('data-dsh-deepcraft-palette') === 'evergarden' &&
        document.querySelector('[data-dsh-deepcraft-sunlight-layer]') !== null, null, { timeout: 15000 })
      read.returned = await page.evaluate(readSurface)

      await pickMotion(page, SKIN.system)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-motion') === 'reduced', null, { timeout: 15000 })
      await page.waitForTimeout(200)
      read.systemReduced = await page.evaluate(readSurface)
      read.systemReducedSway = await recordSway(page)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-motion') === 'full', null, { timeout: 15000 })
      await page.waitForTimeout(200)
      read.systemFull = await page.evaluate(readSurface)

      await pickMotion(page, SKIN.reduced)
      await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-motion') === 'reduced', null, { timeout: 15000 })
      read.reduced = await page.evaluate(readSurface)
      read.reducedSway = await recordSway(page)

      await setSunlight(page, false)
      read.sunlightRemoved = await page.evaluate(readSurface)
      await pickMotion(page, SKIN.system)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
    },
    async assert({ session }) {
      const problems = session.problems
      const texture = (image) => typeof image === 'string' && image !== 'none' && /url\(|data:image\//.test(image)
      const noTexture = (image) => image === 'none' || image === null
      const checks = []
      checks.push(check('出厂浅色宣纸档：页面根与中栏都绘出纸纹，纹理是随包资产',
        read.factory?.paper === 'rice' && read.factory?.paperStrength === '3' && read.factory?.paperScope === 'desktop' &&
          texture(read.factory?.root) && texture(read.factory?.column) && read.factory?.after.drawn === false,
        JSON.stringify({ paper: read.factory?.paper, strength: read.factory?.paperStrength, scope: read.factory?.paperScope, root: read.factory?.root?.slice(0, 80), column: read.factory?.column?.slice(0, 80), after: read.factory?.after })))
      checks.push(check('出厂深色宣纸档在页面根和中栏绘制深色纸纹',
        read.factoryDark?.dark === true && /data:image\/svg\+xml/.test(read.factoryDark.root ?? '') &&
          read.factoryDark.root === read.factoryDark.column && read.factoryDark.root !== read.factory?.root,
        JSON.stringify({ root: read.factoryDark?.root?.slice(0, 80), column: read.factoryDark?.column?.slice(0, 80) })))
      const grades = read.grades ?? {}
      checks.push(check('关闭档撤掉页面根、中栏与合成背景的纸纹',
        grades.off?.paper === 'off' && noTexture(grades.off?.root) && noTexture(grades.off?.column) &&
          !texture(grades.off?.before.image) && !grades.off?.after.drawn,
        JSON.stringify({ root: grades.off?.root, column: grades.off?.column, before: grades.off?.before })))
      checks.push(check('关闭纸张质感时隐藏强度与范围两行，重新打开纹理档后两行出现',
        read.offExtras?.strengthRows === 0 && read.offExtras?.scopeRows === 0 &&
          read.gradeRows?.strengthRows === 1 && read.gradeRows?.scopeRows === 1,
        JSON.stringify({ off: read.offExtras, on: read.gradeRows })))
      checks.push(check('恢复棉纸与细颗粒两档：它们与宣纸各自绘出不同的纸纹',
        grades.cotton?.paper === 'cotton' && texture(grades.cotton.root) && grades.cotton.root === grades.cotton.column &&
          grades.fine?.paper === 'fine' && texture(grades.fine.root) && grades.fine.root === grades.fine.column &&
          new Set([grades.rice?.root, grades.cotton?.root, grades.fine?.root]).size === 3,
        JSON.stringify({ rice: grades.rice?.root?.slice(0, 70), cotton: grades.cotton?.root?.slice(0, 70), fine: grades.fine?.root?.slice(0, 70) })))
      checks.push(check('重新选回宣纸后纸纹回到出厂纹理',
        grades.rice?.paper === 'rice' && grades.rice.root === read.factory?.root &&
          read.paperRestored?.root === read.factory.root,
        JSON.stringify({ rice: grades.rice?.root?.slice(0, 60), factory: read.factory?.root?.slice(0, 60) })))
      const levels = [1, 2, 3, 4, 5].map(level => read.strengths?.[level])
      const levelTextures = levels.map(reading => reading?.root)
      checks.push(check('纹理强度五档都落在根与中栏，五档纹理互不相同，3 档回到出厂浓淡',
        levels.every((reading, index) => reading?.paperStrength === String(index + 1) &&
          texture(reading.root) && reading.root === reading.column) &&
          new Set(levelTextures).size === 5 && read.strengths?.[3]?.root === read.factory?.root &&
          read.paperDefault?.paperStrength === '3',
        JSON.stringify({ strengths: levels.map(reading => reading?.paperStrength), roots: levelTextures.map(image => image?.slice(0, 70)) })))
      const afterPaper = (reading) => reading?.after?.drawn === true && texture(reading.after.image) &&
        reading.after.position === 'fixed' && reading.after.pointerEvents === 'none' && reading.after.zIndex === '100000'
      checks.push(check('整块屏幕范围把纸纹铺在一层不拦截点击的整窗覆盖层上，底图和中栏不再重复绘制',
        read.scopeScreen?.paperScope === 'screen' && afterPaper(read.scopeScreen) &&
          noTexture(read.scopeScreen.root) && noTexture(read.scopeScreen.column),
        JSON.stringify({ scope: read.scopeScreen?.paperScope, after: read.scopeScreen?.after, root: read.scopeScreen?.root, column: read.scopeScreen?.column })))
      checks.push(check('切回仅桌面范围撤掉整窗覆盖层，纸纹回到画布层',
        read.scopeDesktop?.paperScope === 'desktop' && !read.scopeDesktop.after.drawn &&
          noTexture(read.scopeDesktop.after.image) && read.scopeDesktop.root === read.factory?.root &&
          read.paperRestored?.after.drawn === false && read.paperRestored?.root === read.factory?.root,
        JSON.stringify({ scope: read.scopeDesktop?.paperScope, after: read.scopeDesktop?.after, restored: read.paperRestored?.after })))
      const overWallpaper = (reading) => reading?.layerBehindShell === true && texture(reading.root) &&
        noTexture(reading.column) && !reading.before.drawn
      checks.push(check('浅色静态壁纸上纸纹只在页面根绘制，树影位于内容下方',
        read.overWallpaper?.shown === true && overWallpaper(read.overWallpaper),
        JSON.stringify(read.overWallpaper)))
      checks.push(check('深色静态壁纸上使用深色纸纹，树影位于内容下方',
        read.overWallpaperDark?.dark === true && read.overWallpaperDark.shown && overWallpaper(read.overWallpaperDark) &&
          read.overWallpaperDark.root === read.factoryDark?.root,
        JSON.stringify(read.overWallpaperDark)))
      checks.push(check('有壁纸时整块屏幕也把纸纹盖在壁纸与界面上，底图层让出绘制',
        read.scopeScreenOverWallpaper?.shown === true && afterPaper(read.scopeScreenOverWallpaper) &&
          noTexture(read.scopeScreenOverWallpaper.root) && noTexture(read.scopeScreenOverWallpaper.column),
        JSON.stringify({ shown: read.scopeScreenOverWallpaper?.shown, after: read.scopeScreenOverWallpaper?.after, root: read.scopeScreenOverWallpaper?.root })))
      if (read.videoSupported) {
        checks.push(check('视频壁纸显示后保留一层纸纹和树影',
          read.overVideo?.shown === true && read.overVideo.media === 'video' && overWallpaper(read.overVideo),
          JSON.stringify(read.overVideo)))
      }
      checks.push(check('动态壁纸保留一层纸纹和树影',
        read.overDynamic?.dynamic === true && overWallpaper(read.overDynamic),
        JSON.stringify(read.overDynamic)))
      checks.push(check('开启树影时切到跟随宿主会让出绘制，切回恢复树影',
        read.host?.palette === 'host' && read.host.sunlight === '1' && read.host.layer === false &&
          !read.host.before.drawn && noTexture(read.host.root) && noTexture(read.host.column) &&
          read.returned?.palette === 'evergarden' && read.returned.layerBehindShell,
        JSON.stringify({ host: read.host, returned: read.returned })))
      checks.push(check('树影出厂关闭时沿用普通画布',
        read.sunlightOff?.layer === false && read.sunlightOff.sunlight !== '1' && !read.sunlightOff.before.drawn,
        JSON.stringify(read.sunlightOff)))
      const sharedGround = (reading, opacity) => reading?.layerBehindShell === true &&
        reading.before.drawn && reading.before.opacity === opacity && texture(reading.before.image) &&
        noTexture(reading.root) && noTexture(reading.column) &&
        ['transparent', 'rgba(0, 0, 0, 0)'].includes(reading.rootFill)
      checks.push(check('无壁纸时树影下方的合成地面随表面不透明度缩放',
        sharedGround(read.sunlightOn, 1) && sharedGround(read.sunlightWithOpacity, 0.55),
        JSON.stringify({ full: read.sunlightOn, partial: read.sunlightWithOpacity })))
      const dapples = read.sunlightOn?.dapples ?? []
      checks.push(check('树影时段切换落角与位移，正午恢复默认',
        read.sunlightOn?.sunlightTime === 'noon' && read.sunlightMorning?.sunlightTime === 'morning' &&
          read.sunlightDusk?.sunlightTime === 'dusk' && read.sunlightNoon?.sunlightTime === 'noon' &&
          new Set(read.sunlightOn?.dapples?.map(d => d.background)).size === 3 &&
          read.sunlightMorning?.dapples?.every((d, i) => d.background !== read.sunlightOn?.dapples?.[i]?.background) === true &&
          read.sunlightDusk?.dapples?.every((d, i) => d.background !== read.sunlightMorning?.dapples?.[i]?.background) === true,
        JSON.stringify({ times: [read.sunlightOn?.sunlightTime, read.sunlightMorning?.sunlightTime, read.sunlightDusk?.sunlightTime, read.sunlightNoon?.sunlightTime] })))
      checks.push(check('树影开启后绘制三片错相摆动的光斑',
        read.sunlightOn?.layerBehindShell === true && dapples.length === 3 &&
          dapples.every(d => d.image && /^dsh-deepcraft-sunlight-sway-/.test(d.animation) && d.duration !== '0s') &&
          new Set(dapples.map(d => d.delay)).size === dapples.length,
        JSON.stringify({ count: dapples.length, dapples })))
      checks.push(check('动效时长读树影令牌，三片光斑各按其倍率',
        read.sunlightOn?.duration !== '' && /ms|s$/.test(read.sunlightOn?.duration ?? '') &&
          dapples.length === 3 && new Set(dapples.map((d) => d.duration)).size === 3,
        JSON.stringify({ duration: read.sunlightOn?.duration, durations: dapples.map((d) => d.duration) })))
      const sway = read.sway ?? []
      checks.push(check('正常动画下每片光斑的变换逐帧改变',
        sway.length === dapples.length && sway.length > 0 &&
          sway.every(frames => new Set(frames).size > 3),
        JSON.stringify(sway.map(frames => new Set(frames).size))))
      const strengthMatches = (reading, strength, shares) =>
        Number(reading?.strength) === strength && reading.dapples.length === shares.length &&
        reading.dapples.every((d, index) => d.image && Math.abs(d.opacity - strength * shares[index]) < 0.001)
      checks.push(check('强度为 0 时三片光斑全透明',
        Number(read.strengthZero?.strength) === 0 && (read.strengthZero?.dapples ?? []).length === 3 &&
          read.strengthZero.dapples.every(d => d.image && d.opacity === 0),
        JSON.stringify(read.strengthZero?.dapples)))
      checks.push(check('强度为 1 时三片光斑按浅色份额绘制',
        strengthMatches(read.strengthMax, 1, [0.6, 0.45, 0.32]),
        JSON.stringify(read.strengthMax?.dapples)))
      checks.push(check('树影强度 70% 分别应用到明暗主题的三片光斑',
        strengthMatches(read.strength, 0.7, [0.6, 0.45, 0.32]) &&
          read.strengthDark?.dark === true && strengthMatches(read.strengthDark, 0.7, [0.2, 0.14, 0.1]),
        JSON.stringify({ light: read.strength?.dapples, dark: read.strengthDark?.dapples })))
      const reduced = read.reduced?.dapples ?? []
      const reducedSway = read.reducedSway ?? []
      checks.push(check('减弱动画下三片光斑仍绘制，逐帧变换保持静止',
        read.reduced?.layerBehindShell === true && reduced.length === 3 &&
          reduced.every(d => d.image && d.opacity > 0 && d.animation === 'none') &&
          reducedSway.length === reduced.length &&
          reducedSway.every(frames => frames.length > 0 && new Set(frames).size === 1),
        JSON.stringify({ reduced, frames: reducedSway.map(frames => new Set(frames).size) })))
      const systemReduced = read.systemReduced?.dapples ?? []
      const systemSway = read.systemReducedSway ?? []
      checks.push(check('跟随系统且系统要求减弱时，三片光斑仍在且静止',
        read.systemReduced?.motion === 'reduced' && read.systemReduced.layerBehindShell === true &&
          systemReduced.length === 3 && systemReduced.every(d => d.image && d.opacity > 0 && d.animation === 'none') &&
          systemSway.length === systemReduced.length &&
          systemSway.every(frames => frames.length > 0 && new Set(frames).size === 1),
        JSON.stringify({ dapples: systemReduced, frames: systemSway.map(frames => new Set(frames).size) })))
      checks.push(check('系统偏好恢复后光斑动画重新跑起来',
        read.systemFull?.motion === 'full' && (read.systemFull?.dapples ?? []).length === 3 &&
          read.systemFull.dapples.every(d => d.image && d.animation !== 'none' && d.duration !== '0s'),
        JSON.stringify(read.systemFull?.dapples)))
      checks.push(check('关闭树影后移除图层并恢复普通画布',
        read.sunlightRemoved?.layer === false && read.sunlightRemoved.sunlight !== '1' &&
          !read.sunlightRemoved.before.drawn && texture(read.sunlightRemoved.root) && texture(read.sunlightRemoved.column),
        JSON.stringify(read.sunlightRemoved)))
      checks.push(check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

module.exports = { paperSunlightScenario, readSurface, pickPaper, pickPaperScope, setSunlight, pickMotion, openAppearance, SKIN }
