'use strict'
const { check, basicChecks, commonChecks, sameColour } = require('./_shared.cjs')
const { EVERGARDEN } = require('../../palette-pins.cjs')

/** A `#rrggbb` as the `rgb(r, g, b)` a computed fill answers with. */
const rgbOf = (hex) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

/** An `rgba()` token as the sheet may spell it: the alpha's leading zero is optional. */
const rgba = (r, g, b, alpha) => new RegExp(`^rgba\\(\\s*${r},\\s*${g},\\s*${b},\\s*0?\\.${alpha}\\s*\\)$`)

/** The shell surfaces a wallpaper plugin shows through, and what the skin palette paints them */
const EVERGARDEN_SHELL = ['body', 'sidebar', 'conversation']
// Fully transparent reads two ways in the computed style: the keyword as
// `rgba(0, 0, 0, 0)`, and transparent black through a color-mix as
// `color(srgb 0 0 0 / 0)`. Both are the same absence of paint.
const CLEAR = (value) => value === 'rgba(0, 0, 0, 0)' || value === 'color(srgb 0 0 0 / 0)'
// The glass sidebar is the material layer's default (D84), orthogonal to the
// palette: under the host's colours it is the host's own fill at the glass
// weight, so the frame keeps the host's colour read through the material.
const HOST_GLASS = 'color(srgb 0.956863 0.960784 0.980392 / 0.62)'
// Under evergarden the glass is the palette's own acrylic: the warm paper
// fill at the same weight, read off the sidebar token (material.css). The
// sheet writes it through color-mix, whose computed serialization is the
// engine's own, so the comparison reads the channels.
const evergardenGlass = (value) => sameColour(value, 'rgba(244, 240, 234, 0.62)')

