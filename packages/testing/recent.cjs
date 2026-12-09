#!/usr/bin/env node
/**
 * recent.cjs — the sidebar's recent block and its delete action, on a real host
 * (D85).
 *
 * The scenario reads the block at the very top of the session section, opens one
 * conversation from it, pins it, and deletes idle conversations from the host's
 * own workspace row and from the recent block: each card names the conversation
 * and the row goes. The running-turn refusal is the smoke lane's
 * (packages/testing/smoke/host-half.cjs drives the route against a scratch home),
 * and the 24-hour window is the unit lane's (select.test.ts); this walk proves the
 * block is on the page, in place, and wired to the host's own session data.
 */
'use strict'
const { sendPrompt, waitForTurn } = require('./prompt.cjs')
const { openRow, rowsOf, shownSession, startSession, waitForRows } = require('./session-ui.cjs')

/** The skin's block and the host's own conversation markers. */
const SKIN = {
  block: '.dsh-deepcraft-session-block-recent',
  pinsBlock: '.dsh-deepcraft-session-block-pins',
  row: '.dsh-deepcraft-session-row',
  title: '.dsh-deepcraft-session-title',
  menu: '.dsh-deepcraft-session-menu',
  trash: '.dsh-deepcraft-session-delete',
  card: '.dsh-deepcraft-session-delete-card',
  confirm: '.dsh-deepcraft-session-delete-danger',
  note: '.dsh-deepcraft-session-delete-note',
}
const HOST = {
  composer: '[data-composer-input]',
  conversation: '[data-conversation-session]',
  // The host's own + on its workspace row, the entry the pinned walk also uses.
  workspaceRow: '[data-row-key^="workspace:"]',
  sessionRow: '[data-row-key^="session:"]',
  menu: 'body > [role="menu"]',
  menuItem: '[role="menuitem"]',
}

