import * as React from 'react'
import {
  BACKGROUND_OPACITY_MAX,
  BACKGROUND_OPACITY_MIN,
  BACKGROUND_OPACITY_STEP,
  WALLPAPER_BLUR_MAX,
  WALLPAPER_BLUR_MIN,
  WALLPAPER_BLUR_STEP,
  WALLPAPER_BUILTIN,
  WALLPAPER_CUSTOM,
  WALLPAPER_DYNAMIC,
  WALLPAPER_OFF,
  WALLPAPER_GALLERY,
  WALLPAPER_SOURCES,
  WALLPAPER_GRAIN_MAX,
  WALLPAPER_GRAIN_MIN,
  WALLPAPER_GRAIN_STEP,
  WALLPAPER_VIGNETTE_MAX,
  WALLPAPER_VIGNETTE_MIN,
  WALLPAPER_VIGNETTE_STEP,
  WALLPAPER_VISIBILITY_MAX,
  WALLPAPER_VISIBILITY_MIN,
  WALLPAPER_VISIBILITY_STEP,
} from '@dsh-deepcraft/contracts/prefs'
import { BACKGROUND_OPACITY_ATTR, BACKGROUND_OPACITY_VAR } from '../../constants'
import { WALLPAPER_MAX_BYTES, WALLPAPER_TYPES } from '@dsh-deepcraft/contracts/wallpaper'
import { WALLPAPERS } from 'virtual:dsh-deepcraft/generated'
import {
  loadWallpaper,
  noteWallpaperAnswer,
  readWallpaper,
  readWallpaperAnswerCount,
  readWallpaperReadError,
  removeWallpaper,
  subscribeWallpaper,
  uploadWallpaper,
} from '../../shared/custom-wallpaper'
import { prefsWritesTail, readPrefs } from '../../core/prefs'
import { SEGMENTS_CLASS, SEGMENT_CLASS } from '../../shared/segment-control'
import { AmountControl } from '../../shared/amount-control'
import { loadGallery, readGallery, subscribeGallery } from './gallery'
import { featureCopy } from '../../core/i18n'
import COPY from './wallpaper.copy.json'
import type { SettingsRowView } from '../../core/feature'

/**
 * The Appearance tab's wallpaper controls (D72): the file picker under the
 * source row, and the amount sliders that follow it. The values are previewed
 * on the document while the handle moves and written when it lands, so the
 * page in front shows the veil, the blur and the tone as the reader judges them.
 */

/** One line of this feature's own interface copy. */
const copy = (key: keyof typeof COPY, params?: Record<string, string | number>) => featureCopy(COPY, key, params)

/** The picked file waiting for the reader's upload confirmation, with its own object URL. */
interface PendingWallpaper {
  file: File
  url: string
  video: boolean
  width: number | null
  height: number | null
  settled: boolean
}

function totalBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 1 : 2)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function aspectRatio(width: number, height: number) {
  const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b))
  const common = divisor(width, height)
  return `${width / common}:${height / common}`
}

/** The tile follows the last confirmed file and the latest read failure, including while settings are open. */
function useWallpaperFile() {
  const [file, setFile] = React.useState(readWallpaper())
  const [failure, setFailure] = React.useState(readWallpaperReadError())
  React.useEffect(() => {
    const off = subscribeWallpaper((next, error) => {
      setFile(next)
      setFailure(error)
    })
    setFile(readWallpaper())
    setFailure(readWallpaperReadError())
    void loadWallpaper().catch(() => { /* the subscription already carries the error to the tile */ })
    return off
  }, [])
  const readError = failure === null ? null
    : copy('wallpaperReadFailed', { value: failure instanceof Error ? failure.message : String(failure) })
  return { file, readError }
}

const SOURCE_LABELS = {
  [WALLPAPER_OFF]: 'wallpaperOff',
  [WALLPAPER_CUSTOM]: 'wallpaperCustom',
  [WALLPAPER_BUILTIN]: 'wallpaperBuiltin',
  [WALLPAPER_DYNAMIC]: 'wallpaperDynamic',
  [WALLPAPER_GALLERY]: 'wallpaperGallery',
} as const

