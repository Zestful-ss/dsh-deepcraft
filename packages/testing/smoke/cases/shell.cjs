'use strict'
const { check, basicChecks, commonChecks } = require('./_shared.cjs')

/** The shell surfaces a wallpaper plugin shows through, and what the skin palette paints them */
const CINDY_SHELL = ['body', 'sidebar', 'conversation']
// Fully transparent reads two ways in the computed style: the keyword as
// `rgba(0, 0, 0, 0)`, and transparent black through a color-mix as
// `color(srgb 0 0 0 / 0)`. Both are the same absence of paint.
const CLEAR = (value) => value === 'rgba(0, 0, 0, 0)' || value === 'color(srgb 0 0 0 / 0)'
// The glass sidebar is the material layer's default (D84), orthogonal to the
// palette: under the host's colours it is the host's own fill at the glass
// weight, so the frame keeps the host's colour read through the material.
const HOST_GLASS = 'color(srgb 0.956863 0.960784 0.980392 / 0.62)'
// Under cindy the glass is the palette's own acrylic: the warm ivory at the
// same weight (material.css).
const CINDY_GLASS = 'rgba(238, 238, 233, 0.62)'
const CINDY_FILLS = [['body', 'rgb(242, 242, 237)'], ['sidebar', CINDY_GLASS], ['conversation', 'rgb(242, 242, 237)']]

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
    const EXPECTED = [
      ['cindy', { light: 'rgb(242, 242, 237)', dark: 'rgb(24, 24, 24)', accent: '#3c3f43', darkAccent: '#eeeeee', button: 'rgb(60, 63, 67)', darkButton: 'rgb(238, 238, 238)', raised: '#1f1f1f' }],
    ]
    for (const [id, want] of EXPECTED) {
      const palette = palettes[id] || {}
      const dark = palette.dark || {}
      check(`${id}: the palette has its own canvases, accent and button fill in light and dark`,
        palette.canvas === want.light && palette.accent === want.accent && dark.canvas === want.dark &&
          dark.accent === (want.darkAccent ?? want.accent) && dark.buttonFill === (want.darkButton ?? want.button),
        JSON.stringify({ light: { canvas: palette.canvas, accent: palette.accent, button: palette.buttonFill }, dark: { canvas: dark.canvas, accent: dark.accent, button: dark.buttonFill } }))
      check(`${id}: the dark canvas keeps the palette's own raised surface`, dark.raised === want.raised, JSON.stringify(dark))
      check(`${id}: the send button, inline code, switch, platform, menu and Shiki tokens follow Cindy while body keeps host on-color`,
        palette.infoFill === '#3c3f43' && dark.infoFill === '#eeeeee' &&
          palette.sendOnColor === '#fcfcfc' && dark.sendOnColor === '#151515' &&
          palette.bodyOnColor === '' && dark.bodyOnColor === '' &&
          palette.shikiKeyword === '#d73a49' && dark.shikiKeyword === '#ff7b72' &&
          palette.inlineCode === 'rgba(175, 184, 193, .2)' && dark.inlineCode === 'rgba(110, 118, 129, .22)' &&
          palette.switchThumb === '#fdfdf8' && dark.switchThumb === '#fcfcfc' &&
          palette.platformBg === '#eeeee9' && dark.platformBg === '#272727' &&
          palette.menuFill === 'rgba(251, 251, 246, .9)' && dark.menuFill === 'rgba(21, 21, 21, .8)',
        JSON.stringify({ light: palette, dark }))
    }
    const material = r.material || {}
    const off = r.materialOff || {}
    const flat = r.materialFlat || {}
    check('the material layer answers its own values: the 12px circular corners, cindy reference shadows, 150ms fast step, glass sidebar, blue switch track and ambient light (D84)',
      material.radius === '12px' && material.cornerShape === 'round' &&
        /^0 1px 2px rgba\(0, 0, 0, 0?\.12\)$/.test(material.shadow) &&
        material.darkGlass === 'rgba(24, 24, 24, 0.62)' &&
        material.switchTrack === 'rgb(65, 124, 221)' &&
        /^(150ms|\.15s)$/.test(material.fast) && /blur\(42px\)/.test(material.glass || '') && /radial-gradient/.test(material.ambient || ''),
      JSON.stringify(material))
    check('flat shadows drop all elevation levels even under the cindy palette',
      flat.shadow === 'none' && flat.shadowLv2 === 'none' && /rgba\(0, 0, 0, 0?\.1\)/.test(flat.elevation),
      JSON.stringify(flat))
    check('every material aspect returns to the host on its own, with no palette involved (D84)',
      off.radius === '' && off.cornerShape === '' && off.shadow === '' && off.shadowLv2 === '' && off.glass === 'none' && off.ambient === 'none',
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
      cleared.accent === '#3c3f43' && cleared.tintAttr === null && cleared.mark.image.includes(markUrl),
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
    const cindy = hp.cindy || {}
    check('back on the skin palette the skin\'s colours and faces return',
      cindy.base === '#f2f2ed' && cindy.body === 'rgb(242, 242, 237)' && cindy.popover === 'rgb(253, 253, 248)',
      JSON.stringify(cindy))
    // A wallpaper under the skin palette. The shell canvases stand down and
    // one fixed mask in the canvas colour lies over the wallpaper; the raised
    // surfaces — dialogs, cards, menus — go translucent and blur the ground
    // behind them, so the picture stays one continuous page. Taking the marker
    // away brings the fills back and lifts the mask. The document element's
    // canvas stays behind the layer.
    const wallCindy = hp.cindyWallpaper || {}
    check('with a skin palette and a wallpaper up the shell stands down under one mask',
      CINDY_SHELL.every((key) => CLEAR(wallCindy[key])) && wallCindy.sidebarFill === 'transparent' &&
        wallCindy.maskPosition === 'fixed' && /^color\(srgb /.test(wallCindy.mask || '') &&
        wallCindy.html === 'rgb(242, 242, 237)',
      JSON.stringify(wallCindy))
    check('and the base canvas keeps its fill while the raised surfaces go to glass',
      wallCindy.base === '#f2f2ed' && /^color\(srgb /.test(wallCindy.popover) && /blur\(12px\)/.test(wallCindy.popoverBlur || ''),
      JSON.stringify({ wallpaper: wallCindy, cindy }))
    check('wallpaper turns bubbles, cards and menu surfaces translucent under a skin palette',
      /^color-mix\(/.test(wallCindy.bubble || '') && /^color-mix\(/.test(wallCindy.cardFill || '') && /^color-mix\(/.test(wallCindy.menuFill || ''),
      JSON.stringify({ bubble: wallCindy.bubble, cardFill: wallCindy.cardFill, menuFill: wallCindy.menuFill }))
    // The read after the removal answers this one: comparing the pre-wallpaper
    // snapshot would pass a mask the teardown forgot to lift.
    const restored = hp.cindyRestored || {}
    check('with the wallpaper gone the skin\'s own fills are back and the mask is lifted',
      CINDY_FILLS.every(([key, value]) => restored[key] === value) && restored.sidebarFill === '#eeeee9' &&
        restored.mask === 'rgba(0, 0, 0, 0)',
      JSON.stringify(restored))
    commonChecks(r)
  },
}
