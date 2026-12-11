#!/usr/bin/env node
/**
 * wallpaper.cjs — the reader's own wallpaper on the real host (D84).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * The file goes through the host half's route, the way the settings page's
 * picker sends it, and the source is switched on by its own control: an image
 * paints into the document element's canvas background (theme/wallpaper.css),
 * the sidebar column must give up its fill, and the canvas veil must ride over
 * the image as the gradient's colour at the stored visibility. Switching the
 * source off takes the canvas back to plain colour, and the file is removed
 * before the scenario ends so the home the next scenario boots on carries none.
 */
'use strict'
const { openSkinSettings } = require('./settings-route.cjs')
const { uploadPng } = require('./media-fixture.cjs')

/** The routes under test (packages/contracts/src/routes.ts). */
const ROUTES = {
  status: '/dsh-deepcraft/wallpaper',
  file: '/dsh-deepcraft/wallpaper/file',
}

/** The settings page's own labels, in either interface language. */
const SKIN = {
  appearance: /^(外观|Appearance)$/,
  rowTitle: /^(壁纸|Wallpaper)$/,
  custom: /^(自定义|Custom)$/,
  builtin: /^(内置|Built-in)$/,
  video: /^(Cindy Window)$/,
  off: /^(关闭|Off)$/,
}

/** Open the Appearance tab and answer the wallpaper row's locator. */
async function wallpaperRow(page) {
  await openSkinSettings(page)
  await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
  await page.waitForTimeout(400)
  return page.locator('.dsh-deepcraft-settings-row')
    .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: SKIN.rowTitle }) }).first()
}

/** Press one of the wallpaper source's three choices. */
async function pickSource(page, choice) {
  const row = await wallpaperRow(page)
  await row.getByRole('button', { name: choice }).click()
  await page.waitForTimeout(600)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
}

/** The settings row under one title, by the label the interface language gives it. */
const rowTitled = (page, title) => page.locator('.dsh-deepcraft-settings-row')
  .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: title }) }).first()

/** Switch the source to the built-in set and press one tile by its name. */
async function pickBuiltin(page, name) {
  const row = await wallpaperRow(page)
  await row.getByRole('button', { name: SKIN.builtin }).click()
  await page.waitForTimeout(400)
  await page.locator('.dsh-deepcraft-settings-wallpaper-builtin-item').filter({ hasText: name }).first().click()
  await page.waitForTimeout(600)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
}

/** What the page paints for the wallpaper and the shell it should stand down. */
const readPage = (page) => page.evaluate(() => {
  const html = document.documentElement
  const style = getComputedStyle(html)
  const column = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
  const root = document.querySelector('#root')
  const pane = document.querySelector('[data-pane="conversation"]')
  const sideRoot = document.querySelector('[data-dsh-deepcraft-part~="sidebar-root"]')
  const docked = document.querySelector('[data-dsh-deepcraft-part~="rightbar-column"] [data-dsh-deepcraft-part~="panel-guide"]')
  return {
    attribute: document.body.getAttribute('data-dsh-deepcraft-wallpaper'),
    shown: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'),
    mount: html.getAttribute('data-dsh-deepcraft-wallpaper-mount'),
    image: style.getPropertyValue('--dsh-deepcraft-wallpaper-image').trim(),
    // The veil rides the image as the html canvas's gradient layer.
    painted: style.backgroundImage,
    columnFill: column === null ? null : getComputedStyle(column).backgroundColor,
    // The skin's own canvas rules gate out under a wallpaper: an opaque fill
    rootFill: root === null ? null : getComputedStyle(root).backgroundColor,
    paneFill: pane === null ? null : getComputedStyle(pane).backgroundColor,
    sideRootFill: sideRoot === null ? null : getComputedStyle(sideRoot).backgroundColor,
    dockedFill: docked === null ? null : getComputedStyle(docked).backgroundColor,
    veil: style.getPropertyValue('--dsh-deepcraft-wallpaper-veil').trim(),
  }
})

function wallpaperScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    async beforeSend({ page }) {
      try {
        // The file route's writes are evidence in both orderings below, and a
        // patched-once fetch is the only witness that never lies about whether
        // a DELETE was issued at all: every delete is logged with its settle
        // time, and the failure half asks for its refusal through a flag on
        // the same patch rather than a second wrapper around it. The wrapper
        // adds one microtask to the route's answers, nothing more.
        await page.evaluate((route) => {
          const original = window.fetch.bind(window)
          window.__deepcraftFetchLog = { deletes: [], refuseNext: false }
          window.fetch = (input, init) => {
            if (init !== undefined && init.method === 'DELETE' && String(input).includes(route)) {
              const entry = { started: Date.now(), settled: null, refused: window.__deepcraftFetchLog.refuseNext }
              window.__deepcraftFetchLog.deletes.push(entry)
              if (entry.refused) {
                window.__deepcraftFetchLog.refuseNext = false
                entry.settled = Date.now()
                return Promise.resolve(new Response(JSON.stringify({ ok: false, error: 'read-only test refusal' }), { status: 403, headers: { 'content-type': 'application/json' } }))
              }
              return original(input, init).then((response) => {
                entry.settled = Date.now()
                return response
              }, (reason) => {
                entry.settled = Date.now()
                throw reason
              })
            }
            return original(input, init)
          }
        }, ROUTES.file)
        read.upload = await uploadPng(page, ROUTES.file)
        read.status = await page.evaluate(async (route) => (await fetch(route)).json(), ROUTES.status)
        await pickSource(page, SKIN.custom)
        await page.waitForFunction(() => document.documentElement.getAttribute('data-dsh-deepcraft-wallpaper-mount') === 'image', undefined, { timeout: 15000 }).catch(() => {})
        read.on = await readPage(page)
        await pickSource(page, SKIN.off)
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-wallpaper') === 'off', undefined, { timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(300)
        read.off = await readPage(page)
        // The remove button's own path: back to custom, then one press on
        // 移除 must delete the file first and turn the source off only after
        // the host half answers, or the page would say the wallpaper is off
        // while the file still sits in place. The ordering is read off the
        // fetch log and a mutation observer stamped in the page itself: a
        // source written off before the DELETE settles shows up as the two
        // times crossing, however fast either one moves.
        await pickSource(page, SKIN.custom)
        await page.evaluate(() => {
          new MutationObserver((records) => {
            if (window.__deepcraftOffAt !== undefined) return
            if (records.some((record) => document.body.getAttribute(record.attributeName) === 'off')) window.__deepcraftOffAt = Date.now()
          }).observe(document.body, { attributes: true, attributeFilter: ['data-dsh-deepcraft-wallpaper'] })
        })
        const removing = await wallpaperRow(page)
        await removing.getByRole('button', { name: /^(移除|Remove)$/ }).click()
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-wallpaper') === 'off', undefined, { timeout: 15000 }).catch(() => {})
        read.goneAfterRemove = await page.evaluate(async (route) => (await fetch(route)).json(), ROUTES.status)
        read.removeOrdering = await page.evaluate(() => ({
          offAt: window.__deepcraftOffAt ?? null,
          deletes: (window.__deepcraftFetchLog?.deletes ?? []).map((entry) => ({ started: entry.started, settled: entry.settled, refused: entry.refused })),
        }))
        await page.waitForTimeout(300)
        read.afterRemove = await readPage(page)
        // The failure half of the same ordering: a DELETE the route refuses
        // must leave the file and the source where they were. The refusal is
        // the page's own fetch answering for the one request — the host half's
        // route has no failure mode of its own to ask for — and the log the
        // patch keeps is the proof the DELETE was issued at all.
        await uploadPng(page, ROUTES.file)
        await pickSource(page, SKIN.custom)
        await page.waitForTimeout(400)
        await page.evaluate(() => {
          window.__deepcraftFetchLog.refuseNext = true
        })
        const refusing = await wallpaperRow(page)
        await refusing.getByRole('button', { name: /^(移除|Remove)$/ }).click()
        await page.waitForTimeout(1200)
        read.failedRemove = await page.evaluate(async (route) => ({
          source: document.body.getAttribute('data-dsh-deepcraft-wallpaper'),
          file: (await (await fetch(route)).json()).wallpaper,
          refusedDeletes: (window.__deepcraftFetchLog?.deletes ?? []).filter((entry) => entry.refused).length,
        }), ROUTES.status)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
        // A built-in video keeps the body's own layer: the html canvas stays
        // unmounted, and the body becomes the stacking context a negative-z
        // layer needs on the desktop compositor.
        await pickBuiltin(page, SKIN.video)
        await page.waitForFunction(() => document.querySelector('[data-dsh-deepcraft-wallpaper-layer] video') !== null, undefined, { timeout: 15000 }).catch(() => {})
        read.video = await page.evaluate(() => {
          const layer = document.querySelector('[data-dsh-deepcraft-wallpaper-layer]')
          const media = layer === null ? null : layer.firstElementChild
          const column = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
          const veil = getComputedStyle(document.body, '::after')
          return {
            attribute: document.body.getAttribute('data-dsh-deepcraft-wallpaper'),
            mediaAttr: document.body.getAttribute('data-dsh-deepcraft-wallpaper-media'),
            mount: document.documentElement.getAttribute('data-dsh-deepcraft-wallpaper-mount'),
            isolation: getComputedStyle(document.body).isolation,
            layer: layer !== null,
            tag: media === null ? null : media.tagName.toLowerCase(),
            columnFill: column === null ? null : getComputedStyle(column).backgroundColor,
            veil: veil.content === 'none' || veil.backgroundColor === 'rgba(0, 0, 0, 0)' ? null : veil.backgroundColor,
          }
        })
        // Follow the host with the video still mounted and the surface
        // opacity lowered: no wallpaper renders, so the shell answers as a
        // bare window — the rendered attribute is gone, the column stops
        // standing down, and the glass scaling reads the factor the same as
        // it does without any wallpaper choice at all.
        await wallpaperRow(page)
        const slider = rowTitled(page, /^(表面不透明度|Surface opacity)$/).locator('input[type="range"]')
        await slider.focus()
        for (let step = 0; step < 10; step++) await page.keyboard.press('ArrowLeft')
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-background-opacity') === '50', undefined, { timeout: 15000 }).catch(() => {})
        const paletteRow = rowTitled(page, /^(配色|Colours)$/)
        await paletteRow.locator('.dsh-deepcraft-palette-card[data-palette="host"]').click()
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-palette') === 'host', undefined, { timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(600)
        read.followHost = await page.evaluate(() => {
          const column = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
          return {
            shown: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'),
            mediaAttr: document.body.getAttribute('data-dsh-deepcraft-wallpaper-media'),
            layer: document.querySelector('[data-dsh-deepcraft-wallpaper-layer]') !== null,
            opacityFactor: getComputedStyle(document.body).getPropertyValue('--dsh-deepcraft-background-opacity').trim(),
            columnFill: column === null ? null : getComputedStyle(column).backgroundColor,
          }
        })
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
        // Back on the skin palette, with the source off and the opacity put
        // away, so the rest of the walk answers a factory-shaped page.
        await pickSource(page, SKIN.off)
        await wallpaperRow(page)
        const undoRow = rowTitled(page, /^(表面不透明度|Surface opacity)$/).locator('input[type="range"]')
        await undoRow.focus()
        for (let step = 0; step < 10; step++) await page.keyboard.press('ArrowRight')
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-background-opacity') === null, undefined, { timeout: 15000 }).catch(() => {})
        const undoPalette = rowTitled(page, /^(配色|Colours)$/)
        await undoPalette.locator('.dsh-deepcraft-palette-card[data-palette="evergarden"]').click()
        await page.waitForFunction(() => document.body.getAttribute('data-dsh-deepcraft-palette') === 'evergarden', undefined, { timeout: 15000 }).catch(() => {})
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      } finally {
        read.removed = await page.evaluate(async (route) => {
          await fetch(route, { method: 'DELETE' })
          return (await fetch('/dsh-deepcraft/wallpaper')).json()
        }, ROUTES.file)
      }
    },
    async assert({ session }) {
      const problems = session.problems.filter((line) => !/Failed to load resource/.test(line))
      return [
        check('文件按自己的类型存进宿主半边，状态里带类型与版本',
          read.upload.status === 200 && read.status?.wallpaper?.type === 'image/png' && typeof read.status?.wallpaper?.version === 'string',
          JSON.stringify({ upload: read.upload.status, status: read.status })),
        check('来源开到自定义后，画布底层画的是这份文件',
          read.on?.attribute === 'custom' && read.on?.mount === 'image' && (read.on?.image ?? '').includes(ROUTES.file) && (read.on?.painted ?? 'none') !== 'none',
          JSON.stringify(read.on)),
        check('壁纸在时侧栏列、页面根、会话面板与停靠面板都让出填充，画布面纱盖在图上',
          read.on?.columnFill === 'rgba(0, 0, 0, 0)' && (read.on?.rootFill === 'rgba(0, 0, 0, 0)' || read.on?.rootFill === 'transparent') && (read.on?.paneFill === 'rgba(0, 0, 0, 0)' || read.on?.paneFill === 'transparent' || read.on?.paneFill === null) && (read.on?.sideRootFill === 'rgba(0, 0, 0, 0)' || read.on?.sideRootFill === 'transparent' || read.on?.sideRootFill === null) && (read.on?.dockedFill === 'rgba(0, 0, 0, 0)' || read.on?.dockedFill === 'transparent' || read.on?.dockedFill === null) && (read.on?.painted ?? '').includes('linear-gradient') && read.on?.veil !== '' && read.on?.veil !== 'transparent',
          JSON.stringify({ columnFill: read.on?.columnFill, rootFill: read.on?.rootFill, paneFill: read.on?.paneFill, sideRootFill: read.on?.sideRootFill, dockedFill: read.on?.dockedFill, painted: read.on?.painted, veil: read.on?.veil })),
        check('内置视频仍走页面自己的视频层，画布不挂图像',
          read.video?.attribute === 'builtin' && read.video?.mediaAttr === 'video' && read.video?.mount === null && read.video?.layer === true && read.video?.tag === 'video',
          JSON.stringify(read.video)),
        check('视频层在叠层上下文里，侧栏让出填充，面纱盖在视频上',
          read.video?.isolation === 'isolate' && (read.video?.columnFill === 'rgba(0, 0, 0, 0)' || read.video?.columnFill === 'transparent') && read.video?.veil !== null,
          JSON.stringify({ isolation: read.video?.isolation, columnFill: read.video?.columnFill, veil: read.video?.veil })),
        check('跟随宿主时壁纸不再渲染：渲染标记、媒体标记与视频层都收起',
          read.followHost?.shown === false && read.followHost?.mediaAttr === null && read.followHost?.layer === false,
          JSON.stringify({ shown: read.followHost?.shown, media: read.followHost?.mediaAttr, layer: read.followHost?.layer })),
        check('跟随宿主时侧栏玻璃仍按表面不透明度缩放',
          (() => {
            const fill = read.followHost?.columnFill || ''
            const alpha = /\/\s*([\d.]+)\s*\)/.exec(fill)?.[1] ?? /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(fill)?.[1]
            return read.followHost?.opacityFactor === '0.5' && alpha !== undefined && Math.abs(Number(alpha) - 0.31) < 0.05
          })(),
          JSON.stringify({ factor: read.followHost?.opacityFactor, fill: read.followHost?.columnFill })),
        check('来源关掉后画布回到纯色', read.off?.attribute === 'off' && read.off?.mount === null && read.off?.shown === false, JSON.stringify(read.off)),
        check('移除按钮把来源一并关掉，画布不再按有壁纸处理', read.afterRemove?.attribute === 'off' && read.afterRemove?.mount === null, JSON.stringify(read.afterRemove)),
        check('移除按钮的动作一落定，宿主半边的文件就已经删除', read.goneAfterRemove?.ok === true && read.goneAfterRemove?.wallpaper === null, JSON.stringify(read.goneAfterRemove)),
        check('删除在来源关闭之前落定：DELETE 确曾发出，且其落定不晚于来源属性的关闭',
          (() => {
            const deletes = (read.removeOrdering?.deletes ?? []).filter((entry) => !entry.refused && entry.settled !== null)
            return deletes.length > 0 && read.removeOrdering?.offAt !== null && deletes.every((entry) => entry.settled <= read.removeOrdering.offAt)
          })(),
          JSON.stringify(read.removeOrdering)),
        check('删除被拒绝时文件与来源都留在原处，且拒绝的 DELETE 确曾发出',
          read.failedRemove?.source === 'custom' && read.failedRemove?.file !== null && read.failedRemove?.file !== undefined && (read.failedRemove?.refusedDeletes ?? 0) > 0, JSON.stringify(read.failedRemove)),
        check('移除之后状态里没有壁纸', read.removed?.ok === true && read.removed?.wallpaper === null, JSON.stringify(read.removed)),
        check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { wallpaperScenario }
