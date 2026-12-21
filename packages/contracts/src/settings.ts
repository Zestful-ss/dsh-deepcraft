/**
 * The settings page's top-level tabs and the groups they show inside (D92).
 * One declaration feeds the page, the manifest checks and the row types.
 */
export const SETTINGS_TAB_LAYOUT = [
  { id: 'general', groups: [] },
  { id: 'appearance', groups: ['colors', 'type', 'material'] },
  { id: 'conversation', groups: [] },
  { id: 'background', groups: ['window', 'wallpaper', 'light'] },
  { id: 'brand', groups: [] },
  { id: 'companion', groups: [] },
] as const

export type SettingsTabId = typeof SETTINGS_TAB_LAYOUT[number]['id']
export type SettingsGroupId = typeof SETTINGS_TAB_LAYOUT[number]['groups'][number]
