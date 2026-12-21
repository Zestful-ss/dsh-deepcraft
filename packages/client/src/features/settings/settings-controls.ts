import * as React from 'react'
import { PREFS } from '@dsh-deepcraft/contracts/prefs'
import { ROW_CONTROLS } from 'virtual:dsh-deepcraft/settings-controls'
import { SEGMENTS_CLASS, SEGMENT_CLASS } from '../../shared/segment-control'
import { settingsRowsOf } from '../../core/feature'
import { featureCopy } from '../../core/i18n'
import { sharedLine } from './copy'
import { createSlidingPill } from '../../shared/sliding-pill'
import type { Feature, FeatureSettingsRow, SettingsGroupId } from '../../core/feature'
import type { Prefs } from '../../constants'
import type { SettingsTabId } from '../../core/feature'

/**
 * The settings page's controls: the segmented control, the switch, the row
 * shell and the indented sub-row. Every tab builds its rows from these, so
 * the page reads as one control set whichever tab is open.
 *
 * The segmented controls reuse the shared `.dsh-deepcraft-segments` /
 * `.dsh-deepcraft-segment` classes and sliding highlight — the same control the
 * skin's other pickers use — so the surfaces read as one design instead
 * of two lookalikes.
 */

/**
 * One choice of a segmented control. Its value type is the preference's own, so
 * a control that writes one hands back a value the table carries.
 */
export interface SegmentOption<V extends string = string> {
  value: V
  label: string
}

/** The control builders createSettingsControls returns. */
export type SettingsControls = ReturnType<typeof createSettingsControls>

/** What a tab's rows are built from on every render of the page (settings.ts). */
export interface SettingsView {
  prefs: Prefs
  write(patch: Partial<Prefs>): void
  controls: SettingsControls
  /** The document body's current value for a row visibility attribute. */
  attribute(name: string): string | null
}

/** One row of a tab, with its place among the tab's rows and the switch rows the manifests add (D72). */
export interface SettingsRow {
  rank: number
  group?: SettingsGroupId
  node: React.ReactNode
}

/** One titled group inside a tab; its rows are ordered by rank within the group. */
export interface SettingsGroup {
  id: SettingsGroupId
  label(): string
}

/**
 * One tab of the settings page: its id, its strip label, the rows it writes
 * itself and, when the page it is open on calls for one, the line it opens
 * with.
 */
export interface SettingsTab {
  id: SettingsTabId
  label(): string
  groups?: readonly SettingsGroup[]
  rows(view: SettingsView): SettingsRow[]
  notice?(): string | null
}

/**
 * The tab's whole row list: its notice, then the rows the tab writes itself and
 * the rows the feature manifests place here, in rank order.
 */
export function tabRows(tab: SettingsTab, view: SettingsView) {
  const rows = [...tab.rows(view), ...featureRows(tab.id, view)]
  const groups = tab.groups ?? []
  const nodes: React.ReactNode[] = []
  if (groups.length === 0) {
    if (rows.some(row => row.group !== undefined)) throw new Error(`settings tab "${tab.id}" declares no groups but a row names one`)
    nodes.push(...rows.sort((a, b) => a.rank - b.rank).map(row => row.node))
  } else {
    const declared = new Set<string>(groups.map(group => group.id))
    for (const row of rows) {
      if (row.group === undefined || !declared.has(row.group)) throw new Error(`settings tab "${tab.id}" has a row outside its declared groups`)
    }
    for (const group of groups) {
      const members = rows.filter(row => row.group === group.id).sort((a, b) => a.rank - b.rank)
      if (members.length === 0) continue
      nodes.push(React.createElement('h3', { key: `group-${group.id}`, className: 'dsh-deepcraft-settings-group', 'data-group': group.id }, group.label()))
      nodes.push(...members.map(row => row.node))
    }
  }
  const notice = tab.notice === undefined ? null : tab.notice()
  if (notice === null) return nodes
  return [React.createElement('div', { key: 'notice', className: 'dsh-deepcraft-settings-notice dsh-deepcraft-settings-tab-notice', role: 'note' }, notice), ...nodes]
}

/**
 * One line of a row's copy: the owning feature's own line, or this page's own
 * for a line two features' rows share (D72).
 */
function rowLine(feature: Feature, key: string) {
  return feature.copy === undefined || feature.copy[key] === undefined ? sharedLine(key) : featureCopy(feature.copy, key)
}

/**
 * The rows the feature manifests declare for a tab (D72). The control follows
 * the preference's own declaration (packages/contracts/src/prefs.ts): a boolean
 * is an on/off switch, a choice a segmented control over the values the table
 * carries, each labelled by the row's own copy.
 *
 * A row refuses input and says why where it cannot act: one that only works
 * under another preference's values (`requires`), or one standing under a row
 * that cannot act either (`parent`: the switch above it is off, or that row is
 * itself waiting).
 */