/** The local picker has no write access to files. Replace and remove belong to the upload alone. */
function WallpaperSourceControl(props: SettingsRowView) {
  const { file, readError } = useWallpaperFile()
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState<PendingWallpaper | null>(null)
  const picker = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    const url = pending?.url
    return () => { if (url !== undefined) URL.revokeObjectURL(url) }
  }, [pending?.url])
  React.useEffect(() => {
    if (pending === null || pending.settled) return
    const { url, video } = pending
    let cancelled = false
    const settle = (width: number | null, height: number | null) => {
      if (cancelled) return
      setPending(previous => previous !== null && previous.url === url
        ? { ...previous, width: width === 0 ? null : width, height: height === 0 ? null : height, settled: true }
        : previous)
    }
    if (video) {
      const element = document.createElement('video')
      element.preload = 'metadata'
      element.muted = true
      element.addEventListener('loadedmetadata', () => settle(element.videoWidth, element.videoHeight), { once: true })
      element.addEventListener('error', () => settle(null, null), { once: true })
      element.src = url
      element.load()
      return () => {
        cancelled = true
        element.removeAttribute('src')
        element.load()
      }
    }
    const image = new Image()
    image.onload = () => settle(image.naturalWidth, image.naturalHeight)
    image.onerror = () => settle(null, null)
    image.src = url
    return () => {
      cancelled = true
      image.src = ''
    }
  }, [pending?.url, pending?.settled])
  const run = (pending: Promise<unknown>) => {
    setBusy(true)
    setError(null)
    pending.then(() => setBusy(false), (reason: { message?: string }) => {
      setBusy(false)
      setError(copy('wallpaperFailed', { value: reason?.message ?? String(reason) }))
    })
  }
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0]
    event.target.value = ''
    if (picked === undefined) return
    if (WALLPAPER_TYPES[picked.type] === undefined) {
      setError(copy('wallpaperType'))
      return
    }
    if (picked.size > WALLPAPER_MAX_BYTES) {
      setError(copy('wallpaperSize'))
      return
    }
    setError(null)
    setPending({
      file: picked,
      url: URL.createObjectURL(picked),
      video: WALLPAPER_TYPES[picked.type] === 'mp4',
      width: null,
      height: null,
      settled: false,
    })
  }
  const confirmUpload = () => {
    if (pending === null) return
    const picked = pending.file
    // The pick is the reader's answer from this moment on, not from the
    // moment its settings write lands: a removal still in flight must not
    // close the source over a file the reader is already replacing.
    noteWallpaperAnswer()
    if (props.prefs.wallpaperSource !== WALLPAPER_CUSTOM) props.write({ wallpaperSource: WALLPAPER_CUSTOM })
    run(uploadWallpaper(picked).then(() => { setPending(null) }))
  }
  const source = props.prefs.wallpaperSource
  const builtin = source === WALLPAPER_BUILTIN
  const dynamic = source === WALLPAPER_DYNAMIC
  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-settings-wallpaper' },
    React.createElement(
      'div',
      { className: 'dsh-deepcraft-settings-wallpaper-source' },
      React.createElement(
        'div',
        { className: SEGMENTS_CLASS, role: 'group', 'aria-label': copy('wallpaperTitle') },
        WALLPAPER_SOURCES.map(value => React.createElement('button', {
          key: value,
          type: 'button',
          className: SEGMENT_CLASS,
          disabled: props.disabled,
          'data-active': source === value ? '' : undefined,
          'aria-pressed': source === value,
          onClick: () => {
            if (source === value) return
            setPending(null)
            noteWallpaperAnswer()
            props.write({ wallpaperSource: value })
          },
        }, copy(SOURCE_LABELS[value]))),
      ),
      source === WALLPAPER_OFF ? React.createElement('span', { className: 'dsh-deepcraft-settings-wallpaper-off' }, copy('wallpaperFileDesc')) : null,
    ),
    source === WALLPAPER_GALLERY ? React.createElement(GalleryPicker, props) : React.createElement(
      'div',
      { className: 'dsh-deepcraft-settings-wallpaper-top' },
      React.createElement(
        'div',
        { className: 'dsh-deepcraft-settings-wallpaper-preview', 'data-empty': file === null && !builtin && !dynamic ? '' : undefined },
        dynamic
          ? React.createElement('div', { className: 'dsh-deepcraft-settings-wallpaper-dynamic-preview' })
          : file === null
            ? builtin
              ? React.createElement('img', { src: WALLPAPERS[props.prefs.wallpaperBuiltinId]?.url, alt: '' })
              : null
            : file.state.video
              ? React.createElement('video', { src: file.url, muted: true, playsInline: true, autoPlay: true, loop: true })
              : React.createElement('img', { src: file.url, alt: '' }),
      ),
      React.createElement(
        'div',
        { className: 'dsh-deepcraft-settings-wallpaper-buttons' },
        React.createElement('input', {
          ref: picker,
          type: 'file',
          accept: Object.keys(WALLPAPER_TYPES).join(','),
          hidden: true,
          onChange: pick,
        }),
        React.createElement('button', {
          type: 'button',
          className: 'dsh-deepcraft-settings-wallpaper-button',
          disabled: busy || props.disabled,
          onClick: () => picker.current!.click(),
        }, file === null ? copy('wallpaperUpload') : copy('wallpaperReplace')),
        file === null ? null : React.createElement('button', {
          type: 'button',
          className: 'dsh-deepcraft-settings-wallpaper-button',
          disabled: busy || props.disabled,
          // The source turns off only after the file is gone: turning it off
          // first would close the choice while a failed DELETE leaves the
          // file in place, and the wallpaper would sit in the host half with
          // the page already saying it is off. Only the removal that is still
          // the reader's newest answer closes the source: a pick or an upload
          // made while the DELETE travels wins even where its own settings
          // write is still queued, and neither answer is lost with the page —
          // the count lives in shared/custom-wallpaper.ts, not in this render.
          // The source itself is read from the settled preferences once every
          // write started before the removal has landed: a refused write has
          // re-read the stored value by then (D75), so no shadow of what the
          // reader once asked for can outvote what the host actually holds.
          onClick: () => {
            const at = readWallpaperAnswerCount()
            run(removeWallpaper().then(async () => {
              if (readWallpaperAnswerCount() !== at) return
              const tail = prefsWritesTail()
              if (tail !== null) await tail
              if (readWallpaperAnswerCount() !== at) return
              if (readPrefs().wallpaperSource !== WALLPAPER_CUSTOM) return
              props.write({ wallpaperSource: WALLPAPER_OFF })
            }))
          },
        }, copy('wallpaperRemove')),
      ),
    ),
    pending === null ? null : React.createElement(
      'div',
      { className: 'dsh-deepcraft-settings-wallpaper-pending' },
      React.createElement(
        'div',
        { className: 'dsh-deepcraft-settings-wallpaper-pending-preview' },
        pending.video
          ? React.createElement('video', { src: pending.url, muted: true, playsInline: true, preload: 'metadata' })
          : React.createElement('img', { src: pending.url, alt: '' }),
      ),
      React.createElement(
        'div',
        { className: 'dsh-deepcraft-settings-wallpaper-pending-body' },
        React.createElement('span', { className: 'dsh-deepcraft-settings-wallpaper-pending-name', title: pending.file.name }, pending.file.name),
        React.createElement('span', { className: 'dsh-deepcraft-settings-wallpaper-pending-info' },
          !pending.settled
            ? copy('wallpaperPendingReading')
            : pending.width !== null && pending.height !== null
              ? copy('wallpaperPendingMeta', {
                dimensions: `${pending.width} × ${pending.height}`,
                ratio: aspectRatio(pending.width, pending.height),
                size: totalBytes(pending.file.size),
              })
              : copy('wallpaperPendingUnknown', { size: totalBytes(pending.file.size) })),
        React.createElement(
          'div',
          { className: 'dsh-deepcraft-settings-wallpaper-pending-actions' },
          React.createElement('button', {
            type: 'button',
            className: 'dsh-deepcraft-settings-wallpaper-button',
            disabled: busy || props.disabled || !pending.settled,
            onClick: confirmUpload,
          }, copy('wallpaperUploadConfirm')),
          React.createElement('button', {
            type: 'button',
            className: 'dsh-deepcraft-settings-wallpaper-button',
            disabled: busy || props.disabled,
            onClick: () => setPending(null),
          }, copy('wallpaperUploadCancel')),
        ),
      ),
    ),
    error !== null || readError !== null
      ? React.createElement('div', { className: 'dsh-deepcraft-settings-wallpaper-error', role: 'alert' }, error ?? readError)
      : null,
  )
}

