#!/usr/bin/env node
/** Local albums on the real host, in a home separate from the reader and the other scenarios (D66). */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { dismissOverlays, waitForSkin } = require('./dsh-web.cjs')
const { PNG_BASE64, uploadPng } = require('./media-fixture.cjs')
const { SETTINGS_PAGE } = require('./settings-route.cjs')
const { waitFor } = require('./wallpaper-routes.cjs')
const { wallpaperRow, pressSource, pickBuiltin, readPage, statusOf, waitBare, waitSaved, waitShown, waitSource, SKIN } = require('./wallpaper.cjs')

const GALLERY = '/dsh-deepcraft/wallpaper/gallery'
const UPLOAD = '/dsh-deepcraft/wallpaper/file'
const AREA = '.dsh-deepcraft-settings-wallpaper-gallery'
const TILE = '.dsh-deepcraft-settings-wallpaper-gallery-item'
const GARDEN = '花园 相册'
const FIELD = '野径 #1'
const TREE = 'x+y (1).png'
const DAWN = '太阳 花.JPG'
const BUILTIN_ALBUM = 'Evergarden built-in'
const JOURNAL_ALBUM = 'Evergarden Journal'
const PREVIEW_ALBUM = 'Evergarden previews'
const EVERGARDEN_BUILTIN = 'evergarden:builtin:aurora-castle.jpg'
const EVERGARDEN_JOURNAL = 'evergarden:journal:late-desk-cat'
const PREVIEW_HASH = createHash('sha256').update('starmap preview').digest('hex')
const EVERGARDEN_PREVIEW = `evergarden:preview:${PREVIEW_HASH}`
const gardenTree = `${GARDEN}/${TREE}`
const fieldTree = `${FIELD}/${TREE}`
const dawn = `${GARDEN}/${DAWN}`

/** Real JPEGs exercise the upper-case extension. The two trees have identical names in separate albums. */
async function plantGallery(page, home) {
  const [original, thumbnail] = await page.evaluate(() => [64, 8].map(size => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const context = canvas.getContext('2d')
    context.fillStyle = 'gold'
    context.fillRect(0, 0, size, size)
    return canvas.toDataURL('image/jpeg').split(',')[1]
  }))
  const root = path.join(home, 'dsh-deepcraft', 'wallpapers')
  const small = Buffer.from(PNG_BASE64, 'base64')
  const large = fs.readFileSync(path.join(__dirname, 'smoke', 'fixtures', 'skin-64.png'))
  const write = (name, bytes) => {
    const file = path.join(root, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, bytes)
    return file
  }
  write(dawn, Buffer.from(original, 'base64'))
  write(`${GARDEN}/thumbnails/${DAWN}`, Buffer.from(thumbnail, 'base64'))
  write(gardenTree, small)
  const tree = write(fieldTree, large)
  write(`${FIELD}/thumbnails/${TREE}`, small)
  write(`${FIELD}/notes.txt`, 'album notes')
  write(`${FIELD}/bird.mp4`, Buffer.from('ftypisom'))
  // The local Evergarden library sits in the reader's home, which the host
  // process inherits from its scratch profile (D93); nothing is under DSH_HOME.
  const evergarden = path.join(home, 'user', '.evergarden')
  const builtinDir = path.join(evergarden, 'builtin', 'items')
  const journalDir = path.join(evergarden, 'journal', 'items', 'late-desk-cat')
  fs.mkdirSync(builtinDir, { recursive: true })
  fs.mkdirSync(journalDir, { recursive: true })
  fs.writeFileSync(path.join(builtinDir, 'aurora-castle.jpg'), Buffer.from(original, 'base64'))
  fs.writeFileSync(path.join(builtinDir, 'notes.txt'), 'ignored')
  fs.writeFileSync(path.join(journalDir, 'preview.jpg'), Buffer.from(thumbnail, 'base64'))
  fs.writeFileSync(path.join(journalDir, 'evergarden.json'), JSON.stringify({ id: 'late-desk-cat', title: '赶稿', preview: 'preview.jpg' }))
  // A catalog-only issue's cached thumbnail stands in for an issue not yet
  // downloaded in Evergarden: Starlight / Starmap is the planet preview.
  const cache = path.join(home, 'user', 'evergarden-cache')
  const starlight = path.join(cache, 'journal', 'extra', 'starlight')
  const catalogDir = path.join(starlight, 'sources', 'journal-starlight', '_')
  const objectDir = path.join(starlight, 'objects', PREVIEW_HASH.slice(0, 2))
  fs.mkdirSync(catalogDir, { recursive: true })
  fs.mkdirSync(objectDir, { recursive: true })
  fs.writeFileSync(path.join(objectDir, PREVIEW_HASH), Buffer.from(original, 'base64'))
  fs.writeFileSync(path.join(catalogDir, 'catalog.json'), JSON.stringify({
    version: 1,
    source: { id: 'starlight', name: { en: 'Starlight', 'zh-Hans': '星辰记' } },
    items: [{
      id: 'evergarden-solar',
      title: { en: 'Starmap', 'zh-Hans': '星图' },
      thumb: { sha256: PREVIEW_HASH, type: 'image/jpeg' },
      kinds: ['scene'],
    }],
  }))
  return { tree, original, thumbnail, large }
}