function featureRows(tab: SettingsTabId, view: SettingsView): SettingsRow[] {
  const controls = view.controls
  const entries = settingsRowsOf(tab)
  const prefs = view.prefs
  const rowsByPref = new Map(entries.filter(({ row }) => row.pref !== undefined).map(({ row }) => [row.pref, row]))

  /**
   * Whether a preference is off: a switch stored `false`, or a choice stored
   * its own `off`.
   */
  function isOff(pref: keyof Prefs) {
    const stored = prefs[pref]
    return stored === false || stored === 'off'
  }

  /**
   * Whether a row cannot act right now: the preference it stands under is off,
   * the row above it cannot act either, or its own requirement is unmet.
   */
  function blocked(row: FeatureSettingsRow, seen: ReadonlySet<string>): boolean {
    if (row.pref !== undefined && isOff(row.pref)) return true
    if (row.parent !== undefined && !seen.has(row.parent)) {
      const parent = rowsByPref.get(row.parent)
      if (parent !== undefined && blocked(parent, new Set([...seen, row.parent]))) return true
    }
    return false
  }

  return entries.filter(({ row }) => (row.visibleWhen ?? []).every(condition => 'pref' in condition
    ? (condition.values as readonly (string | boolean | number)[]).includes(view.prefs[condition.pref] as string | boolean | number)
    : condition.values.includes(view.attribute(condition.attribute)))).map(({ feature, row }) => {
    const pref = row.pref
    const spec = pref === undefined ? undefined : PREFS[pref]
    const title = row.title === undefined ? null : rowLine(feature, row.title)
    const desc = row.desc === undefined ? '' : rowLine(feature, row.desc)
    const above = row.parent === undefined ? undefined : rowsByPref.get(row.parent)
    const parentBlocked = above !== undefined && blocked(above, new Set([row.parent as string]))
    const stored = pref === undefined ? undefined : view.prefs[pref]
    // The row's key and its values are the table's data: the clamp holds them.
    const write = (value: string | boolean) => { if (pref !== undefined) view.write({ [pref]: value } as Partial<Prefs>) }
    // The row's own value never disables it: that is what the reader changes.
    const off = parentBlocked
    // A row the feature draws itself renders its own control (D72); every other
    // row follows the preference's own type.
    const own = row.control === undefined ? undefined : ROW_CONTROLS[feature.id]?.[row.control]
    const control = own !== undefined
      ? React.createElement(own, { prefs: view.prefs, write: view.write, disabled: off })
      : spec?.type === 'boolean'
        ? controls.toggle(stored !== false, write, off)
        : controls.segment(
          (spec?.type === 'choice' ? spec.values : []).map((value: string) => ({ value, label: rowLine(feature, row.choiceLabels?.[value] ?? value) })),
          String(stored),
          write,
          off,
        )
    const description = row.desc === undefined ? null : desc
    // A pref-less action row names its key and control instead; the manifest
    // check refuses one that carries none of the three.
    const key = (row.key ?? pref ?? row.control)!
    const node = row.parent === undefined
      ? controls.row(key, title, description, control, {
        disabled: off,
        // A feature's own control is a grid of preview cards: it takes the
        // line under the row's text (or the whole row when it has none).
        block: own !== undefined,
      })
      : controls.subRow(key, title ?? '', description, control, !off)
    return { rank: row.rank, group: row.group, node }
  })
}

/**
 * One segmented control on the page, carrying the shared sliding highlight
 * (packages/client/src/shared/sliding-pill.ts). The group is React's, so the pill is
 * placed from a layout effect after every render — before the frame is
 * painted — and taken off when the group unmounts. `role` defaults to a
 * plain group; the tab strip passes `tablist`.
 */
export function ClaudeStyleSegmentGroup(props: { role?: string, className?: string, children?: React.ReactNode }) {
  const group = React.useRef<HTMLDivElement>(null)
  const pill = React.useRef<ReturnType<typeof createSlidingPill> | null>(null)
  React.useLayoutEffect(() => {
    pill.current = createSlidingPill('[data-active]')
    return () => {
      pill.current!.release()
      pill.current = null
    }
  }, [])
  React.useLayoutEffect(() => {
    pill.current!.sync(group.current)
  })
  const className = props.className ? `${SEGMENTS_CLASS} ${props.className}` : SEGMENTS_CLASS
  return React.createElement('div', { ref: group, className, role: props.role || 'group' }, props.children)
}

/**
 * One on/off switch: a button carrying the switch role and nothing but its knob
 * inside. The name comes from the row it sits in — `row()` hands it the row's
 * title — because a switch with no text of its own is announced as an
 * unlabelled switch.
 *
 * The knob bounces across only once the reader has pressed this switch: the
 * mark that arms the bounce is written by the press, so a page opening, a tab
 * switching back or a value arriving from elsewhere draws every knob at rest
 * (settings.css).
 */
