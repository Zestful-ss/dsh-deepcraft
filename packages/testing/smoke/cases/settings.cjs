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
      general: { groups: [], rows: ['recentSessions', 'subagentModelPicker', 'subagentModelChoice', 'restartNow'], disabled: [] },
      appearance: {
        groups: ['colors', 'type', 'material'],
        rows: ['palette', 'brandAccent', 'fontUi', 'fontProse', 'fontCode', 'motion', 'materialRadius', 'materialShadow', 'materialGlass', 'paperTexture', 'paperStrength', 'paperScope'],
        disabled: [],
      },
      conversation: { groups: [], rows: ['conversationProgress', 'longTextFolding'], disabled: [] },
      background: { groups: ['window', 'wallpaper', 'light'], rows: ['backgroundOpacity', 'wallpaperSource', 'sunlight'], disabled: [] },
      brand: { groups: [], rows: ['brandName', 'brandMark', 'brandWordmark', 'brandInk'], disabled: [] },
      companion: { groups: [], rows: ['mascot', 'chatPet', 'mascotScope'], disabled: [] },
    }
    check("the restart button registers with the sidebar footer action row", r.restartFooterSlot === true, JSON.stringify(r.restartFooterSlot))
    const pages = settings.pages || {}
    for (const tab of Object.keys(expected)) {
      const page = pages[tab] || {}
      check(`the ${tab} tab is selected in the six-tab strip and carries its rows and groups`,
        JSON.stringify(page.tabs) === JSON.stringify(Object.keys(expected)) && page.selected === tab &&
          JSON.stringify(page.groups) === JSON.stringify(expected[tab].groups) &&
          JSON.stringify(page.rows) === JSON.stringify(expected[tab].rows) &&
          JSON.stringify(page.disabled || []) === JSON.stringify(expected[tab].disabled) &&
          JSON.stringify(page.notes || []) === '[]',
        JSON.stringify(page))
    }
    const source = (name, page, rows, groups, selected = 'background') => {
      check(`${name} shows only the rows and groups its source or media kind calls for`,
        JSON.stringify(page?.tabs) === JSON.stringify(Object.keys(expected)) && page?.selected === selected &&
          JSON.stringify(page.groups) === JSON.stringify(groups) && JSON.stringify(page.rows) === JSON.stringify(rows) &&
          JSON.stringify(page.disabled || []) === '[]',
        JSON.stringify(page))
    }
    source('a built-in image wallpaper', settings.backgroundBuiltin,
      ['backgroundOpacity', 'wallpaperSource', 'wallpaperBuiltinId', 'wallpaperVisibility', 'wallpaperBlur', 'wallpaperAccent', 'wallpaperFilter', 'sunlight'],
      ['window', 'wallpaper', 'light'])
    source('a video wallpaper', settings.backgroundVideo,
      ['backgroundOpacity', 'wallpaperSource', 'wallpaperBuiltinId', 'wallpaperVisibility', 'wallpaperBlur', 'wallpaperMotion', 'wallpaperLite', 'wallpaperAccent', 'sunlight'],
      ['window', 'wallpaper', 'light'])
    source('a dynamic wallpaper', settings.backgroundDynamic,
      ['backgroundOpacity', 'wallpaperSource', 'wallpaperDynamicId', 'wallpaperDynamicRandom', 'wallpaperVisibility', 'wallpaperBlur', 'wallpaperAccent', 'sunlight'],
      ['window', 'wallpaper', 'light'])
    const off = settings.parentsOff || {}
    check('parent switches grey out the accent and the pet rows while the tree-shadow controls stay live',
      JSON.stringify(off.appearance?.disabled) === '["brandAccent"]' &&
        JSON.stringify(off.companion?.disabled) === '["chatPet","mascotScope"]' &&
        JSON.stringify(off.background?.rows) === '["backgroundOpacity","wallpaperSource","sunlight","sunlightTime","sunlightStrength"]' &&
        JSON.stringify(off.background?.disabled) === '[]',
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