/** The bundled wallpapers the settings page offers, in the order the picker lists them. */
const BUILTIN_WALLPAPERS = [
  'cindy-whisper',
  'cindy-neon',
  'cindy-prism',
  'cindy-scarlet-stroll',
  'cindy-night-glance',
  'cindy-dream',
  'cindy-studio',
  'cindy-window',
  'dune-dawn',
  'dune-sphere',
  'indigo-folds',
  'night-launch',
  'ocean-clouds',
  'planet-dawn',
  'rose-quartz',
  'silent-orbits',
  'freeverse-aerial-sea-waves',
  'freeverse-lagodekhi-falls',
  'freeverse-rehberge-snow',
  'freeverse-svartifoss-falls',
] as const

/** A selected tile and its source are written together, including during a pending upload removal. */
function wallpaperTile(props: SettingsRowView, source: typeof WALLPAPER_BUILTIN | typeof WALLPAPER_GALLERY,
  id: string, title: string, preview: string, video = false) {
  const key = source === WALLPAPER_BUILTIN ? 'wallpaperBuiltinId' : 'wallpaperGalleryId'
  const selected = props.prefs.wallpaperSource === source && props.prefs[key] === id
  return React.createElement(
    'button',
    {
      key: id,
      type: 'button',
      className: `dsh-deepcraft-picker-tile dsh-deepcraft-settings-wallpaper-${source}-item`,
      disabled: props.disabled,
      'data-active': selected ? '' : undefined,
      'aria-pressed': selected,
      'aria-label': title,
      title,
      onClick: () => {
        noteWallpaperAnswer()
        props.write({ wallpaperSource: source, [key]: id })
      },
    },
    video
      ? React.createElement('video', { src: preview, muted: true, playsInline: true, preload: 'metadata' })
      : React.createElement('img', { src: preview, alt: '', loading: 'lazy', decoding: 'async' }),
    React.createElement('span', { className: 'dsh-deepcraft-picker-tile-name' }, title),
  )
}

