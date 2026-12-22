import * as React from 'react'
import {
  FONT_CODE_ANTHROPIC, FONT_CODE_COMMIT, FONT_CODE_FIRA, FONT_CODE_GEIST, FONT_CODE_JETBRAINS,
  FONT_CUSTOM, FONT_FOLLOW, FONT_HOST, FONT_LIST_MAX, FONT_PROSE_ANTHROPIC, FONT_PROSE_GARAMOND, FONT_PROSE_LITERATA, FONT_PROSE_NOTO, FONT_PROSE_SOURCE,
  FONT_UI_ANTHROPIC, FONT_UI_ATKINSON, FONT_UI_FIXEL, FONT_UI_GEIST, FONT_UI_HARMONY, FONT_UI_INTER,
  MOTION_FULL, MOTION_REDUCED, MOTION_SYSTEM,
  MATERIAL_HOST, MATERIAL_REFERENCE, MATERIAL_SHADOWS_FLAT,
  PAPER_COTTON, PAPER_FINE, PAPER_OFF, PAPER_RICE, PAPER_SCOPE_DESKTOP, PAPER_SCOPE_SCREEN,
  PAPER_STRENGTH_MAX, PAPER_STRENGTH_MIN, PAPER_STRENGTH_STEP,
  PALETTE_ATTR, PALETTE_HOST, SKIN_PALETTES,
} from '../../constants'
import { PAPER_STRENGTH_ATTR } from '../../core/prefs'
import { AmountControl } from '../../shared/amount-control'
import { accentRow } from './settings-brand'
import { PALETTE_SWATCHES } from 'virtual:dsh-deepcraft/generated'
import { copy } from './copy'
import type { Prefs } from '../../constants'
import type { SegmentOption, SettingsRow, SettingsTab, SettingsView } from './settings-controls'

/** A saved family list, held locally while the reader types and committed on blur or Enter. */
function FontCustomInput(props: { value: string, placeholder: string, onSave(value: string): void }) {
  const [draft, setDraft] = React.useState(props.value)
  const editing = React.useRef(false)
  React.useEffect(() => { if (!editing.current) setDraft(props.value) }, [props.value])
  return React.createElement('input', {
    className: 'dsh-deepcraft-settings-input dsh-deepcraft-font-custom-input',
    type: 'text',
    value: draft,
    placeholder: props.placeholder,
    maxLength: FONT_LIST_MAX,
    spellCheck: false,
    onFocus: () => { editing.current = true },
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDraft(event.currentTarget.value),
    onBlur: () => {
      editing.current = false
      props.onSave(draft)
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') { event.currentTarget.blur() }
    },
  })
}

/** One palette card's two halves: the light theme on the left and the dark on the right, each half painting its own "Aa" and dot row (D80). */
function SwatchHalf(props: { swatch: { canvas: string, ink: string, dots: string[] } }) {
  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-palette-half', style: { background: props.swatch.canvas } },
    React.createElement('span', { className: 'dsh-deepcraft-palette-sample', style: { color: props.swatch.ink } }, 'Aa'),
    React.createElement(
      'div',
      { className: 'dsh-deepcraft-palette-dots' },
      props.swatch.dots.map((dot, index) => React.createElement('span', { key: index, className: 'dsh-deepcraft-palette-dot', style: { background: dot } })),
    ),
  )
}

/**
 * The Colours row's picker: one card per skin palette — its two themes as two
 * halves painted in the palette's own colours (the swatches the build reads
 * out of theme/tokens.json) — followed by the host card. Hovering a card
 * tries the palette on the document at once and clicking keeps it; the
 * pointer leaving the grid hands the document back to the stored choice.
 */
function PalettePicker(props: { prefs: Prefs, write: SettingsView['write'], disabled?: boolean }) {
  // The stored palette as of the latest render: the restore target for a
  // hover that never became a pick. The props already carry it on every
  // adoption, so the ref only keeps the latest value reachable from the
  // unmount cleanup's empty dependency list.
  const stored = React.useRef(props.prefs.palette)
  stored.current = props.prefs.palette
  const previewing = React.useRef(false)
  React.useEffect(() => () => {
    // The page unmounting mid-hover gives the document back to the stored palette.
    if (previewing.current) document.body.setAttribute(PALETTE_ATTR, stored.current)
  }, [])
  const restore = () => {
    // Only a hover that never became a pick hands the document back: a
    // committed pick's mirrored attribute is newer than the stored value this
    // render still holds, and writing it back would paint the page in the
    // palette the reader just left.
    if (!previewing.current) return
    previewing.current = false
    document.body.setAttribute(PALETTE_ATTR, stored.current)
  }
  const preview = (palette: string) => {
    previewing.current = true
    document.body.setAttribute(PALETTE_ATTR, palette)
  }
  const card = (palette: Prefs['palette']) => {
    const swatch = PALETTE_SWATCHES[palette]
    return React.createElement(
      'button',
      {
        key: palette,
        type: 'button',
        className: 'dsh-deepcraft-picker-tile dsh-deepcraft-palette-card',
        'data-palette': palette,
        'data-active': palette === props.prefs.palette ? '' : undefined,
        'aria-pressed': palette === props.prefs.palette ? 'true' : 'false',
        disabled: props.disabled,
        onMouseEnter: () => preview(palette),
        onClick: () => {
          previewing.current = false
          props.write({ palette })
        },
      },
      React.createElement(
        'div',
        { className: 'dsh-deepcraft-palette-tile' },
        swatch === undefined
          ? React.createElement('div', { className: 'dsh-deepcraft-palette-half dsh-deepcraft-palette-host-tile' },
              React.createElement('span', { className: 'dsh-deepcraft-palette-sample' }, 'Aa'))
          : [React.createElement(SwatchHalf, { key: 'light', swatch: swatch.light }), React.createElement(SwatchHalf, { key: 'dark', swatch: swatch.dark })],
      ),
      React.createElement('span', { className: 'dsh-deepcraft-picker-tile-name' }, copy(`palette${palette.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('')}` as Parameters<typeof copy>[0])),
    )
  }
  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-picker-tile-grid dsh-deepcraft-palette-options', onMouseLeave: restore },
    ([...SKIN_PALETTES, PALETTE_HOST] as Prefs['palette'][]).map(card),
  )
}

