#!/usr/bin/env node
/**
 * wallpaper.cjs — the reader's own wallpaper on the real host (D66, D84).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * The file goes through the host half's route, the way the settings page's
 * picker sends it, and the source is switched on by its own control: an image
 * paints into the document element's canvas background (theme/wallpaper.css),
 * the sidebar column must give up its fill, and the canvas veil must ride over
 * the image as the gradient's colour at the stored visibility.
 *
 * What the walk judges with it:
 *
 * - the removal's ordering. A DELETE is held at the route while the reader
 *   picks another source, so the source read mid-flight and the answer read
 *   after it are two readings of one page; a page closed and opened again
 *   sends a replacement over the same flight; and a refusal is answered by the
 *   route itself, so the file and the source staying put is the host's answer
 *   and not a page that never asked.
 * - the media's readiness. A video's bytes are held until the walk reads the
 *   page before the first frame — no marker, no veil — and a still taking the
 *   video's place is held the same way, with the canvas back to its ordinary
 *   paint until the bitmap arrives. A file that cannot decode leaves nothing.
 * - the palette preview and the paint's ownership. The host's palette card
 *   puts the video aside with a hover and brings it back when the pointer
 *   leaves, and the first frame and the error of the element left behind mark
 *   nothing; a paint still decoding while the reader's next file arrives
 *   settles into nothing when its decode finally fails.
 */
'use strict'
const { openSkinSettings } = require('./settings-route.cjs')
const { PNG_BASE64, uploadPng } = require('./media-fixture.cjs')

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
  dynamic: /^(动态|Dynamic)$/,
  image: /^(Dune Dawn)$/,
  video: /^(Cindy Window)$/,
  off: /^(关闭|Off)$/,
  remove: /^(移除|Remove)$/,
  filterTitle: /^(壁纸滤镜|Wallpaper filter)$/,
  filterWarm: /^(暖|Warm)$/,
  opacity: /^(表面不透明度|Surface opacity)$/,
  colours: /^(配色|Colours)$/,
  host: '.dsh-deepcraft-palette-card[data-palette="host"]',
}

/** The good file the picker sends, and one the host stores but no browser can decode. */
const GOOD_PNG = Buffer.from(PNG_BASE64, 'base64')
/** The same picture with trailing bytes: a second file with a version of its own, still decodable. */
const OTHER_PNG = Buffer.concat([GOOD_PNG, Buffer.alloc(64, 0x20)])
/** A PNG signature and nothing a decoder accepts after it. */
const BROKEN_PNG = Buffer.concat([GOOD_PNG.subarray(0, 8), Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0xff])])
/** An MP4 box tag the host's signature check takes, with nothing a decoder can play. */
const BROKEN_MP4 = Buffer.concat([Buffer.from([0x00, 0x00, 0x00, 0x20]), Buffer.from('ftypisom', 'latin1'), Buffer.alloc(64, 0x11)])

/** The settings row under one title, by the label the interface language gives it. */
const rowTitled = (page, title) => page.locator('.dsh-deepcraft-settings-row')
  .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: title }) }).first()

/** Open the Appearance tab and answer the wallpaper row's locator. */
async function wallpaperRow(page) {
  await openSkinSettings(page)
  await page.locator('.dsh-deepcraft-settings-tabs [role="tab"]').filter({ hasText: SKIN.appearance }).first().click()
  await page.waitForTimeout(400)
  return page.locator('.dsh-deepcraft-settings-row')
    .filter({ has: page.locator('.dsh-deepcraft-settings-row-title').filter({ hasText: SKIN.rowTitle }) }).first()
}

/** Press one of the wallpaper source's choices. */
async function pressSource(page, choice) {
  const row = await wallpaperRow(page)
  await row.getByRole('button', { name: choice }).click()
  await page.waitForTimeout(400)
}

/** Press the removal button of the file tile. */
async function pressRemove(page) {
  const row = await wallpaperRow(page)
  await row.getByRole('button', { name: SKIN.remove }).click()
}

