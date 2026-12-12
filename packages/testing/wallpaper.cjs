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
 *   queues a replacement over the same flight. A refused file operation and a
 *   stale source write are answered by the host itself — the write refused
 *   behind a removal already answered, so the close it was ahead of still
 *   lands.
 * - the media's readiness. A video's bytes are held until the walk reads the
 *   page before the first frame — no marker, no veil — and a still taking the
 *   video's place is held the same way, with the canvas back to its ordinary
 *   paint until the bitmap arrives. A file that cannot decode leaves nothing.
 * - the palette preview and the paint's ownership. The host's palette card
 *   puts the video aside with a hover. A request interrupted during that
 *   preview can play again afterward, and the restored video's layer reads
 *   where it stands against the tone layer over it. A stale or failed status
 *   read never paints a file the host no longer holds: the tile says the read
 *   failed until a real write answers.
 */
'use strict'
const { openSkinSettings, SETTINGS_PAGE } = require('./settings-route.cjs')
const { PNG_BASE64, uploadPng } = require('./media-fixture.cjs')
const { builtinAssetPath, holdRoute, isSourceWrite, putFile, requestVersion, sendStaleWrite, until, versionIs, waitFor, waitResponse, withOpenWallpaperVideo, withWallpaperDeletionFault } = require('./wallpaper-routes.cjs')

/** The routes under test (packages/contracts/src/routes.ts). */
const ROUTES = { status: '/dsh-deepcraft/wallpaper', file: '/dsh-deepcraft/wallpaper/file', mutate: '/api/settings/mutate' }