function WallpaperBuiltinControl(props: SettingsRowView) {
  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-picker-tile-grid dsh-deepcraft-settings-wallpaper-builtin' },
    BUILTIN_WALLPAPERS.map(id => {
      const wallpaper = WALLPAPERS[id]
      if (wallpaper === undefined) return null
      return wallpaperTile(props, WALLPAPER_BUILTIN, id, copy(`wallpaperBuiltin_${id}`), wallpaper.url, wallpaper.video)
    }),
  )
}

function GalleryPicker(props: SettingsRowView) {
  const gallery = React.useSyncExternalStore(subscribeGallery, readGallery)
  React.useEffect(() => { loadGallery('open') }, [])
  const id = props.prefs.wallpaperGalleryId
  const missing = id !== '' && !gallery?.images.has(id)
  const message = gallery === null ? copy('wallpaperGalleryLoading')
    : gallery.error !== undefined ? copy('wallpaperGalleryFailed', { value: gallery.error })
      : missing ? copy('wallpaperGalleryMissing')
        : gallery.images.size === 0 ? copy('wallpaperGalleryEmpty') : null
  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-settings-wallpaper-gallery' },
    React.createElement('div', { className: 'dsh-deepcraft-settings-wallpaper-gallery-bar' },
      React.createElement('span', { role: 'status' }, message ?? gallery?.images.get(id)?.title),
      React.createElement('button', {
        type: 'button', className: 'dsh-deepcraft-settings-wallpaper-button',
        disabled: props.disabled || gallery === null,
        onClick: () => loadGallery('refresh'),
      }, copy('wallpaperGalleryRefresh')),
    ),
    gallery === null || gallery.albums.size === 0 ? null : React.createElement(
      'div', { className: 'dsh-deepcraft-settings-wallpaper-albums' },
      Array.from(gallery.albums, ([album, tiles]) => React.createElement(
        'section', { key: album, 'aria-label': album },
        React.createElement('div', { className: 'dsh-deepcraft-settings-wallpaper-album' },
          React.createElement('strong', null, album),
          copy('wallpaperGalleryCount', { value: tiles.length }),
        ),
        React.createElement('div', { className: 'dsh-deepcraft-picker-tile-grid' },
          tiles.map(tile => wallpaperTile(props, WALLPAPER_GALLERY, tile.id, tile.title, tile.thumbnail)),
        ),
      )),
    ),
  )
}