const listing = page => page.evaluate(async route => (await fetch(route)).json(), GALLERY)
const bytesAt = async (page, src) => Buffer.from(await page.evaluate(async url => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Image returned HTTP ${response.status}`)
  return Array.from(new Uint8Array(await response.arrayBuffer()))
}, src))
const imageUrl = entry => `${GALLERY}?id=${encodeURIComponent(entry.id)}&v=${encodeURIComponent(entry.version)}`
const previewUrl = entry => `${GALLERY}?id=${encodeURIComponent(entry.id)}&thumbnail=1&v=${encodeURIComponent(entry.thumbnailVersion)}`
const waitTiles = (page, count) => waitFor(page, `${count} gallery tiles`, ({ selector, count }) =>
  document.querySelectorAll(selector).length === count, { selector: TILE, count })
const tile = (page, album, name) => page.locator(`${AREA} section[aria-label="${album}"]`).getByRole('button', { name, exact: true })
const active = page => page.locator(`${TILE}[aria-pressed="true"]`).evaluateAll(buttons =>
  buttons.map(button => `${button.closest('section').getAttribute('aria-label')}/${button.getAttribute('aria-label')}`))

/** During a cross-fade the previous picture already has the shown marker. Wait for the chosen URL. */
async function painted(page, entry) {
  await waitFor(page, `the original ${entry.id}`, url =>
    document.body.hasAttribute('data-dsh-deepcraft-wallpaper-shown') &&
    document.documentElement.style.getPropertyValue('--dsh-deepcraft-wallpaper-image') === `url("${url}")`, imageUrl(entry))
  return readPage(page)
}

async function closeSettings(page) {
  await waitSaved(page)
  await page.keyboard.press('Escape')
  await page.locator(SETTINGS_PAGE).waitFor({ state: 'hidden' })
}

function wallpaperGalleryScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    plugins: [],
    async beforeSend({ page, home }) {
      const select = async (label, source) => {
        await pressSource(page, label)
        await waitSource(page, source)
        await waitSaved(page)
      }
      const gallery = async count => {
        await select(SKIN.gallery, 'gallery')
        await waitTiles(page, count)
      }
      const refresh = async count => {
        await page.locator(`${AREA} .dsh-deepcraft-settings-wallpaper-gallery-bar button`).click()
        await waitTiles(page, count)
      }
      await gallery(0)
      const status = page.locator(`${AREA} [role="status"]`)
      await status.filter({ hasText: 'wallpapers/' }).waitFor()
      read.empty = await readPage(page)
      const files = await plantGallery(page, home)
      await refresh(6)
      read.list = await listing(page)
      const byId = new Map(read.list.map(entry => [entry.id, entry]))
      const sun = byId.get(dawn)
      const tree = byId.get(fieldTree)
      const evergardenBuiltin = byId.get(EVERGARDEN_BUILTIN)
      const evergardenJournal = byId.get(EVERGARDEN_JOURNAL)
      const evergardenPreview = byId.get(EVERGARDEN_PREVIEW)
      read.evergardenEntries = { builtin: evergardenBuiltin, journal: evergardenJournal, preview: evergardenPreview, serialized: JSON.stringify(read.list) }
      const flower = tile(page, GARDEN, '太阳 花')
      const other = tile(page, GARDEN, 'x+y (1)')
      const target = tile(page, FIELD, 'x+y (1)')
      read.previews = await Promise.all([flower, other, target].map(button => button.locator('img').getAttribute('src')))
      read.expected = [previewUrl(sun), imageUrl(byId.get(gardenTree)), previewUrl(tree)]
      read.small = (await bytesAt(page, read.previews[0])).equals(Buffer.from(files.thumbnail, 'base64'))
      await flower.click()
      read.dawn = await painted(page, sun)
      read.large = (await bytesAt(page, imageUrl(sun))).equals(Buffer.from(files.original, 'base64'))
      await closeSettings(page)
      await wallpaperRow(page)
      await waitTiles(page, 6)
      read.reopened = await active(page)
      await select(SKIN.off, 'off')
      await waitBare(page)
      read.off = await readPage(page)
      await gallery(6)
      read.returned = await painted(page, sun)
      await other.click()
      await painted(page, byId.get(gardenTree))
      await waitSaved(page)
      await target.click()
      read.tree = await painted(page, tree)
      read.treeBytes = (await bytesAt(page, imageUrl(tree))).equals(files.large)
      await closeSettings(page)

      // A new document has no in-memory preference or gallery. Only the host can restore the choice.
      await page.reload({ waitUntil: 'domcontentloaded' })
      await waitForSkin(page)
      await dismissOverlays(page)
      read.reloaded = await painted(page, tree)
      await wallpaperRow(page)
      await waitTiles(page, 6)
      read.selected = await active(page)
      read.beforeUpload = await statusOf(page)
      read.upload = await uploadPng(page, UPLOAD)
      await select(SKIN.custom, 'custom')
      await waitShown(page)
      read.custom = await readPage(page)
      const version = (await statusOf(page)).wallpaper.version
      read.customUrl = `${UPLOAD}?v=${encodeURIComponent(version)}`
      read.uploadBytes = (await bytesAt(page, read.customUrl)).equals(Buffer.from(PNG_BASE64, 'base64'))
      await pickBuiltin(page, SKIN.image)
      await waitSource(page, 'builtin')
      await waitSaved(page)
      await waitShown(page)
      read.builtin = await readPage(page)
      await gallery(6)
      read.back = await painted(page, tree)
      read.uploadKept = (await statusOf(page)).wallpaper?.version === version

      fs.unlinkSync(files.tree)
      await refresh(5)
      await waitBare(page)
      read.removed = { page: await readPage(page), gone: await target.count() === 0, message: await status.innerText() }
      await select(SKIN.off, 'off')
      await gallery(5)
      await status.filter({ hasText: /找不到|missing/i }).waitFor()
      read.missing = await readPage(page)
      fs.writeFileSync(files.tree, files.large)
      await refresh(6)
      const restored = (await listing(page)).find(entry => entry.id === fieldTree)
      read.restored = await painted(page, restored)
      read.restoredActive = await active(page)
      const builtinTile = tile(page, BUILTIN_ALBUM, 'Aurora Castle')
      const journalTile = tile(page, JOURNAL_ALBUM, '赶稿')
      read.evergardenTiles = [await builtinTile.count(), await journalTile.count()]
      await builtinTile.click()
      read.evergardenBuiltin = await painted(page, evergardenBuiltin)
      read.evergardenBuiltinBytes = (await bytesAt(page, imageUrl(evergardenBuiltin))).equals(Buffer.from(files.original, 'base64'))
      await journalTile.click()
      read.evergardenJournal = await painted(page, evergardenJournal)
      read.evergardenJournalBytes = (await bytesAt(page, imageUrl(evergardenJournal))).equals(Buffer.from(files.thumbnail, 'base64'))
      const previewTile = tile(page, PREVIEW_ALBUM, 'Starmap')
      read.previewTileCount = await previewTile.count()
      await previewTile.click()
      read.evergardenPreview = await painted(page, evergardenPreview)
      read.evergardenPreviewBytes = (await bytesAt(page, imageUrl(evergardenPreview))).equals(Buffer.from(files.original, 'base64'))
      await select(SKIN.off, 'off')
      await waitBare(page)
      await closeSettings(page)
    },
    async assert({ session }) {
      const bare = state => !state.shown && !state.layer && state.mount === null && state.image === ''
      const original = state => state.attribute === 'gallery' && state.mount === 'image' && state.shown &&
        state.painted.includes(state.image.slice(5, -2)) && !state.image.includes('thumbnail=')
      const oneTree = names => names.length === 1 && names[0] === `${FIELD}/x+y (1)`
      const problems = session.problems.filter(line => !line.includes('Failed to load resource'))
      return [
        check('空图库显示相册目录提示，画布保持原样', read.empty.attribute === 'gallery' && bare(read.empty), JSON.stringify(read.empty)),
        check('图库只列出相册原图，识别大写扩展名与同名文件', read.list.length === 6 &&
          read.list.some(entry => entry.id === dawn && entry.title === '太阳 花' && entry.type === 'image/jpeg') &&
          read.list.some(entry => entry.id === gardenTree && entry.thumbnailVersion === undefined) &&
          read.list.some(entry => entry.id === fieldTree && entry.album === FIELD), JSON.stringify(read.list)),
        check('本机 Evergarden 的内置图、园刊预览与已缓存目录预览自动进入本地图库，标题来自本地数据',
          read.evergardenEntries?.builtin?.album === BUILTIN_ALBUM && read.evergardenEntries.builtin.title === 'Aurora Castle' &&
            read.evergardenEntries.builtin.type === 'image/jpeg' && typeof read.evergardenEntries.builtin.version === 'string' &&
            read.evergardenEntries.journal?.album === JOURNAL_ALBUM && read.evergardenEntries.journal.title === '赶稿' &&
            read.evergardenEntries.journal.type === 'image/jpeg' && read.evergardenEntries.journal.thumbnailVersion === undefined &&
            read.evergardenEntries.preview?.album === PREVIEW_ALBUM && read.evergardenEntries.preview.title === 'Starmap' &&
            read.evergardenEntries.preview.type === 'image/jpeg' && read.evergardenEntries.preview.id === EVERGARDEN_PREVIEW &&
            !read.evergardenEntries.serialized.includes('.evergarden') && !read.evergardenEntries.serialized.includes('preview.jpg'),
          JSON.stringify(read.evergardenEntries)),
        check('预览按相册使用同名缩略图，缺少缩略图时使用原图，保留中文与特殊字符',
          read.small && read.previews.every((src, index) => src === read.expected[index]), JSON.stringify(read.previews)),
        check('选图后画布使用原图，重新进入设置后保留选中标记', original(read.dawn) && read.large &&
          read.reopened.length === 1 && read.reopened[0] === `${GARDEN}/太阳 花`, JSON.stringify(read.reopened)),
        check('关闭壁纸后重新选择图库，恢复之前的原图', bare(read.off) && original(read.returned), JSON.stringify(read.returned)),
        check('切换同名图片后绘制该相册自己的原图，刷新页面后仍然选中', original(read.tree) && read.treeBytes &&
          original(read.reloaded) && oneTree(read.selected), JSON.stringify(read.selected)),
        check('自定义来源独立保存并显示上传的文件', read.beforeUpload.wallpaper === null && read.upload.status === 200 &&
          read.custom.image.includes(read.customUrl) && read.uploadBytes, JSON.stringify(read.custom)),
        check('内置与图库各自显示所选图片，同时保留上传文件', read.builtin.image.includes('/dsh-deepcraft/assets/') &&
          original(read.back) && read.uploadKept, JSON.stringify(read.builtin)),
        check('移走原图后刷新，缩略图退出列表，重新进入图库仍提示缺失且画布清空',
          read.removed.gone && /找不到|missing/i.test(read.removed.message) && bare(read.removed.page) && bare(read.missing), JSON.stringify(read.removed)),
        check('放回原图后刷新，恢复同一相册中的选图', original(read.restored) && oneTree(read.restoredActive), JSON.stringify(read.restoredActive)),
        check('选择本机 Evergarden 内置图与园刊预览后直接读取原文件，画布显示对应图片',
          JSON.stringify(read.evergardenTiles) === '[1,1]' && original(read.evergardenBuiltin) && read.evergardenBuiltinBytes &&
            original(read.evergardenJournal) && read.evergardenJournalBytes,
          JSON.stringify({ tiles: read.evergardenTiles, builtin: read.evergardenBuiltin, journal: read.evergardenJournal, bytes: [read.evergardenBuiltinBytes, read.evergardenJournalBytes] })),
        check('未下载的 Starlight 星球预览从本地缓存进入相册，选中后作为静态壁纸显示',
          read.previewTileCount === 1 && original(read.evergardenPreview) && read.evergardenPreviewBytes,
          JSON.stringify({ tiles: read.previewTileCount, page: read.evergardenPreview, bytes: read.evergardenPreviewBytes })),
        check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { wallpaperGalleryScenario }