/** The settings page's own labels, in either interface language. */
const SKIN = {
  appearance: /^(外观|Appearance)$/, rowTitle: /^(壁纸|Wallpaper)$/,
  custom: /^(自定义|Custom)$/, builtin: /^(内置|Built-in)$/, dynamic: /^(动态|Dynamic)$/,
  gallery: /^(本地图库|Local gallery)$/,
  image: /^(Dune Dawn)$/, video: /^(Cindy Window)$/,
  off: /^(关闭|Off)$/, remove: /^(移除|Remove)$/,
  vignette: /^(壁纸暗角|Wallpaper vignette)$/, grain: /^(壁纸颗粒|Wallpaper grain)$/,
  accent: /^(壁纸取色|Wallpaper accent)$/, opacity: /^(表面不透明度|Surface opacity)$/,
  colours: /^(配色|Colours)$/, host: '.dsh-deepcraft-palette-card[data-palette="host"]',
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
  return rowTitled(page, SKIN.rowTitle)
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
  const previous = (await statusOf(page)).wallpaper?.version
  await page.evaluate(async (source) => {
    const bytes = await (await fetch(source)).blob()
    const input = document.querySelector('.dsh-deepcraft-settings-wallpaper-buttons input[type="file"]')
    const transfer = new DataTransfer()
    transfer.items.add(new File([bytes], 'wallpaper.mp4', { type: 'video/mp4' }))
    input.files = transfer.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, asset)
  let version
  await until(async () => {
    const file = (await statusOf(page)).wallpaper
    if (file?.video !== true || file.version === previous) return false
    version = file.version
    return true
  }, 'the new video file to land in the host half')
  return version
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
  const body = getComputedStyle(document.body)
  const column = document.querySelector('[data-dsh-deepcraft-part~="sidebar-column"]')
  const root = document.querySelector('#root')
  const layer = document.querySelector('[data-dsh-deepcraft-wallpaper-layer]')
  const media = layer === null ? null : layer.firstElementChild
  const mask = getComputedStyle(document.body, '::after')
  const toneLayer = document.querySelector('div[data-dsh-deepcraft-wallpaper-tone]')
  return {
    toneLayer: toneLayer !== null,
    order: layer === null || toneLayer === null
      ? null
      : (layer.compareDocumentPosition(toneLayer) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    attribute: document.body.getAttribute('data-dsh-deepcraft-wallpaper'),
    shown: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'),
    mount: html.getAttribute('data-dsh-deepcraft-wallpaper-mount'),
    media: document.body.getAttribute('data-dsh-deepcraft-wallpaper-media'),
    image: style.getPropertyValue('--dsh-deepcraft-wallpaper-image').trim(),
    painted: style.backgroundImage, veil: style.getPropertyValue('--dsh-deepcraft-wallpaper-veil').trim(),
    mask: mask.content === 'none' ? null : mask.backgroundColor,
    tag: media === null ? null : media.tagName.toLowerCase(),
    layer: layer !== null, tone: document.body.hasAttribute('data-dsh-deepcraft-wallpaper-tone'),
    accent: style.getPropertyValue('--dsh-deepcraft-wallpaper-accent').trim(),
    vignette: body.getPropertyValue('--dsh-deepcraft-wallpaper-vignette').trim(),
    grain: body.getPropertyValue('--dsh-deepcraft-wallpaper-grain').trim(),
    dynamic: document.body.hasAttribute('data-dsh-deepcraft-dynamic-wallpaper'),
    canvas: body.backgroundColor,
    columnFill: column === null ? null : getComputedStyle(column).backgroundColor,
    rootFill: root === null ? null : getComputedStyle(root).backgroundColor,
    factor: body.getPropertyValue('--dsh-deepcraft-background-opacity').trim(),
  }
})

/** The host half's answer about the file in place. */
const statusOf = (page) => page.evaluate(async (route) => (await fetch(route)).json(), ROUTES.status)

/** Wait until the page marks the standing media as showing. */
const waitShown = (page) => waitFor(page, 'the shown marker', () => document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown'))

/** Wait until the page has taken the wallpaper's surfaces down entirely. */
const waitBare = (page) => waitFor(page, 'the surfaces to come down', () => !document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown')
  && !document.documentElement.hasAttribute('data-dsh-deepcraft-wallpaper-mount'))

/** Wait until the source the document mirrors is the one asked for. */
const waitSource = (page, source) => waitFor(page, `the ${source} source`, (wanted) => document.body.getAttribute('data-dsh-deepcraft-wallpaper') === wanted, source)

const waitSaved = (page) => waitFor(page, 'the settings writes to settle', () => !document.body.hasAttribute('data-dsh-deepcraft-saving'))

const waitPicture = (page, version) => waitFor(page, `the stored image ${version} to paint`, (query) => {
  const ground = document.documentElement
  return ground.getAttribute('data-dsh-deepcraft-wallpaper-mount') === 'image' &&
    ground.style.getPropertyValue('--dsh-deepcraft-wallpaper-image').includes(query)
}, `?v=${encodeURIComponent(version)}`)

function wallpaperScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    deadlineMs: 360000,
    async beforeSend({ page, home }) {
      const stops = new Set()
      const hold = (path, options) => holdRoute(page, path, options, stops)
      const holdFile = (method) => hold(ROUTES.file, { method })
      let walkError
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

        // ---- Custom re-entered while its status reads fly out of order. The
        // first read is answered with a response captured before the file
        // changed, so what reaches the page is genuinely stale; the second
        // read fails on the way. Neither may paint, the failed one leaves the
        // canvas bare with the tile saying so, and the built-in picture's
        // decode — a real flight, since routing turns the cache off — must not
        // take over when it settles late either.
        const assetPath = builtinAssetPath(read.builtin.image)
        if (assetPath === null) throw new Error(`the built-in paint carried no asset address: ${read.builtin.image}`)
        const assetBytes = await hold(assetPath, { method: 'GET' })
        const status = await hold(ROUTES.status, { method: 'GET', when: request => new URL(request.url()).pathname === ROUTES.status })
        await pressSource(page, SKIN.custom)
        await waitSource(page, 'custom')
        await until(() => status.held.length > 0, 'the custom wallpaper status request')
        read.customWaiting = await readPage(page)
        const firstStatus = status.held[0]
        // Captured before the file changes below: what this flight answers is
        // genuinely what the host held when the entry was first made.
        const staleResponse = await firstStatus.fetch()
        await pressSource(page, SKIN.builtin)
        await waitSource(page, 'builtin')
        // The re-entry's own decode is a real flight: routing the walk carries
        // turns the cache off, so its request must reach the hold before the
        // source leaves for Custom again.
        await until(() => assetBytes.held.length > 0, 'the built-in decode to reach the asset route')
        await pressSource(page, SKIN.custom)
        await waitSource(page, 'custom')
        await until(() => status.held.length > 1, 'a fresh status request after leaving and re-entering Custom')
        const secondStatus = status.held[1]
        read.customWaitingAgain = await readPage(page)
        const swapped = await putFile(page, ROUTES.file, 'image/png', OTHER_PNG)
        if (swapped === null) throw new Error('the file endpoint refused the mid-flight replacement')
        await status.answer(route => route.fulfill({ response: staleResponse }), route => route === firstStatus)
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        read.staleAnswered = await readPage(page)
        await status.answer(route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false}' }), route => route === secondStatus)
        await status.release()
        await status.stop()
        const tileError = page.locator('.dsh-deepcraft-settings-wallpaper-error[role="alert"]')
        await tileError.waitFor({ state: 'visible' })
        read.statusFailed = {
          message: (await tileError.textContent()).trim(),
          page: await readPage(page),
          file: await statusOf(page),
          // The preview of the file last confirmed keeps standing while the
          // read cannot answer: the host's swap never reaches the tile.
          preview: await page.evaluate(() => new URL(document.querySelector('.dsh-deepcraft-settings-wallpaper-preview img')?.src ?? '', location.href)
            .searchParams.get('v')),
        }
        // Nothing the entry lost may be repainted by an unrelated preference
        // settling while the tile is still reporting the failure.
        await rowTitled(page, SKIN.vignette).locator('input[type="range"]').press('End')
        await waitSaved(page)
        read.statusFailedAfterPrefs = { error: await tileError.count(), page: await readPage(page) }
        // The built-in decode retires when the entry left Built-in; releasing
        // its bytes now lets it settle for real, and the frame after the same
        // resource loads in a probe is past its commit — nothing it wrote may
        // stand.
        await assetBytes.release()
        await assetBytes.stop()
        await page.evaluate((src) => {
          const probe = new Image()
          return new Promise((resolve) => {
            probe.onload = () => requestAnimationFrame(() => resolve(true))
            probe.onerror = () => resolve(false)
            probe.src = src
          })
        }, assetPath)
        read.retiredDecode = await readPage(page)
        // Back through Built-in into Custom for real: the fresh status read
        // answers the file the host actually holds, the tile's error goes
        // with it, and the decode it opens paints that same file.
        await pressSource(page, SKIN.builtin)
        await waitSource(page, 'builtin')
        await waitShown(page)
        await pressSource(page, SKIN.custom)
        await waitSource(page, 'custom')
        await waitPicture(page, swapped.version)
        await until(async () => !(await tileError.isVisible().catch(() => false)), 'the tile error to clear after the fresh status')
        read.restoredFile = { swapped: swapped.version, page: await readPage(page) }

        // ---- ordinary removal changes the source only when the file is gone
        const deletes = await holdFile('DELETE')
        await pressRemove(page)
        await until(() => deletes.held.length === 1, 'the DELETE to reach the file route')
        read.held = { page: await readPage(page), file: await statusOf(page) }
        await deletes.release()
        await waitSource(page, 'off')
        await waitSaved(page)
        read.deletedAlone = { page: await readPage(page), file: await statusOf(page) }
        await deletes.stop()

        const chooseDuringDelete = async (choice, source) => {
          const file = await holdFile('DELETE')
          const selection = await hold(ROUTES.mutate, { method: 'POST', when: isSourceWrite })
          await pressRemove(page)
          await until(() => file.held.length === 1, `the DELETE before choosing ${source}`)
          await pressSource(page, choice)
          await until(() => selection.held.length === 1, `the ${source} write to reach the host`)
          await file.release()
          await until(async () => (await statusOf(page)).wallpaper === null, `the DELETE to finish while choosing ${source}`)
          await selection.release()
          await waitSource(page, source)
          await waitSaved(page)
          const marker = source === 'dynamic' ? 'data-dsh-deepcraft-dynamic-wallpaper' : 'data-dsh-deepcraft-wallpaper-shown'
          await page.locator(`body[${marker}]`).waitFor({ state: 'attached' })
          const result = { page: await readPage(page), file: await statusOf(page) }
          await selection.stop()
          await file.stop()
          return result
        }

        await uploadPng(page, ROUTES.file)
        await pressSource(page, SKIN.custom)
        await waitShown(page)
        read.pickedDuring = await chooseDuringDelete(SKIN.builtin, 'builtin')

        // ---- the same flight across a page closed and opened again
        await uploadPng(page, ROUTES.file)
        await pressSource(page, SKIN.custom)
        await waitShown(page)
        const originalVersion = (await statusOf(page)).wallpaper.version
        const reopening = await holdFile('DELETE')
        await pressRemove(page)
        await until(() => reopening.held.length === 1, 'the second DELETE to reach the file route')
        await page.keyboard.press('Escape')
        await page.locator(SETTINGS_PAGE).waitFor({ state: 'hidden' })
        const replacement = await page.request.get(new URL(assetPath, page.url()).href)
        if (!replacement.ok()) throw new Error(`the bundled WebP returned HTTP ${replacement.status()}`)
        await pickFile(page, { name: 'replacement.webp', mimeType: 'image/webp', buffer: await replacement.body() })
        const whileHeld = (await statusOf(page)).wallpaper?.version
        await reopening.release()
        let replacementVersion
        await until(async () => {
          replacementVersion = (await statusOf(page)).wallpaper?.version
          return replacementVersion !== undefined && replacementVersion !== originalVersion
        }, 'the queued replacement to reach the host')
        await waitPicture(page, replacementVersion)
        read.replacedDuring = { originalVersion, whileHeld, replacementVersion, page: await readPage(page) }
        await reopening.stop()

        read.refused = await withWallpaperDeletionFault(home, async () => {
          const [rejection] = await Promise.all([waitResponse(page, ROUTES.file, 'DELETE'), pressRemove(page)])
          if (rejection.status() !== 500) throw new Error(`the host answered the blocked deletion with HTTP ${rejection.status()}`)
          const { error } = await rejection.json()
          const fileError = page.locator('.dsh-deepcraft-settings-wallpaper-error')
          await fileError.waitFor({ state: 'visible' })
          return {
            page: await readPage(page),
            version: (await statusOf(page)).wallpaper?.version,
            status: rejection.status(),
            showedReason: typeof error === 'string' && error !== '' && (await fileError.textContent()).includes(error),
          }
        })

        // ---- a removal pressed while its source write is still in flight:
        // the DELETE does not wait for the write, but the source's close does.
        // The flight is answered with a stale revision only after the file is
        // gone, so the host's own conflict is what rejects it — the removal's
        // continuation waited on exactly that write and still closes the source.
        const removal = await holdFile('DELETE')
        const heldWrite = await hold(ROUTES.mutate, { method: 'POST', when: isSourceWrite })
        await pressSource(page, SKIN.builtin)
        await until(() => heldWrite.held.length === 1, 'the built-in write to reach the settings endpoint')
        await pressRemove(page)
        await until(() => removal.held.length === 1, 'the DELETE behind the held write')
        read.removeBehindWrite = { page: await readPage(page), file: await statusOf(page) }
        await removal.release()
        await until(async () => (await statusOf(page)).wallpaper === null, 'the DELETE to finish behind the held write')
        const [conflict] = await Promise.all([
          waitResponse(page, ROUTES.mutate, 'POST'),
          heldWrite.answer(sendStaleWrite),
        ])
        // The removal's own close write is still to come; the hold lets it
        // through untouched so the host orders the two writes itself.
        await heldWrite.release()
        await waitSource(page, 'off')
        await waitSaved(page)
        await waitBare(page)
        read.removalBehindWrite = { conflict: await conflict.text(), page: await readPage(page), file: await statusOf(page) }
        await removal.stop()
        await heldWrite.stop()

        // ---- a file the host stores but no browser can decode: the decode
        // answers nothing visible, so its settle is read off the bytes' own
        // flight — the error commit is one microtask past the load ending,
        // and the frame after the response finished is beyond it.
        const pickingBroken = pickFile(page, { name: 'broken.png', mimeType: 'image/png', buffer: BROKEN_PNG })
        let brokenVersion
        await until(async () => {
          brokenVersion = (await statusOf(page)).wallpaper?.version
          return brokenVersion !== undefined
        }, 'the broken file to land in the host half')
        // The decode's own flight cannot have finished before the PUT that
        // brought the file in, so the listener still stands ahead of it.
        const brokenBytes = page.waitForEvent('requestfinished', { predicate: request => requestVersion(request) === brokenVersion, timeout: 20000 })
        await pickingBroken
        await brokenBytes
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        read.broken = await readPage(page)
        await pickFile(page, { name: 'recovered.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await waitShown(page)
        await waitFor(page, 'the accent from the decoded image', () => document.documentElement.style.getPropertyValue('--dsh-deepcraft-wallpaper-accent') !== '')
        read.recovered = await readPage(page)

        // ---- a video held before its first frame
        read.asset = await bundledVideo(page)
        read.canPlay = await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"') !== '')
        const bytes = await holdFile('GET')
        await pickBundledVideo(page, read.asset)
        await page.locator('[data-dsh-deepcraft-wallpaper-layer] video').waitFor({ state: 'attached' })
        await until(() => bytes.held.length > 0, 'the video bytes to reach the route')
        read.videoWaiting = await readPage(page)
        await bytes.release()
        // The frame or the teardown, never a marker without one: a file the
        // element cannot play leaves the canvas its ordinary paint.
        await waitFor(page, 'the video frame or its teardown', () => {
          const body = document.body
          return body.hasAttribute('data-dsh-deepcraft-wallpaper-shown') || !body.querySelector('[data-dsh-deepcraft-wallpaper-layer] video')
        })
        read.videoReady = await readPage(page)
        await bytes.stop()
        // The states below stand on a frame the element has shown; a file this
        // browser cannot play skips them and the reading above says so.
        if (read.videoReady.shown) {

        // ---- a still taking the video's place, held while it decodes
        const stills = await holdFile('GET')
        await pickFile(page, { name: 'still.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await until(() => stills.held.length > 0, 'the still to reach the route')
        read.stillWaiting = await readPage(page)
        const vignette = rowTitled(page, SKIN.vignette).locator('input[type="range"]')
        const grain = rowTitled(page, SKIN.grain).locator('input[type="range"]')
        const accent = rowTitled(page, SKIN.accent).getByRole('switch')
        await vignette.press('End')
        await grain.press('End')
        await accent.click()
        await waitSaved(page)
        read.stillPrefs = { vignette: await vignette.inputValue(), grain: await grain.inputValue(), accent: await accent.getAttribute('aria-checked') }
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
        await waitSaved(page)
        await page.waitForTimeout(400)
        const playing = await page.locator('[data-dsh-deepcraft-wallpaper-layer] video').elementHandle()
        const hostCard = rowTitled(page, SKIN.colours).locator(SKIN.host)
        await hostCard.scrollIntoViewIfNeeded()
        await hostCard.hover()
        await page.waitForTimeout(200)
        read.preview = await readPage(page)
        // The element the layer took down is still decoding, and its late
        // first frame arrives now: it may mark nothing, since nothing stands
        // behind the previewed shell. The error half of the same lateness is
        // exercised over the healthy restore below, where recovery belongs.
        const detached = await playing.evaluate(element => !document.contains(element))
        await playing.evaluate(element => element.dispatchEvent(new Event('loadeddata')))
        read.previewLate = { detached, page: await readPage(page) }
        await page.mouse.move(4, 4)
        await waitShown(page)
        await page.waitForTimeout(500)
        read.restored = await readPage(page)
        // The element the preview put aside is the one back on the page, and
        // its layer reads before the tone layer over it: both sit at z-index
        // -1 on the body, so document order is the stacking the reader sees.
        // An error the same element delivers only now — late, over a healthy
        // frame — must not be the end of the wallpaper: the layer replays the
        // file with a fresh element whose frame marks the page again.
        read.restoredSameElement = await playing.evaluate(element =>
          document.querySelector('[data-dsh-deepcraft-wallpaper-layer] video') === element)
        await playing.evaluate(element => element.dispatchEvent(new Event('error')))
        read.replay = { version: (await statusOf(page)).wallpaper?.version }
        // A new element with a real frame on the same file: the one that
        // errored never decodes again, so a recovery is a replacement playing.
        await page.waitForFunction((retired) => {
          const layer = document.querySelector('[data-dsh-deepcraft-wallpaper-layer] video')
          return layer !== null && layer !== retired && layer.readyState >= 2 &&
            document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown')
        }, playing, { timeout: 20000 }).then(
          () => { read.replay.recovered = true },
          () => { read.replay.recovered = false },
        )
        await playing.dispose()
        read.replay.page = await readPage(page)

        // A request interrupted with the video out of view must be tried again.
        const interrupted = await holdFile('GET')
        const videoVersion = await pickBundledVideo(page, read.asset)
        const isVideoRequest = request => request.resourceType() === 'media' && requestVersion(request) === videoVersion
        const pendingVideo = page.locator(`[data-dsh-deepcraft-wallpaper-layer] video[src$="?v=${encodeURIComponent(videoVersion)}"]`)
        await pendingVideo.waitFor({ state: 'attached' })
        await until(() => interrupted.held.some(route => isVideoRequest(route.request())), 'the next video to ask for bytes')
        const waiting = await readPage(page)
        let failed = false
        const onFailed = (request) => { if (isVideoRequest(request)) failed = true }
        page.on('requestfailed', onFailed)
        try {
          await hostCard.hover()
          await waitFor(page, 'Follow the host to cover the video', () => document.body.getAttribute('data-dsh-deepcraft-palette') === 'host')
          await interrupted.answer(route => route.abort(), versionIs(videoVersion))
          await until(() => failed, 'the interrupted video request to fail')
          read.interruptedPreview = { failed, waiting, during: await readPage(page) }
          await interrupted.stop()
        } finally { page.off('requestfailed', onFailed) }
        await page.mouse.move(4, 4)
        await waitShown(page)
        read.interruptedPreview.after = await readPage(page)
        }

        // ---- the video removed, and a video file nothing can decode
        await pressSource(page, SKIN.off)
        await waitBare(page)
        read.videoRemoved = await readPage(page)
        const brokenVideo = await holdFile('GET')
        const [brokenUpload] = await withOpenWallpaperVideo(home, () => Promise.all([waitResponse(page, ROUTES.file, 'PUT'),
          pickFile(page, { name: 'broken.mp4', mimeType: 'video/mp4', buffer: BROKEN_MP4 })]))
        const { wallpaper: brokenState, error } = await brokenUpload.json()
        if (!brokenUpload.ok() || brokenState?.video !== true) throw new Error(`the broken video upload returned HTTP ${brokenUpload.status()} ${String(error ?? '').split(',')[0]}`)
        const decoding = page.locator(`[data-dsh-deepcraft-wallpaper-layer] video[src$="?v=${encodeURIComponent(brokenState.version)}"]`)
        await decoding.waitFor({ state: 'attached' })
        await until(() => brokenVideo.held.some(versionIs(brokenState.version)), 'the broken video to request bytes')
        await brokenVideo.release()
        await decoding.waitFor({ state: 'detached' })
        read.videoBroken = await readPage(page)
        await brokenVideo.stop()

        // ---- the dynamic source picked over a removal still in flight
        await pickFile(page, { name: 'held.png', mimeType: 'image/png', buffer: GOOD_PNG })
        await waitShown(page)
        read.dynamicDuring = await chooseDuringDelete(SKIN.dynamic, 'dynamic')

        // ---- a paint still decoding when the reader's next file arrives
        let openVersion
        const paints = await hold(ROUTES.file, { method: 'GET', when: request => requestVersion(request) !== openVersion })
        await pickFile(page, { name: 'first.png', mimeType: 'image/png', buffer: GOOD_PNG })
        const firstVersion = (await statusOf(page)).wallpaper.version
        await until(() => paints.held.some(versionIs(firstVersion)), 'the first picture to reach the route')
        await pickFile(page, { name: 'second.png', mimeType: 'image/png', buffer: OTHER_PNG })
        openVersion = (await statusOf(page)).wallpaper.version
        await until(() => paints.held.some(versionIs(openVersion)), 'the second picture to reach the route')
        await paints.answer(route => route.continue(), versionIs(openVersion))
        await waitPicture(page, openVersion)
        await paints.answer(route => route.abort(), versionIs(firstVersion))
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        read.movedSource = { firstVersion, version: openVersion, after: await readPage(page) }
        await paints.stop()
        await page.keyboard.press('Escape')
      } catch (error) {
        walkError = error
        throw error
      } finally {
        const stopped = await Promise.allSettled(Array.from(stops, stop => stop()))
        const cleanupErrors = stopped.filter(result => result.status === 'rejected').map(result => result.reason)
        try {
          read.removed = await page.evaluate(async ({ file, status }) => {
            const response = await fetch(file, { method: 'DELETE' })
            if (!response.ok) throw new Error(`cleanup DELETE returned HTTP ${response.status}`)
            return (await fetch(status)).json()
          }, ROUTES)
        } catch (error) {
          cleanupErrors.push(error)
        }
        if (cleanupErrors.length > 0) {
          const errors = walkError === undefined ? cleanupErrors : [walkError, ...cleanupErrors]
          throw new AggregateError(errors, errors.map(error => error.message).join('\n'))
        }
      }
    },
    async assert({ session }) {
      const statusReports = session.problems.filter(line => line === 'pageerror: HTTP 500')
      const problems = session.problems.filter(line => !line.includes('Failed to load resource') && line !== 'pageerror: HTTP 500')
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
      const bare = (page) => page?.mount === null && page?.shown === false && page?.tone === false && page?.layer === false
      const previewAlpha = (page) => page?.media === null && page?.shown === false && page?.layer === false && page?.tone === false &&
        Math.abs(alphaOf(page?.columnFill) - 0.31) < 0.005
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
          read.builtin?.attribute === 'builtin' && read.builtin?.mount === 'image' && read.builtin?.shown === true && /\/dsh-deepcraft\/assets\//.test(read.builtin?.image ?? ''),
          JSON.stringify(read.builtin)),
        check('进入自定义等待文件状态期间，内置画面与色调先收起',
          [read.customWaiting, read.customWaitingAgain].every(waiting => waiting.attribute === 'custom' && bare(waiting)),
          JSON.stringify({ first: read.customWaiting, second: read.customWaitingAgain })),
        check('乱序的陈旧状态答复到达后，画布仍不画宿主已换掉的内容',
          bare(read.staleAnswered), JSON.stringify(read.staleAnswered)),
        check('状态读取失败由瓦片报出，画布保持无壁纸，瓦片停在最后确认的文件而宿主已换新',
          /读取壁纸状态失败|Reading the wallpaper status failed/.test(read.statusFailed?.message ?? '') &&
            statusReports.length === 1 && bare(read.statusFailed?.page) &&
            read.statusFailed?.preview === read.status?.wallpaper?.version &&
            read.statusFailed?.preview !== read.restoredFile?.swapped &&
            read.statusFailed?.file?.wallpaper?.version === read.restoredFile?.swapped,
          JSON.stringify({ failed: read.statusFailed, original: read.status?.wallpaper?.version })),
        check('无关偏好落定后，失败的读取仍不让画布立起画面',
          read.statusFailedAfterPrefs?.error === 1 && bare(read.statusFailedAfterPrefs?.page), JSON.stringify(read.statusFailedAfterPrefs)),
        check('重进自定义时退役的内置解码迟到落定后，画布依然无画面',
          bare(read.retiredDecode), JSON.stringify(read.retiredDecode)),
        check('真实重读后错误消除，最终画的是中途换进的新文件',
          typeof read.restoredFile?.swapped === 'string' && read.restoredFile.swapped !== read.status?.wallpaper?.version &&
            (read.restoredFile?.page?.image ?? '').includes(`?v=${encodeURIComponent(read.restoredFile.swapped)}`) &&
            read.restoredFile?.page?.mount === 'image' && read.restoredFile?.page?.shown === true,
          JSON.stringify(read.restoredFile)),
        // The DELETE is in flight here: the source and the file are both still there.
        check('移除的 DELETE 还在路上时，来源仍是自定义，文件也还在',
          read.held?.page?.attribute === 'custom' && read.held?.file?.wallpaper != null, JSON.stringify(read.held)),
        check('单独删除自定义壁纸后，文件消失且来源关闭',
          read.deletedAlone.page.attribute === 'off' && read.deletedAlone.page.shown === false && read.deletedAlone.file.wallpaper === null,
          JSON.stringify(read.deletedAlone)),
        check('等待期间选择内置壁纸，删除落定后来源停在新选择上，文件已删除',
          read.pickedDuring?.page?.attribute === 'builtin' && read.pickedDuring?.page?.mount === 'image' &&
            read.pickedDuring?.page?.shown === true && read.pickedDuring?.file?.wallpaper === null,
          JSON.stringify(read.pickedDuring)),
        check('重新打开外观页后排队上传，删除完成后画面与宿主都使用新文件',
          read.replacedDuring.whileHeld === read.replacedDuring.originalVersion &&
            read.replacedDuring.replacementVersion !== read.replacedDuring.originalVersion &&
            read.replacedDuring.page.attribute === 'custom' && read.replacedDuring.page.shown === true &&
            (read.replacedDuring.page.image ?? '').includes(`?v=${encodeURIComponent(read.replacedDuring.replacementVersion)}`),
          JSON.stringify(read.replacedDuring)),
        check('宿主拒绝删除时，页面显示错误并保留原文件和来源',
          read.refused.status === 500 && read.refused.showedReason && read.refused.page.attribute === 'custom' &&
            read.refused.page.shown === true && read.refused.version === read.replacedDuring.replacementVersion,
          JSON.stringify(read.refused)),
        check('来源写入悬在空中时移除已按下：文件仍在，来源未变',
          read.removeBehindWrite?.page?.attribute === 'custom' && read.removeBehindWrite?.file?.wallpaper != null,
          JSON.stringify(read.removeBehindWrite)),
        check('写入被拒绝悬在删除之后，移除仍关闭来源：宿主冲突为证，文件与画面一并消失',
          /changed since it was read|SETTINGS_CONFLICT/i.test(read.removalBehindWrite?.conflict ?? '') &&
            read.removalBehindWrite?.page?.attribute === 'off' && bare(read.removalBehindWrite?.page) && read.removalBehindWrite?.file?.wallpaper === null,
          JSON.stringify(read.removalBehindWrite)),
        check('无法解码的文件不会让页面声称有壁纸：挂载、显示标记与色调都不立起',
          bare(read.broken) && read.broken?.media === null, JSON.stringify(read.broken)),
        check('换成可解码的文件后画面与取色恢复',
          read.recovered?.mount === 'image' && read.recovered?.shown === true && read.recovered?.tone === true && read.recovered?.accent !== '',
          JSON.stringify(read.recovered)),
        check('视频首帧到达前，页面尚未显示壁纸、色调、取色或遮罩',
          read.videoWaiting?.tag === 'video' && read.videoWaiting?.tone === false && read.videoWaiting?.accent === '' &&
            read.videoWaiting?.shown === false && read.videoWaiting?.mask === null && read.videoWaiting?.mount === null,
          JSON.stringify(read.videoWaiting)),
        check('视频首帧到达后显示标记与遮罩一起立起',
          framed && read.videoReady?.media === 'video',
          JSON.stringify({ framed, canPlay: read.canPlay, ready: read.videoReady })),
        ...(framed
          ? [
            check('已显示的视频换成仍在解码的静态图时，画布回到普通外观',
              read.stillWaiting?.attribute === 'custom' && bare(read.stillWaiting) && read.stillWaiting?.media === null, JSON.stringify(read.stillWaiting)),
            check('静态图解码完成后挂载、显示标记与色调都由它立起',
              read.stillReady?.mount === 'image' && read.stillReady?.shown === true && read.stillReady?.layer === false &&
                read.stillReady?.media === null && read.stillReady?.tone === true,
              JSON.stringify(read.stillReady)),
            check('静态图显示时采用解码期间更新的暗角、颗粒与取色设置',
              read.stillReady.vignette === read.stillPrefs.vignette && read.stillReady.grain === read.stillPrefs.grain &&
                read.stillPrefs.accent === 'false' && read.stillReady.accent === '',
              JSON.stringify({ prefs: read.stillPrefs, page: read.stillReady })),
            check('跟随宿主的悬停预览：壁纸收起，侧栏玻璃立即按表面不透明度缩放',
              read.preview?.attribute === 'custom' && read.preview?.factor === '0.5' && previewAlpha(read.preview),
              JSON.stringify({ preview: read.preview, alpha: alphaOf(read.preview?.columnFill) })),
            check('已摘除的视频收到迟到首帧时，宿主预览保持原样',
              read.previewLate.detached === true && previewAlpha(read.previewLate?.page), JSON.stringify(read.previewLate)),
            check('指针离开后同一视频元素回到页面，侧栏玻璃恢复壁纸态的让位，层先于其色调层',
              read.restored?.media === 'video' && read.restored?.shown === true && read.restored?.layer === true &&
                transparent(read.restored?.columnFill) && read.restoredSameElement === true &&
                read.restored?.toneLayer === true && read.restored?.order === true,
              JSON.stringify({ restored: read.restored, same: read.restoredSameElement })),
            check('恢复后的视频迟到报错后，同一文件由新元素重新出帧',
              read.replay?.recovered === true && read.replay?.page?.media === 'video' && read.replay?.page?.shown === true,
              JSON.stringify(read.replay)),
            check('在跟随宿主的预览中断开视频请求，退出预览后视频可以重新显示',
              read.interruptedPreview.failed === true && read.interruptedPreview.waiting.shown === false &&
                read.interruptedPreview.during.shown === false && read.interruptedPreview.during.tone === false &&
                read.interruptedPreview.after.shown === true &&
                read.interruptedPreview.after.media === 'video' && read.interruptedPreview.after.tone === true,
              JSON.stringify(read.interruptedPreview)),
            ]
          : []),
        check('视频被移除后显示标记、遮罩与色调一并收起，画布回到普通外观',
          read.videoRemoved?.attribute === 'off' && bare(read.videoRemoved) && read.videoRemoved?.media === null && read.videoRemoved?.mask === null,
          JSON.stringify(read.videoRemoved)),
        check('无法解码的视频不会留下遮罩与层：媒体标记、显示标记与色调都收起',
          read.videoBroken?.media === null && bare(read.videoBroken) && read.videoBroken?.mask === null, JSON.stringify(read.videoBroken)),
        check('等待期间选择动态壁纸，删除落定后来源停在动态上，动态层仍在页面上',
          read.dynamicDuring?.page?.attribute === 'dynamic' && read.dynamicDuring?.page?.dynamic === true &&
            read.dynamicDuring?.file?.wallpaper === null,
          JSON.stringify(read.dynamicDuring)),
        check('前一次绘制失败迟到时，新文件仍然显示并保有色调',
          read.movedSource.firstVersion !== read.movedSource.version && read.movedSource.after.mount === 'image' &&
            read.movedSource.after.shown === true && read.movedSource.after.tone === true &&
            (read.movedSource.after.image ?? '').includes(`?v=${encodeURIComponent(read.movedSource.version)}`),
          JSON.stringify(read.movedSource)),
        check('移除之后状态里没有壁纸', read.removed?.ok === true && read.removed?.wallpaper === null, JSON.stringify(read.removed)),
        check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { wallpaperScenario, wallpaperRow, pressSource, pickBuiltin, readPage, statusOf, waitBare, waitSaved, waitShown, waitSource, SKIN }