/** Switch the source to the built-in set and press one tile by its name. */
async function pickBuiltin(page, name) {
  const row = await wallpaperRow(page)
  await row.getByRole('button', { name: SKIN.builtin }).click()
  await page.waitForTimeout(300)
  await page.locator('.dsh-deepcraft-settings-wallpaper-builtin-item').filter({ hasText: name }).first().click()
  await page.waitForTimeout(500)
}

/** One file sent through the tile's own picker, the way the reader's dialog sends it. */
async function pickFile(page, file) {
  await wallpaperRow(page)
  await page.locator('.dsh-deepcraft-settings-wallpaper-buttons input[type="file"]').setInputFiles(file)
  await page.waitForTimeout(600)
}

/**
 * One of the bundled scenes sent through the picker as the reader's own video:
 * the picker takes the bytes the built-in tiles carry, so the layer's request
 * for the new file is a URL of its own that the walk can hold.
 */
async function pickBundledVideo(page, asset) {
  await wallpaperRow(page)
  await page.evaluate(async (source) => {
    const bytes = await (await fetch(source)).blob()
    const input = document.querySelector('.dsh-deepcraft-settings-wallpaper-buttons input[type="file"]')
    const transfer = new DataTransfer()
    transfer.items.add(new File([bytes], 'wallpaper.mp4', { type: 'video/mp4' }))
    input.files = transfer.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, asset)
  await until(async () => (await page.evaluate(async (route) => (await fetch(route)).json(), ROUTES.status)).wallpaper?.video === true, 'the video file to land in the host half')
  await page.waitForTimeout(400)
}

/** The bundled video's address, read off the built-in row's own tile. */
async function bundledVideo(page) {
  await wallpaperRow(page)
  const tile = page.locator('.dsh-deepcraft-settings-wallpaper-builtin-item').filter({ hasText: SKIN.video }).first()
  return tile.locator('video').getAttribute('src')
}

/** What the page paints for the wallpaper and the shell it should stand down. */
const readPage = (page) => page.evaluate(() => {
  const html = document.documentElement
  const style = getComputedStyle(html)
  const column = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
  const root = document.querySelector('#root')
  const layer = document.querySelector('[data-dsh-deepcraft-wallpaper-layer]')
  const media = layer === null ? null : layer.firstElementChild
  const mask = getComputedStyle(document.body, '::after')
  return {
    attribute: document.body.getAttribute('data-dsh-deepcraft-wallpaper'),
    shown: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'),
    mount: html.getAttribute('data-dsh-deepcraft-wallpaper-mount'),
    media: document.body.getAttribute('data-dsh-deepcraft-wallpaper-media'),
    image: style.getPropertyValue('--dsh-deepcraft-wallpaper-image').trim(),
    painted: style.backgroundImage,
    veil: style.getPropertyValue('--dsh-deepcraft-wallpaper-veil').trim(),
    mask: mask.content === 'none' ? null : mask.backgroundColor,
    tag: media === null ? null : media.tagName.toLowerCase(),
    layer: layer !== null,
    tone: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-tone'),
    dynamic: document.body.hasAttribute('data-dsh-deepcraft-dynamic-wallpaper'),
    isolation: getComputedStyle(document.body).isolation,
    canvas: getComputedStyle(document.body).backgroundColor,
    columnFill: column === null ? null : getComputedStyle(column).backgroundColor,
    rootFill: root === null ? null : getComputedStyle(root).backgroundColor,
    factor: getComputedStyle(document.body).getPropertyValue('--dsh-deepcraft-background-opacity').trim(),
  }
})

/** The host half's answer about the file in place. */
const statusOf = (page) => page.evaluate(async (route) => (await fetch(route)).json(), ROUTES.status)

/** Wait until a Node-side condition holds, failing by name when it never does. */
async function until(condition, what, timeoutMs = 20000) {
  const started = Date.now()
  while (!(await condition())) {
    if (Date.now() - started > timeoutMs) throw new Error(`waited for ${what} and it never came`)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

/** One wait on the page, failing by the name of what it waited for. */
async function waitFor(page, what, inPage, arg) {
  try {
    await page.waitForFunction(inPage, arg, { timeout: 20000 })
  } catch (error) {
    throw new Error(`waited for ${what}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Hold the requests one route carries, answering each on demand: the request
 * reaches this process and waits for the walk, so the page's own state can be
 * read while the answer is in flight. A request the filter lets through is sent
 * on untouched.
 *
 * `release` lets the route through from then on and sends every request still
 * waiting: a media element asks again after the first answer — a second range,
 * a seek, a retry — and a request arriving while the walk is still holding
 * would otherwise wait forever.
 */
async function holdRoute(page, pattern, { method, when }) {
  const held = []
  let holding = true
  const handler = (route) => {
    const request = route.request()
    if (!holding || request.method() !== method || (when !== undefined && !when(request.url()))) return route.continue()
    held.push(route)
  }
  await page.route(pattern, handler)
  return {
    held,
    async open(at = 0) { await held[at].continue() },
    async fail(at = 0) { await held[at].abort() },
    async release() {
      holding = false
      for (const route of held.splice(0)) await route.continue().catch(() => undefined)
    },
    async stop() {
      await page.unroute(pattern, handler)
      for (const route of held.splice(0)) await route.continue().catch(() => undefined)
    },
  }
}

/** Wait until the page marks the standing media as showing. */
const waitShown = (page) => waitFor(page, 'the shown marker', () => document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'))

/** Wait until the page has taken the wallpaper's surfaces down entirely. */
const waitBare = (page) => waitFor(page, 'the surfaces to come down', () => !document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown')
  && document.body.getAttribute('data-dsh-deepcraft-wallpaper-mount') === null)

/** Wait until the source the document mirrors is the one asked for. */
const waitSource = (page, source) => waitFor(page, `the ${source} source`, (wanted) => document.body.getAttribute('data-dsh-deepcraft-wallpaper') === wanted, source)

function wallpaperScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    deadlineMs: 360000,
    async beforeSend({ page }) {
      try {
        // ---- the file, its status, and the source it turns on
        read.upload = await uploadPng(page, ROUTES.file)
        read.status = await statusOf(page)
        await pressSource(page, SKIN.custom)
        await waitShown(page)
        read.on = await readPage(page)
        await pressSource(page, SKIN.off)
        await waitSource(page, 'off')
        read.off = await readPage(page)
        // ---- one of the bundled scenes, through its own row
        await pickBuiltin(page, SKIN.image)
        await waitShown(page)
        read.builtin = await readPage(page)

        // ---- a DELETE held at the route, and the newer answer picked over it
        await pressSource(page, SKIN.custom)
        await waitShown(page)
        const deletes = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'DELETE' })
        await pressRemove(page)
        await until(() => deletes.held.length === 1, 'the DELETE to reach the file route')
        await page.waitForTimeout(400)
        read.held = { page: await readPage(page), file: await statusOf(page) }
        await pressSource(page, SKIN.builtin)
        await waitSource(page, 'builtin')
        await deletes.open(0)
        await until(async () => (await statusOf(page)).wallpaper === null, 'the held DELETE to settle')
        await page.waitForTimeout(600)
        read.pickedDuring = { page: await readPage(page), file: await statusOf(page) }
        await deletes.stop()

        // ---- the same flight across a page closed and opened again
        await uploadPng(page, ROUTES.file)
        await pressSource(page, SKIN.custom)
        await waitShown(page)
        const reopening = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'DELETE' })
        await pressRemove(page)
        await until(() => reopening.held.length === 1, 'the second DELETE to reach the file route')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(600)
        await pickFile(page, { name: 'replacement.png', mimeType: 'image/png', buffer: OTHER_PNG })
        const replaced = await statusOf(page)
        read.replacedDuring = { version: replaced.wallpaper?.version ?? null }
        await reopening.open(0)
        await until(async () => (await statusOf(page)).wallpaper === null, 'the second held DELETE to settle')
        await page.waitForTimeout(800)
        read.replacedDuring.file = await statusOf(page)
        read.replacedDuring.after = await readPage(page)
        await reopening.stop()

        // ---- a refusal answered by the route itself
        await uploadPng(page, ROUTES.file)
        await pressSource(page, SKIN.custom)
        await waitShown(page)
        const refusing = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'DELETE' })
        await pressRemove(page)
        await until(() => refusing.held.length === 1, 'the refused DELETE to reach the file route')
        await refusing.held[0].fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'refused by the lane' }) })
        await page.waitForTimeout(900)
        read.refused = {
          page: await readPage(page),
          file: await statusOf(page),
          reached: refusing.held.length,
          message: (await page.locator('.dsh-deepcraft-settings-wallpaper-error').allTextContents()).join(' ').trim(),
        }
        await refusing.stop()

        // ---- a file the host stores but no browser can decode
        await pickFile(page, { name: 'broken.png', mimeType: 'image/png', buffer: BROKEN_PNG })
        await waitBare(page)
        await page.waitForTimeout(600)
        read.broken = await readPage(page)
        await pickFile(page, { name: 'recovered.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await waitShown(page)
        read.recovered = await readPage(page)

        // ---- a video held before its first frame
        read.asset = await bundledVideo(page)
        read.canPlay = await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"') !== '')
        const bytes = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'GET' })
        await pickBundledVideo(page, read.asset)
        await waitFor(page, 'the video on the body layer', () => document.body.getAttribute('data-dsh-deepcraft-wallpaper-media') === 'video')
        await until(() => bytes.held.length > 0, 'the video bytes to reach the route')
        await page.waitForTimeout(400)
        read.videoWaiting = await readPage(page)
        await bytes.release()
        // The frame or the teardown, never a marker without one: a file the
        // element cannot play leaves the canvas its ordinary paint.
        await waitFor(page, 'the video frame or its teardown', () => {
          const body = document.body
          return body.hasAttribute('data-dsh-deepcraft-wallpaper-shown') || body.getAttribute('data-dsh-deepcraft-wallpaper-media') === null
        })
        await page.waitForTimeout(400)
        read.videoReady = await readPage(page)
        await bytes.stop()
        // The states below stand on a frame the element has shown; a file this
        // browser cannot play skips them and the reading above says so.
        if (read.videoReady.shown) {

        // ---- a still taking the video's place, held while it decodes
        const stills = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'GET' })
        await pickFile(page, { name: 'still.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await until(() => stills.held.length > 0, 'the still to reach the route')
        await page.waitForTimeout(400)
        read.stillWaiting = await readPage(page)
        await stills.release()
        await waitShown(page)
        await page.waitForTimeout(400)
        read.stillReady = await readPage(page)
        await stills.stop()

        // ---- the palette preview over a shown video, and the events it left behind
        await pickBundledVideo(page, read.asset)
        await waitShown(page)
        const slider = rowTitled(page, SKIN.opacity).locator('input[type="range"]')
        await slider.focus()
        for (let step = 0; step < 10; step++) await page.keyboard.press('ArrowLeft')
        await waitFor(page, 'the surface opacity at 50', () => document.body.getAttribute('data-dsh-deepcraft-background-opacity') === '50')
        // Every write the keys queued has to land before the preview: a
        // preference adopted under the pointer mirrors the stored palette back
        // over it, and the preview would end before it was read.
        await waitFor(page, 'every settings write to land', () => !document.body.hasAttribute('data-dsh-deepcraft-saving'))
        await page.waitForTimeout(400)
        read.beforePreview = await readPage(page)
        await page.evaluate(() => { window.__leftVideo = document.querySelector('[data-dsh-deepcraft-wallpaper-layer] video') })
        const hostCard = rowTitled(page, SKIN.colours).locator(SKIN.host)
        await hostCard.scrollIntoViewIfNeeded()
        await hostCard.hover()
        await page.waitForTimeout(200)
        read.preview = await readPage(page)
        // The element the layer took down is still decoding, and its own events
        // arrive now: neither the first frame nor the failure may mark anything.
        read.previewLate = await page.evaluate(() => {
          const element = window.__leftVideo
          const detached = element !== null && element !== undefined && !document.contains(element)
          if (detached) {
            element.dispatchEvent(new Event('loadeddata'))
            element.dispatchEvent(new Event('error'))
          }
          const column = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
          return {
            detached,
            media: document.body.getAttribute('data-dsh-deepcraft-wallpaper-media'),
            shown: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'),
            layer: document.querySelector('[data-dsh-deepcraft-wallpaper-layer]') !== null,
            fill: column === null ? null : getComputedStyle(column).backgroundColor,
          }
        })
        await page.mouse.move(4, 4)
        await waitShown(page)
        await page.waitForTimeout(500)
        read.restored = await readPage(page)
        }

        // ---- the video removed, and a video file nothing can decode
        await pressSource(page, SKIN.off)
        await waitBare(page)
        await page.waitForTimeout(400)
        read.videoRemoved = await readPage(page)
        await pickFile(page, { name: 'broken.mp4', mimeType: 'video/mp4', buffer: BROKEN_MP4 })
        await waitBare(page)
        await page.waitForTimeout(600)
        read.videoBroken = await readPage(page)

        // ---- the dynamic source picked over a removal still in flight
        await pickFile(page, { name: 'held.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await waitShown(page)
        const dynamic = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'DELETE' })
        await pressRemove(page)
        await until(() => dynamic.held.length === 1, 'the third DELETE to reach the file route')
        await pressSource(page, SKIN.dynamic)
        await waitSource(page, 'dynamic')
        await dynamic.open(0)
        await until(async () => (await statusOf(page)).wallpaper === null, 'the third held DELETE to settle')
        await page.waitForTimeout(600)
        read.dynamicDuring = { page: await readPage(page), file: await statusOf(page) }
        await dynamic.stop()

        // ---- a paint still decoding when the reader's next file arrives
        const paints = await holdRoute(page, '**/dsh-deepcraft/wallpaper/file*', { method: 'GET' })
        await pickFile(page, { name: 'first.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await until(() => paints.held.length === 1, 'the first paint to reach the route')
        await pickFile(page, { name: 'second.png', mimeType: 'image/png', buffer: OTHER_PNG })
        await until(() => paints.held.length === 2, 'the second paint to reach the route')
        read.movedSource = { held: paints.held.length, version: (await statusOf(page)).wallpaper?.version ?? null }
        await paints.open(1)
        await waitShown(page)
        await page.waitForTimeout(400)
        read.movedSource.before = await readPage(page)
        await paints.fail(0)
        await paints.release()
        await page.waitForTimeout(1000)
        read.movedSource.after = await readPage(page)
        await paints.stop()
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
      const transparent = (fill) => fill === 'rgba(0, 0, 0, 0)' || fill === 'transparent' || fill === null
      // The states after the video stand on a frame the element has shown; a
      // file this browser cannot play leaves nothing behind and the reading of
      // the element itself names it.
      const framed = read.videoReady?.shown === true && read.videoReady?.mask !== null
      const alphaOf = (fill) => {
        const srgb = /^color\(srgb\s+[\d.]+\s+[\d.]+\s+[\d.]+\s*\/\s*([\d.]+)\)$/.exec(fill ?? '')
        if (srgb !== null) return Number(srgb[1])
        const rgba = /^rgba\([^)]*,\s*([\d.]+)\)$/.exec(fill ?? '')
        return rgba === null ? 1 : Number(rgba[1])
      }
      return [
        check('文件按自己的类型存进宿主半边，状态里带类型与版本',
          read.upload.status === 200 && read.status?.wallpaper?.type === 'image/png' && typeof read.status?.wallpaper?.version === 'string',
          JSON.stringify({ upload: read.upload.status, status: read.status })),
        check('来源开到自定义后，画布底层画的是这份文件',
          read.on?.attribute === 'custom' && read.on?.mount === 'image' && (read.on?.image ?? '').includes(ROUTES.file) && (read.on?.painted ?? 'none') !== 'none',
          JSON.stringify(read.on)),
        check('壁纸在时侧栏列与页面根都让出填充，画布面纱盖在图上',
          transparent(read.on?.columnFill) && transparent(read.on?.rootFill) && (read.on?.painted ?? '').includes('linear-gradient') && read.on?.veil !== '' && read.on?.veil !== 'transparent',
          JSON.stringify({ columnFill: read.on?.columnFill, rootFill: read.on?.rootFill, painted: read.on?.painted, veil: read.on?.veil })),
        check('来源关掉后画布回到纯色',
          read.off?.attribute === 'off' && read.off?.mount === null && read.off?.shown === false, JSON.stringify(read.off)),
        check('内置壁纸走同一条画布底层，图来自随包附带的资产',
          read.builtin?.attribute === 'builtin' && read.builtin?.mount === 'image' && read.builtin?.shown === true &&
            /\/dsh-deepcraft\/assets\//.test(read.builtin?.image ?? ''),
          JSON.stringify(read.builtin)),
        // The DELETE is in flight here: the source and the file are both still there.
        check('移除的 DELETE 还在路上时，来源仍是自定义，文件也还在',
          read.held?.page?.attribute === 'custom' && read.held?.file?.wallpaper !== null && read.held.file.wallpaper !== undefined,
          JSON.stringify(read.held)),
        check('等待期间选择内置壁纸，删除落定后来源停在新选择上，文件已删除',
          read.pickedDuring?.page?.attribute === 'builtin' && read.pickedDuring?.page?.mount === 'image' &&
            read.pickedDuring?.page?.shown === true && read.pickedDuring?.file?.wallpaper === null,
          JSON.stringify(read.pickedDuring)),
        check('等待期间重新打开外观页并上传替换文件：删除落定后来源仍是自定义，文件是替换后的那一份',
          read.replacedDuring?.after?.attribute === 'custom' && read.replacedDuring?.after?.shown === true &&
            read.replacedDuring?.after?.mount === 'image' && (read.replacedDuring?.after?.image ?? '').includes(ROUTES.file) &&
            read.replacedDuring?.file?.wallpaper !== null,
          JSON.stringify({ after: read.replacedDuring?.after, file: read.replacedDuring?.file })),
        check('宿主的拒绝沿真实请求抵达：请求发出、拒绝回答、文件与来源都留在原处',
          read.refused?.reached === 1 && read.refused?.page?.attribute === 'custom' && read.refused?.page?.shown === true &&
            read.refused?.file?.wallpaper !== null && /refused by the lane/.test(read.refused?.message ?? ''),
          JSON.stringify(read.refused)),
        check('无法解码的文件不会让页面声称有壁纸：挂载、显示标记与色调都不立起',
          read.broken?.mount === null && read.broken?.shown === false && read.broken?.tone === false &&
            read.broken?.layer === false && read.broken?.media === null,
          JSON.stringify(read.broken)),
        check('换成可解码的文件后画面恢复',
          read.recovered?.mount === 'image' && read.recovered?.shown === true && read.recovered?.tone === true,
          JSON.stringify(read.recovered)),
        check('视频首帧之前不立显示标记与遮罩，画布仍是普通底色',
          read.videoWaiting?.media === 'video' && read.videoWaiting?.tag === 'video' &&
            read.videoWaiting?.shown === false && read.videoWaiting?.mask === null &&
            read.videoWaiting?.isolation === 'isolate' && read.videoWaiting?.mount === null,
          JSON.stringify(read.videoWaiting)),
        check('视频首帧到达后显示标记与遮罩一起立起',
          framed && read.videoReady?.media === 'video',
          JSON.stringify({ framed, canPlay: read.canPlay, ready: read.videoReady })),
        ...(framed
          ? [
            check('已显示的视频换成仍在解码的静态图时，画布回到普通外观',
              read.stillWaiting?.attribute === 'custom' && read.stillWaiting?.media === null && read.stillWaiting?.shown === false &&
                read.stillWaiting?.mount === null && read.stillWaiting?.layer === false && read.stillWaiting?.tone === false,
              JSON.stringify(read.stillWaiting)),
            check('静态图解码完成后挂载、显示标记与色调都由它立起',
              read.stillReady?.mount === 'image' && read.stillReady?.shown === true && read.stillReady?.layer === false &&
                read.stillReady?.media === null && read.stillReady?.tone === true,
              JSON.stringify(read.stillReady)),
            check('跟随宿主的悬停预览：壁纸收起，侧栏玻璃立即按表面不透明度缩放',
              read.preview?.attribute === 'custom' && read.preview?.media === null && read.preview?.shown === false &&
                read.preview?.layer === false && read.preview?.factor === '0.5' && Math.abs(alphaOf(read.preview?.columnFill) - 0.31) < 0.005,
              JSON.stringify({ preview: read.preview, alpha: alphaOf(read.preview?.columnFill) })),
            check('已摘除视频的迟到首帧与错误事件不标记任何东西',
              read.previewLate?.detached === true && read.previewLate?.media === null &&
                read.previewLate?.shown === false && read.previewLate?.layer === false &&
                Math.abs(alphaOf(read.previewLate?.fill) - 0.31) < 0.005,
              JSON.stringify(read.previewLate)),
            check('指针离开后视频回到页面，侧栏玻璃恢复壁纸态的让位',
              read.restored?.media === 'video' && read.restored?.shown === true && read.restored?.layer === true &&
                transparent(read.restored?.columnFill),
              JSON.stringify(read.restored)),
            ]
          : []),
        check('视频被移除后显示标记、遮罩与色调一并收起，画布回到普通外观',
          read.videoRemoved?.attribute === 'off' && read.videoRemoved?.media === null && read.videoRemoved?.shown === false &&
            read.videoRemoved?.layer === false && read.videoRemoved?.tone === false && read.videoRemoved?.mask === null,
          JSON.stringify(read.videoRemoved)),
        check('无法解码的视频不会留下遮罩与层：媒体标记、显示标记与色调都收起',
          read.videoBroken?.media === null && read.videoBroken?.shown === false && read.videoBroken?.layer === false &&
            read.videoBroken?.tone === false && read.videoBroken?.mask === null,
          JSON.stringify(read.videoBroken)),
        check('等待期间选择动态壁纸，删除落定后来源停在动态上，动态层仍在页面上',
          read.dynamicDuring?.page?.attribute === 'dynamic' && read.dynamicDuring?.page?.dynamic === true &&
            read.dynamicDuring?.file?.wallpaper === null,
          JSON.stringify(read.dynamicDuring)),
        check('前一次绘制仍在解码时读者的下一份文件到达：迟到的解码失败不清除新画面的挂载、标记与色调',
          read.movedSource?.held === 2 && read.movedSource?.after?.mount === 'image' && read.movedSource?.after?.shown === true &&
            read.movedSource?.after?.tone === true && (read.movedSource?.after?.image ?? '').includes(ROUTES.file),
          JSON.stringify(read.movedSource)),
        check('移除之后状态里没有壁纸', read.removed?.ok === true && read.removed?.wallpaper === null, JSON.stringify(read.removed)),
        check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { wallpaperScenario }