function recentScenario({ check }) {
  return {
    script: 'greeting',
    prompt: 'hello from the first conversation',
    async assert({ page, session }) {
      const checks = []
      const first = await shownSession(page)
      await waitForRows(page, SKIN.block, [first])
      const order = await rowsOf(page, SKIN.block)
      const heading = await page.locator(`${SKIN.block} .dsh-deepcraft-session-heading`).innerText().catch(() => '')
      // The block is the section's first child: above the pinned aggregate and
      // the host's own workspace groups.
      const placement = await page.evaluate((block) => {
        const node = document.querySelector(block)
        const section = node?.parentElement
        return { first: section?.firstElementChild === node, treeAfter: node?.nextElementSibling !== null }
      }, SKIN.block)
      checks.push(check('侧栏最上面出现最近会话块，列出当天这条会话',
        order.join() === first && /24|最近|Recent/.test(heading) && placement.first && placement.treeAfter,
        JSON.stringify({ order, heading, placement })))

      // A second conversation, newer than the first, takes the top row.
      const second = await startSession(page, first, async () => {
        const row = page.locator(HOST.workspaceRow).first()
        await row.hover()
        await row.locator('button').nth(1).click()
      })
      await sendPrompt(page, 'hello from the second conversation')
      await waitForTurn(page)
      await waitForRows(page, SKIN.block, [second, first])
      checks.push(check('新动过的会话排在最前', (await rowsOf(page, SKIN.block)).join() === [second, first].join(), JSON.stringify(await rowsOf(page, SKIN.block))))

      // A row opens its conversation.
      await openRow(page, `${SKIN.block} ${SKIN.row}[data-session-id="${first}"]`, first)
      checks.push(check('块里的一行按下后打开对应会话', await shownSession(page) === first, await shownSession(page)))

      /** Wait until the recent block holds exactly these ids, in order. */
      const waitRows = (ids) => page.waitForFunction((args) => {
        const rows = [...document.querySelectorAll(`${args.block} ${args.row}`)]
          .map((node) => node.getAttribute('data-session-id') ?? '')
        return rows.join() === args.ids.join()
      }, { block: SKIN.block, row: SKIN.row, ids }, { timeout: 15000 }).catch(() => {})

      // Pin the first conversation through its row menu: the pinned block's
      // row carries the same delete button (its deletion runs on the route's
      // unpin; here only its presence is read).
      const firstRow = page.locator(`${SKIN.block} ${SKIN.row}[data-session-id="${first}"]`)
      await firstRow.locator(SKIN.menu).click()
      await page.locator(HOST.menu).waitFor({ state: 'visible', timeout: 10000 })
      await page.locator(HOST.menu).locator(HOST.menuItem).filter({ hasText: /置顶会话|Pin/ }).first().click()
      await waitForRows(page, SKIN.pinsBlock, [first])
      const pinTrash = await page.locator(`${SKIN.pinsBlock} ${SKIN.row}[data-session-id="${first}"] ${SKIN.trash}`).count()
      checks.push(check('置顶块的会话行带删除键', pinTrash === 1, `trash=${pinTrash}`))

      // The host's own workspace row carries the delete button too (D86):
      // delete the second, idle conversation from there. Its card names it,
      // the recent row goes at once, and after a reload the host row is gone
      // with the stored record.
      const secondTitle = await page.locator(`${SKIN.block} ${SKIN.row}[data-session-id="${second}"] ${SKIN.title}`).innerText()
      const hostRow = page.locator(`${HOST.sessionRow}[data-row-key="session:${second}"]`).first()
      await hostRow.waitFor({ state: 'attached', timeout: 20000 })
      await hostRow.hover()
      const hostTrash = hostRow.locator(SKIN.trash).first()
      await hostTrash.waitFor({ state: 'visible', timeout: 10000 })
      await hostTrash.click()
      await page.locator(SKIN.card).waitFor({ state: 'visible', timeout: 10000 })
      const hostNote = await page.locator(SKIN.note).innerText()
      await page.locator(SKIN.confirm).click()
      await waitRows([first])
      const recentAfterHostDelete = await rowsOf(page, SKIN.block)
      // The live agent keeps its summary in the host list until the host
      // process ends, so the host row itself is hidden by this page for the
      // rest of its session rather than removed by the host (D86).
      await page.waitForFunction((selector) => {
        const node = document.querySelector(selector)
        return node !== null && getComputedStyle(node).display === 'none'
      }, `${HOST.sessionRow}[data-row-key="session:${second}"]`, { timeout: 15000 }).catch(() => {})
      const hostRowHidden = await page.locator(`${HOST.sessionRow}[data-row-key="session:${second}"]`)
        .evaluate((node) => getComputedStyle(node).display === 'none').catch(() => false)
      checks.push(check('宿主工作区行的删除键删掉已结束的会话，该行在本页会话内隐藏',
        hostNote.includes(secondTitle) && recentAfterHostDelete.join() === first && hostRowHidden,
        JSON.stringify({ hostNote, secondTitle, recentAfterHostDelete, hostRowHidden })))

      // Delete on the recent block: the first conversation is opened and idle
      // (its turn finished long ago), so the confirm deletes it in this
      // process, without a restart.
      if (await shownSession(page) !== first) {
        await openRow(page, `${SKIN.block} ${SKIN.row}[data-session-id="${first}"]`, first)
      }
      const firstTitle = await page.locator(`${SKIN.block} ${SKIN.row}[data-session-id="${first}"] ${SKIN.title}`).innerText()
      await page.locator(`${SKIN.block} ${SKIN.row}[data-session-id="${first}"] ${SKIN.trash}`).click()
      await page.locator(SKIN.card).waitFor({ state: 'visible', timeout: 10000 })
      const note = await page.locator(SKIN.note).innerText()
      await page.locator(SKIN.confirm).click()
      await waitRows([])
      const gone = !(await rowsOf(page, SKIN.block)).includes(first)
      await page.keyboard.press('Escape')
      await page.locator(SKIN.card).waitFor({ state: 'detached', timeout: 10000 }).catch(() => {})
      checks.push(check('确认卡写着会话名，已结束的会话可直接删除',
        note.includes(firstTitle) && gone,
        JSON.stringify({ note, firstTitle, gone })))

      // The refusal is the host's own 409, logged by the browser as a failed load.
      const problems = session.problems.filter((line) => !/status of 409/.test(line))
      checks.push(check('控制台没有异常', problems.length === 0, problems.slice(0, 3).join(' | ')))
      return checks
    },
  }
}

module.exports = { recentScenario }
