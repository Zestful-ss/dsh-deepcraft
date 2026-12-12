import * as React from 'react'
import { SUNLIGHT_STRENGTH_MAX, SUNLIGHT_STRENGTH_MIN, SUNLIGHT_STRENGTH_STEP } from '@dsh-deepcraft/contracts/prefs'
import { SUNLIGHT_STRENGTH_VAR } from '../../core/prefs'
import { AmountControl } from '../../shared/amount-control'
import { featureCopy } from '../../core/i18n'
import COPY from './sunlight.copy.json'
import type { SettingsRowView } from '../../core/feature'

/**
 * The Appearance tab's sunlight control: the strength slider under the
 * switch, drawn by the shared amount control. Its draft previews on the
 * document's own custom property, which the layer's opacity reads.
 */

/** One line of this feature's own interface copy. */
const copy = (key: keyof typeof COPY, params?: { value?: string | number }) => featureCopy(COPY, key, params)

export const controls = {
  sunlightStrength: (props: SettingsRowView) => React.createElement(AmountControl, {
    ...props,
    pref: 'sunlightStrength',
    min: SUNLIGHT_STRENGTH_MIN,
    max: SUNLIGHT_STRENGTH_MAX,
    step: SUNLIGHT_STRENGTH_STEP,
    property: SUNLIGHT_STRENGTH_VAR,
    unit: '',
    label: copy('sunlightStrengthTitle'),
    format: value => copy('sunlightPercent', { value: Math.round(value * 100) }),
  }),
}