export function ClaudeStyleSwitch(props: { on: boolean, onPick(value: boolean): void, disabled?: boolean, label?: string }) {
  const [moved, setMoved] = React.useState(false)
  return React.createElement(
    'button',
    {
      type: 'button',
      className: 'dsh-deepcraft-settings-switch',
      role: 'switch',
      disabled: props.disabled === true,
      'aria-checked': props.on ? 'true' : 'false',
      'aria-label': props.label,
      'data-on': props.on ? '' : undefined,
      'data-moved': moved ? '' : undefined,
      onClick() {
        setMoved(true)
        props.onPick(!props.on)
      },
    },
    React.createElement('span', { className: 'dsh-deepcraft-settings-switch-knob' }),
  )
}

/**
 * The control builders. They hold no state of their own: every value and
 * every write arrives through the arguments, so one set serves every tab.
 * @returns { segment, toggle, row, subRow }.
 */
export function createSettingsControls() {
  /**
   * A segmented control. `disabled` greys the whole group out and stops it
   * answering (a sub-row whose parent is off).
   */
  function segment<V extends string>(options: readonly SegmentOption<V>[], active: string, onPick: (value: V) => void, disabled?: boolean) {
    const buttons: React.ReactElement[] = []
    for (let i = 0; i < options.length; i++) {
      buttons.push(React.createElement(
        'button',
        {
          key: options[i].value,
          type: 'button',
          className: SEGMENT_CLASS,
          disabled: disabled === true,
          'data-active': options[i].value === active ? '' : undefined,
          'aria-pressed': options[i].value === active ? 'true' : 'false',
          onClick: (value => () => {
            if (value !== active) onPick(value)
          })(options[i].value),
        },
        options[i].label,
      ))
    }
    return React.createElement(ClaudeStyleSegmentGroup, null, buttons)
  }

  /** An on/off switch; `row()` names it after the row it lands in. */
  function toggle(on: boolean, onPick: (value: boolean) => void, disabled?: boolean) {
    return React.createElement(ClaudeStyleSwitch, { on, onPick, disabled })
  }

  /** A row's text half: the title over the description; a row whose control is the explanation (a preview card) carries no description. */
  function rowText(title: string, description: React.ReactNode) {
    return React.createElement(
      'div',
      { className: 'dsh-deepcraft-settings-row-text' },
      title === '' ? null : React.createElement('div', { className: 'dsh-deepcraft-settings-row-title' }, title),
      description === null ? null : React.createElement('div', { className: 'dsh-deepcraft-settings-row-desc' }, description),
    )
  }

  /**
   * One row: title and description on the left, the control on the right.
   * A block row stacks its control under the text across the row's full
   * width. A row carrying a segmented control is marked as such: that control
   * is wide, and the stylesheet keeps it on the right while it fits and gives it
   * the next line when it does not (settings.css). A disabled row is announced
   * as such; its control is built disabled by the caller and its description
   * says why.
   *
   * A row with no title is the option under the switch that turns it on (the
   * Motion tab's preview cards), whose own controls carry their accessible
   * names: with no description either it is the control alone, across the row,
   * and with a note it carries that line over the cards. `sub`
   * marks a titled row that belongs to the row above it the same way, so the
   * group keeps no hairline between its members.
   */
  function row(key: string, title: string | null, description: React.ReactNode, control: React.ReactNode, options?: { block?: boolean, disabled?: boolean, sub?: boolean }) {
    const classes = ['dsh-deepcraft-settings-row']
    if (options?.block) classes.push('dsh-deepcraft-settings-row-block')
    else if (React.isValidElement(control) && control.type === ClaudeStyleSegmentGroup) classes.push('dsh-deepcraft-settings-row-segment')
    // A row with no title is the option that belongs to
    // the switch above it, and `sub` is the same belonging for a titled row
    // (the precise status line under that switch): the stylesheet keeps the
    // group's members together, with no hairline between them (settings.css).
    if (options?.sub === true || title === null) classes.push('dsh-deepcraft-settings-row-sub')
    // The switch has no text of its own; its name is this row's title.
    const named = React.isValidElement(control) && control.type === ClaudeStyleSwitch
      ? React.cloneElement(control as React.ReactElement<{ label?: string }>, { label: title ?? '' })
      : control
    const disabled = options?.disabled === true
    return React.createElement(
      'div',
      { className: classes.join(' '), key, 'aria-disabled': disabled ? 'true' : undefined, 'data-disabled': disabled ? '' : undefined },
      title === null && description === null ? null : rowText(title ?? '', description),
      named,
    )
  }

  /**
   * A row that belongs to the row above it: indented under its parent, and
   * disabled while the parent is off. The control is built by the caller
   * with the same `disabled` flag, so it also refuses the keyboard.
   */
  function subRow(key: string, title: string, description: React.ReactNode, control: React.ReactNode, enabled: boolean) {
    const named = React.isValidElement(control) && control.type === ClaudeStyleSwitch
      ? React.cloneElement(control as React.ReactElement<{ label?: string }>, { label: title })
      : control
    return React.createElement(
      'div',
      {
        className: 'dsh-deepcraft-settings-row dsh-deepcraft-settings-row-sub',
        key,
        'aria-disabled': enabled ? undefined : 'true',
        'data-disabled': enabled ? undefined : '',
      },
      rowText(title, description),
      named,
    )
  }

  return { segment, toggle, row, subRow }
}
