'use strict'
const { check, basicChecks, commonChecks } = require('./_shared.cjs')

module.exports = {
  'late-forms'(r) {
    check('apply() completes', r.applyError === null, r.applyError)
    check('the store stays on the shipped palette until the namespace is served',
      r.lateBefore === 'evergarden', JSON.stringify(r.lateBefore))
    check('a namespace served after apply still binds the form and its value',
      r.lateAfter === 'host',
      JSON.stringify({ after: r.lateAfter }))
    commonChecks(r)
  },
  settings(r) {
    basicChecks(r)
    const settings = r.settings || {}
    check('the settings section registers with the settings dialog', settings.registered === true, JSON.stringify(settings.registered))
    const expected = {
      general: { rows: ['recentSessions', 'subagentModelPicker', 'subagentModelChoice', 'conversationProgress', 'restartNow'], disabled: [] },
      appearance: {
        rows: ['palette', 'brandAccent', 'fontUi', 'fontProse', 'fontCode', 'motion', 'mascot', 'chatPet', 'mascotScope', 'materialRadius', 'materialShadow', 'materialMotion', 'materialGlass', 'materialAmbient', 'paperTexture', 'paperStrength', 'sunlight', 'sunlightTime', 'sunlightStrength', 'brandName', 'brandMark', 'brandWordmark', 'brandInk', 'backgroundOpacity', 'wallpaperSource', 'wallpaperVisibility', 'wallpaperBuiltinId', 'wallpaperBlur', 'wallpaperMotion', 'wallpaperLite', 'wallpaperAccent', 'wallpaperFilter', 'wallpaperVignette', 'wallpaperGrain', 'wallpaperDynamicId', 'wallpaperDynamicRandom', 'prismRim', 'smoothCaret', 'longTextFolding'],
        // The shipped source is off (D87: the factory ground carries the
        // paper grain), so every wallpaper child waits for a source; the leaf
        // shadows' time and strength wait for their switch.
        disabled: ['sunlightTime', 'sunlightStrength', 'wallpaperVisibility', 'wallpaperBuiltinId', 'wallpaperBlur', 'wallpaperMotion', 'wallpaperLite', 'wallpaperAccent', 'wallpaperFilter', 'wallpaperVignette', 'wallpaperGrain', 'wallpaperDynamicId', 'wallpaperDynamicRandom'],
      },
    }
    check("the restart button registers with the sidebar footer action row", r.restartFooterSlot === true, JSON.stringify(r.restartFooterSlot))
    const pages = settings.pages || {}
    for (const tab of Object.keys(expected)) {
      const page = pages[tab] || {}
      check(`the ${tab} tab is selected in the two-tab strip and carries its rows`,
        JSON.stringify(page.tabs) === JSON.stringify(Object.keys(expected)) && page.selected === tab &&
          JSON.stringify(page.rows) === JSON.stringify(expected[tab].rows) &&
          JSON.stringify(page.disabled || []) === JSON.stringify(expected[tab].disabled) &&
          JSON.stringify(page.notes || []) === '[]',
        JSON.stringify(page))
    }
    const off = settings.parentsOff || {}
    check('a sub-row greys out while its parent is off: the accent, the pet, its scope, the leaf shadows\' time and strength and the wallpaper controls',
      !!off.appearance && JSON.stringify(off.appearance.disabled) === '["brandAccent","chatPet","mascotScope","sunlightTime","sunlightStrength","wallpaperVisibility","wallpaperBuiltinId","wallpaperBlur","wallpaperMotion","wallpaperLite","wallpaperAccent","wallpaperFilter","wallpaperVignette","wallpaperGrain","wallpaperDynamicId","wallpaperDynamicRandom"]',
      JSON.stringify(off))
    const link = settings.link || {}
    const mark = settings.mark || {}
    check('the heading carries the plugin\'s repository link, opening in a new tab with an accessible name',
      link.href === 'https://github.com/Zestful-ss/dsh-deepcraft' && link.target === '_blank' &&
        (link.rel || '').includes('noopener') && typeof link.label === 'string' && link.label.length > 0,
      JSON.stringify(link))
    check('the link\'s mark is the inlined asset, painted as a mask in the quiet ink',
      mark.mask.includes('data:image/svg+xml') && mark.size === '16px×16px',
      JSON.stringify(mark))
    commonChecks(r)
  },
}
