#!/usr/bin/env node
/**
 * overlay-budget.cjs — the first-run dismissal's one budget, on the real host
 * (D66).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * `dismissOverlays` (packages/testing/dsh-web.cjs) answers the shell's overlays
 * before a scenario can reach the composer. A cold page mounts its first
 * overlay a moment after an empty quiet window, so the call goes a second round;
 * both rounds are one wait, sharing the buttons already pressed per dialog, the
 * actions spent and the clock the call started on.
 *
 * The walk opens the host's own settings dialog and reads the three answers off
 * the page: an action budget of zero presses nothing and gives up at the
 * deadline; a dialog that arrives after the first round is answered inside the
 * same budget, and the second round presses no more than the whole call's
 * allowance; and the dismissal that follows still closes nothing it cannot.
 */
'use strict'
const { dismissOverlays } = require('./dsh-web.cjs')
const { openSkinSettings } = require('./settings-route.cjs')

/** How far past its own deadline a call may answer: the last poll, a press and one settle. */
const SLACK_MS = 2500

/** Every visible host dialog, as the page itself counts them. */
const openDialogs = (page) => page.evaluate(() => Array.from(document.querySelectorAll('[role="dialog"]'))
  .filter((node) => node.checkVisibility() && node.getBoundingClientRect().width > 0).length)

/**
 * Count the presses that land inside a dialog, from the capture phase: the
 * presses the dismissal itself makes are the ones this reads, and the entry
 * that opens the dialog is not one of them.
 */
const countPresses = (page) => page.evaluate(() => {
  window.__overlayPresses = 0
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[role="dialog"]') !== null) window.__overlayPresses += 1
  }, true)
})

const presses = (page) => page.evaluate(() => window.__overlayPresses ?? 0)

function overlayBudgetScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    deadlineMs: 360000,
    async beforeSend({ page }) {
      await countPresses(page)
      // Nothing open: the call answers at once rather than waiting its whole budget.
      const quietStart = Date.now()
      read.quiet = { closed: await dismissOverlays(page, { settleMs: 4000 }), elapsed: Date.now() - quietStart, dialogs: await openDialogs(page) }
      await openSkinSettings(page)
      read.opened = await openDialogs(page)
      // The presses are counted from the call's own start: the entry that
      // opened the dialog is not the dismissal's.
      await countPresses(page)
      const zeroStart = Date.now()
      read.zeroBudget = { closed: await dismissOverlays(page, { limit: 0, settleMs: 2500, quietMs: 300 }) }
      read.zeroBudget.elapsed = Date.now() - zeroStart
      read.zeroBudget.presses = await presses(page)
      read.zeroBudget.dialogs = await openDialogs(page)
      // The late dialog: the call's first round finds nothing, the dialog mounts
      // while the second round is still inside the one budget, and the whole
      // call may press three times at most (limit × 3) however many rounds it takes.
      await page.keyboard.press('Escape')
      await page.waitForTimeout(600)
      await countPresses(page)
      const lateStart = Date.now()
      const late = dismissOverlays(page, { limit: 1, settleMs: 5000, quietMs: 250 })
      await page.waitForTimeout(700)
      const lateOpened = openSkinSettings(page)
      const lateClosed = await late
      await lateOpened
      read.late = { closed: lateClosed, elapsed: Date.now() - lateStart, presses: await presses(page), dialogs: await openDialogs(page) }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(500)
      read.afterEscape = await openDialogs(page)
    },
    async assert({ session }) {
      const problems = session.problems.filter((line) => !/Failed to load resource/.test(line))
      return [
        check('没有遮罩在页面上时直接判定已收起，不耗完整个预算',
          read.quiet?.closed === true && read.quiet.dialogs === 0 && read.quiet.elapsed < 4000,
          JSON.stringify(read.quiet)),
        check('宿主的设置对话框打开后，动作额度为零时一次也不按',
          read.opened === 1 && read.zeroBudget?.presses === 0,
          JSON.stringify({ opened: read.opened, presses: read.zeroBudget?.presses })),
        check('动作额度为零时按预算到点退出，判定为未收起而不是等到两倍时限',
          read.zeroBudget?.closed === false && read.zeroBudget.elapsed >= 2500 && read.zeroBudget.elapsed < 2500 + SLACK_MS && read.zeroBudget.dialogs === 1,
          JSON.stringify({ closed: read.zeroBudget?.closed, elapsed: read.zeroBudget?.elapsed, dialogs: read.zeroBudget?.dialogs })),
        check('迟到的弹窗在同一个预算内被第二轮按下，整次调用不越过时限',
          read.late?.presses > 0 && read.late.elapsed >= 700 && read.late.elapsed <= 5000 + SLACK_MS,
          JSON.stringify({ closed: read.late?.closed, elapsed: read.late?.elapsed, presses: read.late?.presses })),
        check('两轮共用动作额度：整次调用按下的次数不超过额度的三倍',
          read.late?.presses <= 3 && read.late.presses > 0,
          JSON.stringify({ presses: read.late?.presses })),
        check('走查结束时宿主的对话框已经关闭', read.afterEscape === 0, JSON.stringify({ dialogs: read.afterEscape })),
        check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { overlayBudgetScenario }