/** The controls one feature's settings rows draw themselves (D72). */
export const controls = {
  wallpaperSource: WallpaperSourceControl,
  wallpaperBuiltin: WallpaperBuiltinControl,
  wallpaperVisibility: (props: SettingsRowView) => React.createElement(AmountControl, {
    ...props,
    pref: 'wallpaperVisibility',
    min: WALLPAPER_VISIBILITY_MIN,
    max: WALLPAPER_VISIBILITY_MAX,
    step: WALLPAPER_VISIBILITY_STEP,
    property: '--dsh-deepcraft-wallpaper-visibility',
    unit: '',
    format: value => copy('wallpaperPercent', { value: Math.round(value * 100) }),
  }),
  wallpaperBlur: (props: SettingsRowView) => React.createElement(AmountControl, {
    ...props,
    pref: 'wallpaperBlur',
    min: WALLPAPER_BLUR_MIN,
    max: WALLPAPER_BLUR_MAX,
    step: WALLPAPER_BLUR_STEP,
    property: '--dsh-deepcraft-wallpaper-blur',
    unit: 'px',
    format: value => copy('wallpaperPixels', { value }),
  }),
  wallpaperVignette: (props: SettingsRowView) => React.createElement(AmountControl, {
    ...props,
    pref: 'wallpaperVignette',
    min: WALLPAPER_VIGNETTE_MIN,
    max: WALLPAPER_VIGNETTE_MAX,
    step: WALLPAPER_VIGNETTE_STEP,
    property: '--dsh-deepcraft-wallpaper-vignette',
    unit: '',
    format: value => copy('wallpaperPercent', { value: Math.round(value * 100) }),
  }),
  wallpaperGrain: (props: SettingsRowView) => React.createElement(AmountControl, {
    ...props,
    pref: 'wallpaperGrain',
    min: WALLPAPER_GRAIN_MIN,
    max: WALLPAPER_GRAIN_MAX,
    step: WALLPAPER_GRAIN_STEP,
    property: '--dsh-deepcraft-wallpaper-grain',
    unit: '',
    format: value => copy('wallpaperPercent', { value: Math.round(value * 100) }),
  }),
  /**
   * The surface opacity dial: the percentage is the stored preference, while
   * the sheet reads a factor and the rules gate on the attribute, so the draft
   * writes all three forms the way core/prefs.ts writes them on adoption.
   */
  backgroundOpacity: (props: SettingsRowView) => React.createElement(AmountControl, {
    ...props,
    pref: 'backgroundOpacity',
    min: BACKGROUND_OPACITY_MIN,
    max: BACKGROUND_OPACITY_MAX,
    step: BACKGROUND_OPACITY_STEP,
    unit: '',
    format: value => copy('wallpaperPercent', { value: Math.round(value) }),
    onDraft: value => {
      if (value >= BACKGROUND_OPACITY_MAX) {
        document.body.removeAttribute(BACKGROUND_OPACITY_ATTR)
        document.body.style.removeProperty(BACKGROUND_OPACITY_VAR)
        return
      }
      document.body.setAttribute(BACKGROUND_OPACITY_ATTR, String(value))
      document.body.style.setProperty(BACKGROUND_OPACITY_VAR, String(value / 100))
    },
  }),
}