module.exports = {
  // The three font roles: bundled choices, host leave-alone, and a custom list.
  fonts(r) {
    basicChecks(r)
    const f = r.fonts || {}
    const theme = f.theme || {}
    const host = f.host || {}
    const custom = f.custom || {}
    check('the bundled choices reach the interface, prose and code tokens',
      theme.family.includes('DeepCraft Geist Sans') && theme.prose.includes('DeepCraft Literata') &&
        theme.code.includes('DeepCraft Fira Code') &&
        theme.markdown.includes('DeepCraft Literata') && theme.codeText.includes('DeepCraft Fira Code'),
      JSON.stringify(theme))
    check('host leaves the host\'s own interface and code tokens, and prose follows them',
      host.family === '"Host Sans", sans-serif' && host.code === '"Host Mono", monospace' &&
        host.markdown === '"Host Sans", sans-serif' && host.codeText === '"Host Mono", monospace',
      JSON.stringify(host))
    check('a custom list is quoted, keeps CSS generics, and ends in the role fallback',
      custom.family.includes('"Fira Sans", monospace') && custom.markdown.includes('"Fira Sans", monospace'),
      JSON.stringify(custom))
    commonChecks(r)
  },
  // The skin's palette (D80): its canvases, accents and computed primary
  // button fills in light and dark.
  palette(r) {
    basicChecks(r)
    const palettes = r.palettes || {}
    // The light values are the palette's own pins (palette-pins.cjs); the
    // dark ones follow the same table's re-read under D88, each written here
    // as the computed spelling the probe reads back.
    const EXPECTED = [
      ['evergarden', { light: EVERGARDEN.canvas.light, dark: EVERGARDEN.canvas.dark, accent: EVERGARDEN.accent.light, darkAccent: EVERGARDEN.accent.dark, button: rgbOf(EVERGARDEN.accent.light), darkButton: rgbOf(EVERGARDEN.accent.dark), raised: '#4A5157' }],
    ]
    for (const [id, want] of EXPECTED) {
      const palette = palettes[id] || {}
      const dark = palette.dark || {}
      check(`${id}: the palette has its own canvases, accent and button fill in light and dark`,
        palette.canvas === want.light && palette.accent === want.accent && dark.canvas === want.dark &&
          dark.accent === (want.darkAccent ?? want.accent) && dark.buttonFill === (want.darkButton ?? want.button),
        JSON.stringify({ light: { canvas: palette.canvas, accent: palette.accent, button: palette.buttonFill }, dark: { canvas: dark.canvas, accent: dark.accent, button: dark.buttonFill } }))
      check(`${id}: the dark canvas keeps the palette's own raised surface`, dark.raised === want.raised, JSON.stringify(dark))
      check(`${id}: the send button, inline code, switch, platform, menu and Shiki tokens follow Evergarden while body keeps host on-color`,
        palette.infoFill === EVERGARDEN.accent.light && dark.infoFill === EVERGARDEN.accent.dark &&
          palette.sendOnColor === '#FAF8F2' && dark.sendOnColor === '#1E2A31' &&
          palette.bodyOnColor === '' && dark.bodyOnColor === '' &&
          palette.shikiKeyword === '#8B3A3A' && dark.shikiKeyword === '#E6B1C4' &&
          rgba(122, 96, 88, 14).test(palette.inlineCode) && rgba(255, 255, 255, '08').test(dark.inlineCode) &&
          palette.switchThumb === '#FCFAF5' && dark.switchThumb === '#EBEEF0' &&
          palette.platformBg === '#F1ECE3' && dark.platformBg === '#343B41' &&
          rgba(252, 250, 245, 92).test(palette.menuFill) && rgba(65, 72, 78, 88).test(dark.menuFill),
        JSON.stringify({ light: palette, dark }))
    }
    const material = r.material || {}
    const off = r.materialOff || {}
    const flat = r.materialFlat || {}
    check('the material layer answers its own values: the circular corners, the reference shadows, the fast step, the glass sidebar, the accent switch track and the ambient light (D84)',
      material.radius === '8px' && material.cornerShape === 'round' &&
        /^0 1px 2px rgba\(59, 61, 63, 0?\.09\)$/.test(material.shadow) &&
        sameColour(material.darkGlass, 'rgba(49, 54, 58, 0.62)') &&
        material.switchTrack === 'rgb(69, 106, 128)' &&
        /^(150ms|\.15s)$/.test(material.fast) && /blur\(42px\)/.test(material.glass || '') && /radial-gradient/.test(material.ambient || ''),
      JSON.stringify(material))
    check('flat shadows drop all elevation levels even under the skin palette',
      flat.shadow === 'none' && flat.shadowLv2 === 'none' && /rgba\(0, 0, 0, 0?\.1\)/.test(flat.elevation),
      JSON.stringify(flat))
    check('every material aspect returns to the host on its own, with no palette involved (D84)',
      off.radius === '' && off.cornerShape === '' && off.shadow === '' && off.shadowLv2 === '' && off.glass === 'none' && !/radial-gradient/.test(off.ambient || ''),
      JSON.stringify(off))
    commonChecks(r)
  },
  // The custom brand over a skin palette (D80): both images painted where the
  // default identity's art stood, the text-colour ink and the accent once the
  // preferences ask for them, and the brand's own accent back once it is cleared.
  'custom-brand'(r) {
    basicChecks(r)
    const brand = r.customBrand || {}
    const images = brand.images || {}
    const markUrl = '/dsh-deepcraft/brand/mark?v=1-1'
    const wordUrl = '/dsh-deepcraft/brand/wordmark?v=1-1'
    check('the mark the host half holds replaces the brand\'s art in the sidebar and on the hero',
      images.markAttr === '' && images.hostArt === 'none' &&
        images.mark.image.includes(markUrl) && images.mark.mask === 'none' && images.mark.width === '18px' &&
        images.hero.image.includes(markUrl) && images.hero.width === '42.5px',
      JSON.stringify(images))
    check('the wordmark replaces the brand name at the 18px cap height, its width read from the image\'s 4:1 proportions',
      images.wordAttr === 'image' && images.hostWord === 'none' &&
        images.word.image.includes(wordUrl) && images.word.width === '72px' && images.word.height === '18px',
      JSON.stringify(images.word))
    const tinted = brand.tinted || {}
    check('the text-colour choice paints the mark as a shape in the label colour, and the wordmark still outranks a brand name',
      tinted.tintAttr === '' && tinted.mark.image === 'none' && tinted.mark.mask.includes(markUrl) &&
        tinted.mark.fill !== 'rgba(0, 0, 0, 0)' && tinted.wordAttr === 'image',
      JSON.stringify(tinted))
    check('a custom accent takes the accent tokens, with the light ink on a dark fill',
      tinted.accent === '#1a7f5a' && tinted.accentInk === '#faf9f5',
      JSON.stringify({ accent: tinted.accent, ink: tinted.accentInk }))
    const hostTinted = brand.hostTinted || {}
    check('the custom accent stands down under the host palette',
      hostTinted.accent === '',
      JSON.stringify(hostTinted))
    const cleared = brand.cleared || {}
    check('clearing the accent hands the brand\'s own accent back, and the images return to their own colours',
      cleared.accent === '#456A80' && cleared.tintAttr === null && cleared.mark.image.includes(markUrl),
      JSON.stringify(cleared))
    check('teardown takes the custom brand\'s values off <body>',
      Array.isArray(r.leftBrandProperties) && r.leftBrandProperties.length === 0, JSON.stringify(r.leftBrandProperties))
    commonChecks(r)
  },
  'host-palette'(r) {
    basicChecks(r)
    const hp = r.hostPalette || {}
    const host = hp.host || {}
    check('under the host\'s colours and type the skin writes none of the host\'s tokens',
      host.base === 'rgb(250, 250, 252)' && host.family === '"Host Sans", sans-serif', JSON.stringify(host))
    check('host leaves Shiki tokens unset under Follow the host',
      host.shikiKeyword === '', JSON.stringify(host.shikiKeyword))
    check('and paints none of the host\'s frame: the sidebar keeps the host\'s fill through the default glass, the conversation column and the canvases stay unpainted',
      host.sidebar === HOST_GLASS && CLEAR(host.conversation) &&
        CLEAR(host.body) && CLEAR(host.html),
      JSON.stringify(host))
    check('the skin\'s own cards take the host\'s overlay layer, blurred behind',
      host.popover === 'rgb(240, 241, 250)' && /blur\(16px\)/.test(host.popoverBlur || ''),
      JSON.stringify(host))
    check('the host\'s own type reaches every element the skin does not set a family on',
      host.heading === '"Host Sans", sans-serif', JSON.stringify(host.heading))
    const wall = hp.wallpaper || {}
    check('a wallpaper plugin\'s cleared canvas and glass reach the sidebar and the cards',
      CLEAR(wall.sidebar) && wall.popover === 'rgba(255, 255, 255, 0.6)' && CLEAR(wall.body),
      JSON.stringify(wall))
    const skin = hp.evergarden || {}
    check('back on the skin palette the skin\'s colours and faces return',
      skin.base === '#F8F4ED' && skin.body === 'rgb(248, 244, 237)' && skin.popover === 'rgb(252, 250, 245)',
      JSON.stringify(skin))
    // A wallpaper under the skin palette. The shell canvases stand down and
    // one fixed mask in the canvas colour lies over the wallpaper; the raised
    // surfaces — dialogs, cards, menus — go translucent and blur the ground
    // behind them, so the picture stays one continuous page. Taking the marker
    // away brings the fills back and lifts the mask. The document element's
    // canvas stays behind the layer.
    const wallSkin = hp.evergardenWallpaper || {}
    check('with a skin palette and a wallpaper up the shell stands down under one mask',
      EVERGARDEN_SHELL.every((key) => CLEAR(wallSkin[key])) && wallSkin.sidebarFill === 'transparent' &&
        wallSkin.maskPosition === 'fixed' && /^color\(srgb /.test(wallSkin.mask || '') &&
        wallSkin.html === 'rgb(248, 244, 237)',
      JSON.stringify(wallSkin))
    check('and the base canvas keeps its fill while the raised surfaces go to glass',
      wallSkin.base === '#F8F4ED' && /^color\(srgb /.test(wallSkin.popover) && /blur\(12px\)/.test(wallSkin.popoverBlur || ''),
      JSON.stringify({ wallpaper: wallSkin, skin }))
    check('wallpaper turns bubbles, cards and menu surfaces translucent under a skin palette',
      /^color-mix\(/.test(wallSkin.bubble || '') && /^color-mix\(/.test(wallSkin.cardFill || '') && /^color-mix\(/.test(wallSkin.menuFill || ''),
      JSON.stringify({ bubble: wallSkin.bubble, cardFill: wallSkin.cardFill, menuFill: wallSkin.menuFill }))
    // The read after the removal answers this one: comparing the pre-wallpaper
    // snapshot would pass a mask the teardown forgot to lift.
    const restored = hp.evergardenRestored || {}
    check('with the wallpaper gone the skin\'s own fills are back and the mask is lifted',
      restored.body === 'rgb(248, 244, 237)' && evergardenGlass(restored.sidebar) &&
        restored.conversation === 'rgb(248, 244, 237)' && restored.sidebarFill === '#F4F0EA' &&
        restored.mask === 'rgba(0, 0, 0, 0)',
      JSON.stringify(restored))
    commonChecks(r)
  },
}
