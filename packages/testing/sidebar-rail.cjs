#!/usr/bin/env node
/**
 * sidebar-rail.cjs — the sidebar rows as the host draws them (D66, D81).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * The skin keeps the host's own row height, spacing, icon and order; colours,
 * families and the corner rungs (D84) are its. The scenario reads every session
 * and workspace row with the skin's sheet on and off and compares the shape
 * that the sheet could move: display, position, spacing, border and the row's
 * box. The corner radius is left out on purpose — the material layer's ladder
 * re-rungs the tokens the rows read (D84), and the check earlier only passed
 * because the old ladder's middle rung happened to match the host's. Text that
 * wraps differently because a font arrived late is not a layout difference.
 */
'use strict'
const { withSkinSheetOff } = require('./lane.cjs')


/** Every row the host draws in the sidebar: its tree items and keyed rows. */
function readRows() {
  const rows = [...document.querySelectorAll('[data-slot="sidebar"] [role="treeitem"], [data-slot="sidebar"] [data-row-key]')]
  return rows.map((row) => {
    const style = getComputedStyle(row)
    const box = row.getBoundingClientRect()
    return {
      text: (row.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
      shape: {
        display: style.display,
        position: style.position,
        alignItems: style.alignItems,
        marginTop: style.marginTop,
        marginBottom: style.marginBottom,
        paddingTop: style.paddingTop,
        paddingRight: style.paddingRight,
        paddingBottom: style.paddingBottom,
        paddingLeft: style.paddingLeft,
        gap: style.gap,
        borderTopWidth: style.borderTopWidth,
        borderBottomWidth: style.borderBottomWidth,
      },
      box: { top: Math.round(box.top), left: Math.round(box.left), height: Math.round(box.height) },
    }
  })
}

/** The rows whose shape or box differs beyond a font's own rounding. */
function differences(before, after) {
  const out = []
  if (before.length !== after.length) out.push(`rows: ${before.length} → ${after.length}`)
  for (let i = 0; i < Math.min(before.length, after.length); i++) {
    for (const [property, value] of Object.entries(before[i].shape)) {
      if (after[i].shape[property] !== value) out.push(`row ${i} ${property}: ${value} → ${after[i].shape[property]}`)
    }
    for (const side of ['top', 'left', 'height']) {
      if (Math.abs(after[i].box[side] - before[i].box[side]) > 2) out.push(`row ${i} ${side}: ${before[i].box[side]} → ${after[i].box[side]}`)
    }
  }
  return out
}

function sidebarRailScenario({ check }) {
  return {
    script: 'greeting',
    prompt: 'hello there',
    async assert({ page, session, notes }) {
      const { withSheet, withoutSheet } = await withSkinSheetOff(page, () => page.evaluate(readRows), 300)
      notes.on = withSheet
      notes.off = withoutSheet
      const diff = differences(notes.on, notes.off)
      // The skin's sidebar presence is its own conversation blocks plus the
      // delete buttons it injects into host rows (D86, marked quiet); any
      // other node of its making inside the host's sidebar would be a redraw of
      // the host's own.
      notes.skinNodes = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('[data-slot="sidebar"] [class^="dsh-deepcraft-"], [data-slot="sidebar"] [class*=" dsh-deepcraft-"]')]
        const stray = nodes.filter((node) =>
          node.closest('.dsh-deepcraft-session-block') === null &&
          !(node.classList.contains('dsh-deepcraft-session-delete') && node.hasAttribute('data-dsh-deepcraft-quiet')))
        return { total: nodes.length, stray: stray.length }
      })
      return [
        check('侧栏里真的有宿主自己的会话行', notes.on.length > 0, `rows=${notes.on.length}`),
        check('插件给侧栏加的样式不改变宿主行的显示、定位、间距、边框与行盒',
          diff.length === 0, diff.slice(0, 6).join(' | ')),
        check('侧栏里插件只画自己的会话块，不碰宿主的节点',
          notes.skinNodes.stray === 0, JSON.stringify(notes.skinNodes)),
        check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { sidebarRailScenario }
