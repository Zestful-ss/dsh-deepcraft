#!/usr/bin/env node
/**
 * overlay-budget.cjs — the first-run dismissal's deadline and action allowance
 * (D66), using the host's own settings dialog as the overlay.
 *
 * The assertions read what the page itself can answer: which clicks the walk
 * delivered, in which pass, and which dialogs are open when it ends. The
 * deadline is the dismissal's own contract, so it is proven by outcome — a
 * quiet window that cannot fit inside the call must fail — never by the
 * runner's clock (D66).
 */
'use strict'
const { dismissOverlays } = require('./dsh-web.cjs')
const { openHostSettingsDialog } = require('./settings-route.cjs')

const DIALOG = '[role="dialog"]'

/** Count click events delivered to dialog buttons. Opening a dialog uses a button outside it. */
function observeClicks(page) {
  return page.evaluateHandle((selector) => {
    const clicks = { count: 0 }
    const listener = (event) => {
      if (event.target instanceof Element && event.target.closest(`${selector} button`) !== null) clicks.count += 1
    }
    document.addEventListener('click', listener, true)
    return { clicks, stop: () => document.removeEventListener('click', listener, true) }
  }, DIALOG)
}

function overlayBudgetScenario({ check }) {
  const read = {}
  return {
    script: 'greeting',
    prompt: 'hello there',
    async beforeSend({ page }) {
      const dialog = page.locator(`${DIALOG}:visible`)
      const probe = await observeClicks(page)
      const events = () => probe.evaluate(state => state.clicks.count)
      const waitClicks = (count) => page.waitForFunction(({ state, count }) => state.clicks.count >= count,
        { state: probe, count }, { timeout: 10000 })
      const reopen = async () => {
        await dialog.waitFor({ state: 'hidden' })
        await openHostSettingsDialog(page)
      }
      const measure = async (options) => {
        const before = await events()
        const closed = await dismissOverlays(page, { ...options, selector: DIALOG })
        return { closed, dialogs: await dialog.count(), clicks: await events() - before }
      }
      try {
        read.quiet = await measure({ settleMs: 4000, quietMs: 400 })

        await openHostSettingsDialog(page)
        read.zero = await measure({ limit: 0, settleMs: 2000 })
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'hidden' })

        let arrivedDuringRetry = false
        read.late = await measure({ limit: 1, settleMs: 5000, quietMs: 400, beforeRetry: async () => {
          arrivedDuringRetry = await dialog.count() === 0
          await openHostSettingsDialog(page)
        } })
        read.late.arrivedDuringRetry = arrivedDuringRetry

        await openHostSettingsDialog(page)
        const before = await events()
        async function spendRemainingActions() {
          // The second dialog opens at the retry boundary. Reopen after its
          // close and again after the third close to reach the shared limit.
          await waitClicks(before + 2)
          await reopen()
          await waitClicks(before + 3)
          await reopen()
        }
        const [exhausted] = await Promise.all([
          measure({ limit: 1, settleMs: 6500, quietMs: 1200, beforeRetry: reopen }),
          spendRemainingActions(),
        ])
        read.exhausted = exhausted
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'hidden' })

        // An empty page the whole way, with the quiet window longer than the
        // call itself: nothing can settle, so the deadline answer is false even
        // though every poll reads an empty page.
        read.deadline = await measure({ settleMs: 500, quietMs: 1000 })
      } finally {
        await probe.evaluate(state => state.stop())
        await probe.dispose()
        if (await dialog.count() > 0) await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'hidden' })
      }
    },
    async assert({ session }) {
      return [
        check('页面没有弹窗时两个安静窗口都完成且没有点击',
          read.quiet.closed && read.quiet.dialogs === 0 && read.quiet.clicks === 0,
          JSON.stringify(read.quiet)),
        check('动作额度为零时弹窗保持打开且没有点击',
          !read.zero.closed && read.zero.dialogs === 1 && read.zero.clicks === 0,
          JSON.stringify(read.zero)),
        check('在两轮交界开启的宿主弹窗由第二轮关闭',
          read.late.arrivedDuringRetry && read.late.closed && read.late.dialogs === 0 && read.late.clicks === 1,
          JSON.stringify(read.late)),
        check('两轮共用三次关闭动作，第四次开启时保留弹窗',
          !read.exhausted.closed && read.exhausted.dialogs === 1 && read.exhausted.clicks === 3,
          JSON.stringify(read.exhausted)),
        check('空页面在安静窗口走不完时按截止时间失败',
          !read.deadline.closed && read.deadline.dialogs === 0 && read.deadline.clicks === 0,
          JSON.stringify(read.deadline)),
        check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { overlayBudgetScenario }
