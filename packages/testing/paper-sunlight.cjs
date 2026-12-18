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
const { openSkinSettings } = require('./settings-route.cjs')
const { pressSource, pickBuiltin, waitShown, waitBare, waitSaved, SKIN: WALLPAPER } = require('./wallpaper.cjs')
const { setAmount, setOpacity } = require('./surface-opacity.cjs')
const settingsCopy = require('../client/src/features/settings/settings.copy.json')
const sunlightCopy = require('../client/src/features/sunlight/sunlight.copy.json')

const label = ({ zh, en }) => new RegExp(`^(?:${[zh, en].map(text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`)

const SKIN = {
  appearance: label(settingsCopy.tabAppearance),
  paper: label(settingsCopy.paperTextureTitle),
  paperStrength: label(settingsCopy.paperStrengthTitle),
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
    paperFade: document.body.style.getPropertyValue('--dsh-deepcraft-paper-fade').trim(),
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
  const row = rowTitled(page, SKIN.paper)
  await row.getByRole('button', { name: choice }).click()
  await page.waitForFunction((wanted) =>
    !document.body.hasAttribute('data-dsh-deepcraft-saving') && document.body.getAttribute('data-dsh-deepcraft-paper') === wanted,
    value, { timeout: 15000 })
  await page.waitForTimeout(200)
}

/** Put the sunlight switch where the walk wants it. */
async function setSunlight(page, on) {
  const control = rowTitled(page, SKIN.sunlight).locator('[role="switch"]')
  if (((await control.getAttribute('aria-checked')) === 'true') !== on) await control.click()
  await page.waitForFunction((wanted) =>
    !document.body.hasAttribute('data-dsh-deepcraft-saving') && (document.body.getAttribute('data-dsh-deepcraft-sunlight') === '1') === wanted,
    on, { timeout: 15000 })
  await page.waitForTimeout(200)
}

/** Put the Animation preference on one choice by its own segmented control. */
async function pickMotion(page, choice) {
  await rowTitled(page, SKIN.animation).getByRole('button', { name: choice }).click()
  await waitSaved(page)
  await page.waitForTimeout(200)
}

/** Open the Appearance tab of the settings page. */
async function openAppearance(page) {
  await openSkinSettings(page)
  await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
  await page.waitForTimeout(400)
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

      // ---- the four grades on their own control
      read.grades = {}
      for (const [choice, value] of [[SKIN.cotton, 'cotton'], [SKIN.fine, 'fine'], [SKIN.off, 'off'], [SKIN.rice, 'rice']]) {
        await pickPaper(page, choice, value)
        read.grades[value] = await page.evaluate(readSurface)
      }

      read.paperDefault = await page.evaluate(readSurface)
      await setAmount(page, SKIN.paperStrength, 0.5)
      read.paperLow = await page.evaluate(readSurface)
      await setAmount(page, SKIN.paperStrength, 1.5)
      read.paperHigh = await page.evaluate(readSurface)
      await setAmount(page, SKIN.paperStrength, 1)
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
        read.factory?.paper === 'rice' && texture(read.factory?.root) && texture(read.factory?.column),
        JSON.stringify({ paper: read.factory?.paper, root: read.factory?.root?.slice(0, 80), column: read.factory?.column?.slice(0, 80) })))
      checks.push(check('出厂深色宣纸档在页面根和中栏绘制深色纸纹',
        read.factoryDark?.dark === true && /data:image\/svg\+xml/.test(read.factoryDark.root ?? '') &&
          read.factoryDark.root === read.factoryDark.column && read.factoryDark.root !== read.factory?.root,
        JSON.stringify({ root: read.factoryDark?.root?.slice(0, 80), column: read.factoryDark?.column?.slice(0, 80) })))
      const grades = read.grades ?? {}
      checks.push(check('棉纸与细颗粒两档各自的纹理都与宣纸不同',
        texture(grades.cotton?.root) && texture(grades.fine?.root) && texture(grades.rice?.root) &&
          grades.cotton.root !== grades.rice.root && grades.fine.root !== grades.rice.root && grades.cotton.root !== grades.fine.root,
        JSON.stringify({ rice: grades.rice?.root?.slice(0, 60), cotton: grades.cotton?.root?.slice(0, 60), fine: grades.fine?.root?.slice(0, 60) })))
      checks.push(check('关闭档撤掉页面根、中栏与合成背景的纸纹',
        grades.off?.paper === 'off' && noTexture(grades.off?.root) && noTexture(grades.off?.column) &&
          !texture(grades.off?.before.image),
        JSON.stringify({ root: grades.off?.root, column: grades.off?.column, before: grades.off?.before })))
      checks.push(check('纸感强度 50% 与 150% 通过交叉淡出缩放，100% 回到原纹理',
        read.paperDefault?.paperStrength === null && read.paperDefault?.root === read.factory?.root &&
          read.paperLow?.paperStrength === 'low' && read.paperLow?.paperFade === '50.0000%' &&
          read.paperLow?.root?.includes('cross-fade') === true &&
          read.paperHigh?.paperStrength === 'high' && read.paperHigh?.paperFade === '0.0000%' &&
          read.paperHigh?.root?.includes('cross-fade') === true && read.paperHigh?.root !== read.factory?.root &&
          read.paperRestored?.paperStrength === null && read.paperRestored?.root === read.factory?.root,
        JSON.stringify({ low: read.paperLow?.paperFade, high: read.paperHigh?.paperFade, default: read.paperDefault?.paperStrength })))
      const overWallpaper = (reading) => reading?.layerBehindShell === true && texture(reading.root) &&
        noTexture(reading.column) && !reading.before.drawn
      checks.push(check('浅色静态壁纸上纸纹只在页面根绘制，树影位于内容下方',
        read.overWallpaper?.shown === true && overWallpaper(read.overWallpaper),
        JSON.stringify(read.overWallpaper)))
      checks.push(check('深色静态壁纸上使用深色纸纹，树影位于内容下方',
        read.overWallpaperDark?.dark === true && read.overWallpaperDark.shown && overWallpaper(read.overWallpaperDark) &&
          read.overWallpaperDark.root === read.factoryDark?.root,
        JSON.stringify(read.overWallpaperDark)))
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

module.exports = { paperSunlightScenario, readSurface, pickPaper, setSunlight, pickMotion, openAppearance, SKIN }