/**
 * The settings page's Appearance tab: which palette paints the colours — with
 * the accent colour as that row's sub-row — the three font roles and the
 * shape, material and motion choices. Colours, type and material stay
 * independent; the brand, background, pet and conversation rows live on their
 * own tabs (contracts/settings.ts, D92).
 */
export function createSettingsAppearanceTab(): SettingsTab {
  function rows(view: SettingsView) {
    const prefs = view.prefs
    const write = view.write
    const controls = view.controls
    const motionOptions: SegmentOption<Prefs['motion']>[] = [
      { value: MOTION_SYSTEM, label: copy('motionSystem') },
      { value: MOTION_REDUCED, label: copy('motionReduced') },
      { value: MOTION_FULL, label: copy('motionFull') },
    ]
    const radiusOptions: SegmentOption<Prefs['materialRadius']>[] = [
      { value: MATERIAL_REFERENCE, label: copy('materialRadiusReference') },
      { value: MATERIAL_HOST, label: copy('materialHost') },
    ]
    const shadowOptions: SegmentOption<Prefs['materialShadow']>[] = [
      { value: MATERIAL_REFERENCE, label: copy('materialShadowReference') },
      { value: MATERIAL_SHADOWS_FLAT, label: copy('materialShadowFlat') },
      { value: MATERIAL_HOST, label: copy('materialHost') },
    ]
    const paperOptions: SegmentOption<Prefs['paperTexture']>[] = [
      { value: PAPER_OFF, label: copy('paperOff') },
      { value: PAPER_RICE, label: copy('paperRice') },
      { value: PAPER_COTTON, label: copy('paperCotton') },
      { value: PAPER_FINE, label: copy('paperFine') },
    ]
    const paperScopeOptions: SegmentOption<Prefs['paperScope']>[] = [
      { value: PAPER_SCOPE_DESKTOP, label: copy('paperScopeDesktop') },
      { value: PAPER_SCOPE_SCREEN, label: copy('paperScopeScreen') },
    ]
    const uiOptions: SegmentOption<Prefs['fontUi']>[] = [
      { value: FONT_HOST, label: copy('fontHost') },
      { value: FONT_UI_HARMONY, label: copy('fontHarmony') },
      { value: FONT_UI_INTER, label: copy('fontInter') },
      { value: FONT_UI_GEIST, label: copy('fontGeistSans') },
      { value: FONT_UI_FIXEL, label: copy('fontFixel') },
      { value: FONT_UI_ATKINSON, label: copy('fontAtkinson') },
      { value: FONT_UI_ANTHROPIC, label: copy('fontAnthropic') },
      { value: FONT_CUSTOM, label: copy('fontCustom') },
    ]
    const proseOptions: SegmentOption<Prefs['fontProse']>[] = [
      { value: FONT_FOLLOW, label: copy('fontFollowUi') },
      { value: FONT_PROSE_NOTO, label: copy('fontNotoSerif') },
      { value: FONT_PROSE_SOURCE, label: copy('fontSourceSerif') },
      { value: FONT_PROSE_LITERATA, label: copy('fontLiterata') },
      { value: FONT_PROSE_GARAMOND, label: copy('fontGaramond') },
      { value: FONT_PROSE_ANTHROPIC, label: copy('fontAnthropicSerif') },
      { value: FONT_CUSTOM, label: copy('fontCustom') },
    ]
    const codeOptions: SegmentOption<Prefs['fontCode']>[] = [
      { value: FONT_HOST, label: copy('fontHost') },
      { value: FONT_CODE_JETBRAINS, label: copy('fontJetBrains') },
      { value: FONT_CODE_GEIST, label: copy('fontGeistMono') },
      { value: FONT_CODE_FIRA, label: copy('fontFiraCode') },
      { value: FONT_CODE_COMMIT, label: copy('fontCommitMono') },
      { value: FONT_CODE_ANTHROPIC, label: copy('fontAnthropicMono') },
      { value: FONT_CUSTOM, label: copy('fontCustom') },
    ]
    const select = <V extends string>(value: V, options: SegmentOption<V>[], onChange: (value: V) => void) => React.createElement(
      'select',
      {
        className: 'dsh-deepcraft-settings-select',
        value,
        onChange: (event: React.ChangeEvent<HTMLSelectElement>) => onChange(event.currentTarget.value as V),
      },
      options.map(option => React.createElement('option', { key: option.value, value: option.value }, option.label)),
    )
    const customRow = (id: string, value: string, save: (value: string) => void, rank: number) => ({
      rank,
      node: controls.row(id, copy('fontCustomTitle'), copy('fontCustomDesc'), React.createElement(FontCustomInput, {
        value,
        placeholder: copy('fontCustomPlaceholder'),
        onSave: save,
      })),
    })
    const rows: SettingsRow[] = [
      {
        rank: 10,
        group: 'colors',
        node: controls.row(
          'palette',
          copy('paletteTitle'),
          copy('paletteDesc'),
          React.createElement(PalettePicker, { prefs, write }),
          { block: true },
        ),
      },
      { ...accentRow(view), group: 'colors' },
      {
        rank: 20,
        group: 'type',
        node: controls.row('fontUi', copy('fontUiTitle'), copy('fontUiDesc'), select(prefs.fontUi, uiOptions, value => { write({ fontUi: value }) })),
      },
      ...(prefs.fontUi === FONT_CUSTOM ? [{ ...customRow('fontUiCustom', prefs.fontUiCustom, value => { write({ fontUiCustom: value }) }, 21), group: 'type' as const }] : []),
      {
        rank: 22,
        group: 'type',
        node: controls.row('fontProse', copy('fontProseTitle'), copy('fontProseDesc'), select(prefs.fontProse, proseOptions, value => { write({ fontProse: value }) })),
      },
      ...(prefs.fontProse === FONT_CUSTOM ? [{ ...customRow('fontProseCustom', prefs.fontProseCustom, value => { write({ fontProseCustom: value }) }, 23), group: 'type' as const }] : []),
      {
        rank: 24,
        group: 'type',
        node: controls.row('fontCode', copy('fontCodeTitle'), copy('fontCodeDesc'), select(prefs.fontCode, codeOptions, value => { write({ fontCode: value }) })),
      },
      ...(prefs.fontCode === FONT_CUSTOM ? [{ ...customRow('fontCodeCustom', prefs.fontCodeCustom, value => { write({ fontCodeCustom: value }) }, 25), group: 'type' as const }] : []),
      {
        rank: 30,
        group: 'material',
        node: controls.row(
          'motion',
          copy('motionTitle'),
          null,
          controls.segment(motionOptions, prefs.motion, value => { write({ motion: value }) }),
        ),
      },
      {
        rank: 40,
        group: 'material',
        node: controls.row('materialRadius', copy('materialRadiusTitle'), copy('materialRadiusDesc'), controls.segment(radiusOptions, prefs.materialRadius, value => { write({ materialRadius: value }) })),
      },
      {
        rank: 50,
        group: 'material',
        node: controls.row('materialShadow', copy('materialShadowTitle'), copy('materialShadowDesc'), controls.segment(shadowOptions, prefs.materialShadow, value => { write({ materialShadow: value }) })),
      },
      {
        rank: 60,
        group: 'material',
        node: controls.row('materialGlass', copy('materialGlassTitle'), copy('materialGlassDesc'), controls.toggle(prefs.materialGlass, value => { write({ materialGlass: value }) })),
      },
      {
        rank: 70,
        group: 'material',
        node: controls.row('paperTexture', copy('paperTextureTitle'), copy('paperTextureDesc'), controls.segment(paperOptions, prefs.paperTexture, value => { write({ paperTexture: value }) })),
      },
      ...(prefs.paperTexture === PAPER_OFF ? [] : [
        {
          rank: 72,
          group: 'material' as const,
          node: controls.row('paperStrength', copy('paperStrengthTitle'), copy('paperStrengthDesc'), React.createElement(AmountControl, {
            ...view,
            disabled: false,
            pref: 'paperStrength',
            min: PAPER_STRENGTH_MIN,
            max: PAPER_STRENGTH_MAX,
            step: PAPER_STRENGTH_STEP,
            unit: '',
            label: copy('paperStrengthTitle'),
            format: value => copy('paperStrengthValue', { value }),
            onDraft: value => { document.body.setAttribute(PAPER_STRENGTH_ATTR, String(value)) },
          })),
        },
        {
          rank: 74,
          group: 'material' as const,
          node: controls.row('paperScope', copy('paperScopeTitle'), copy('paperScopeDesc'), controls.segment(paperScopeOptions, prefs.paperScope, value => { write({ paperScope: value }) })),
        },
      ]),
    ]
    return rows
  }
  return {
    id: 'appearance',
    label: () => copy('tabAppearance'),
    groups: [
      { id: 'colors', label: () => copy('groupColors') },
      { id: 'type', label: () => copy('groupType') },
      { id: 'material', label: () => copy('groupMaterial') },
    ],
    rows,
  }
}
