/**
 * palette-pins.cjs — the resolved Evergarden values the lane pins (D87/D88).
 *
 * One table, one writer: every scenario that has to name the palette's own
 * paint — the conversation shot's palette guard, the surface opacity stack,
 * the palette walk itself — reads it here, so a palette re-read (D88's dark
 * sky blue and neutral slate) is one edit instead of a sweep. The values are
 * the computed `rgb()` forms Chromium answers with, not the token table's hex.
 */
'use strict'

const EVERGARDEN = {
  /** `--dsh-deepcraft-canvas`, as a probe element computes it. */
  canvas: { light: 'rgb(248, 244, 237)', dark: 'rgb(56, 62, 67)' },
  /** `--dsw-alias-brand-primary`. */
  accent: { light: '#456A80', dark: '#93BCD8' },
  /** `--dsw-alias-button-primary-hover`. */
  hover: { light: '#3F6179', dark: '#A6C8DF' },
  /** `--dsh-deepcraft-link`, the prose link at rest. */
  prose: { light: '#456A80', dark: '#B9E2FF' },
}

module.exports = { EVERGARDEN }
