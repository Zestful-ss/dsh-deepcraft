import * as React from 'react'
import type { SettingsRowView } from '../core/feature'

/**
 * One amount: a range input over the preference's declared bounds with the
 * value beside it (amount-control.css). The draft previews on the document and
 * the view's write lands on release or a keyboard step.
 */
export function AmountControl(props: SettingsRowView & {
  pref: 'wallpaperVisibility' | 'wallpaperBlur' | 'wallpaperVignette' | 'wallpaperGrain' | 'backgroundOpacity' | 'paperStrength' | 'sunlightStrength'
  min: number
  max: number
  step: number
  /** The custom property the draft previews through; a control whose preview is more than one property writes nothing here and answers in `onDraft`. */
  property?: string
  unit: '' | 'px'
  format(value: number): string
  /** Extra preview work a draft carries beyond the custom property — the opacity dial's factor and gate attribute. */
  onDraft?(value: number): void
  /** The control's accessible name; the settings rows label the group, so a slider inside one needs none. */
  label?: string
}) {
  const stored = props.prefs[props.pref]
  const [draft, setDraft] = React.useState<number | null>(null)
  React.useEffect(() => setDraft(null), [stored])
  const shown = draft ?? stored
  const apply = (value: number) => {
    if (props.property !== undefined) document.body.style.setProperty(props.property, `${value}${props.unit}`)
    props.onDraft?.(value)
  }
  const preview = (value: number) => {
    setDraft(value)
    apply(value)
  }
  const commit = (value: number) => props.write({ [props.pref]: value })
  return React.createElement(
    'div',
    { className: 'dsh-deepcraft-amount' },
    React.createElement('input', {
      type: 'range',
      className: 'dsh-deepcraft-amount-slider',
      min: props.min,
      max: props.max,
      step: props.step,
      value: shown,
      disabled: props.disabled,
      'aria-label': props.label,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => preview(Number(event.target.value)),
      onPointerUp: () => {
        if (draft !== null) commit(draft)
      },
      onKeyUp: (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
          commit(Number(event.currentTarget.value))
        }
      },
      onBlur: () => {
        if (draft !== null) commit(draft)
      },
    }),
    React.createElement('span', { className: 'dsh-deepcraft-amount-value' }, props.format(shown)),
  )
}
