#!/usr/bin/env node
/**
 * conversation-progress.cjs — the Codex conversation preset and running-turn
 * progress view on the real host (D90).
 *
 * The script pauses at checkpoints a model call can reach: the second reply's
 * tool arguments, the third reply's thinking, the two replies of the second
 * turn and the stopped third turn's thinking. The walk reads the host's own
 * settings, the plugin's settings row, the conversation rows a reader sees,
 * and the frame sequence across the handoff to the host's completion control.
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { bound } = require('./bounds.cjs')
const { recordUntil, settlePage } = require('./lane.cjs')
const { openSettingsTab, openSkinSettings } = require('./settings-route.cjs')
const { sendPrompt } = require('./prompt.cjs')
const { PNG_BASE64 } = require('./media-fixture.cjs')
const { openRow, shownSession, startSession } = require('./session-ui.cjs')
const { waitForSkin, dismissOverlays } = require('./dsh-web.cjs')
const {
  COPY, SELECTORS, checkpointFor, conversationRequests, currentTurn, openNativeDetails, openSkinSettingsNarrow,
  readChatConfig, readPresentation, readSettingsControl, setFoldedRepliesToAll, startSignals,
  waitFor, waitForAggregated, waitForConfig, waitForFocusedTurn, waitForLiveAction, waitForTurnControl,
} = require('./conversation-progress-helpers.cjs')

const FOLLOW_MAX_GAP = bound('laneFollowMaxGapPx')

function conversationProgressScenario({ check: makeCheck }) {
  const evidence = {}
  let signals = null
  const readHandoff = (arg) => {
    const running = document.querySelector(arg.running) !== null
    const history = document.querySelector(arg.history) !== null
    const turnProcess = document.querySelector(arg.turnProcess) !== null
    const flow = document.querySelector(arg.flow)
    const scroller = document.querySelector(arg.scroll)
    const oldVisible = flow === null ? false : flow.innerText.includes(arg.oldText)
    return {
      done: !running && turnProcess && !history,
      running,
      history,
      turnProcess,
      oldVisible,
      gap: scroller === null ? null : Math.round(scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop),
      following: document.querySelector(arg.following) !== null,
    }
  }

  return {
    script: {
      conversation: [
        {
          thinking: ['phase-one'],
          text: ['先查找时序图。'],
          tool: { name: 'glob', input: { pattern: '*.png' } },
        },
        {
          thinking: ['phase-two'],
          text: ['正在核对时序图。'],
          tool: { name: 'read_image', input: { file_path: 'diag1.png' } },
          checkpoint: checkpointFor('reply2:arguments', 'arguments'),
        },
        {
          thinking: ['phase-three'],
          text: ['检查结束。', '两处标记已列出。'],
          checkpoint: checkpointFor('reply3:thinking', 'thinking'),
        },
        {
          tool: { name: 'glob', input: { pattern: '*.json' } },
          checkpoint: checkpointFor('reply4:arguments', 'arguments'),
        },
        {
          text: ['继续检查文件。'],
          tool: { name: 'glob', input: { pattern: '*.png' } },
          checkpoint: checkpointFor('reply5:arguments', 'arguments'),
        },
        {
          text: ['检查完成。', '文件清单已核对。'],
        },
        {
          thinking: ['phase-catalog'],
          text: ['核对清单。'],
          tool: { name: 'glob', input: { pattern: '*' } },
        },
        {
          thinking: ['phase-stop'],
          checkpoint: checkpointFor('reply8:thinking', 'thinking'),
        },
      ],
      auxiliary: { text: ['会话进度测试'] },
    },
    prompt: 'inspect the diagram',
    viewport: { width: 1280, height: 900 },
    deadlineMs: 360000,
    profilePatch: [
      '- id: ui-chat',
      '  config:',
      '    transcriptView: verbose',
      '    collapseTiming: next-input',
      '    foldedReplies: all',
      '    performanceUsage: compact',
      '    linkOpening: new-tab',
    ],
    prepareHome(home) {
      const workspace = path.join(home, 'workspace')
      fs.mkdirSync(workspace, { recursive: true })
      fs.writeFileSync(path.join(workspace, 'diag1.png'), Buffer.from(PNG_BASE64, 'base64'))
    },
    async beforeSend(context) {
      const { page, home } = context
      signals = startSignals()
      const initial = { transcriptView: 'verbose', collapseTiming: 'next-input', foldedReplies: 'all', performanceUsage: 'compact', linkOpening: 'new-tab' }
      evidence.beforeOpen = readChatConfig(home)
      await dismissOverlays(page)
      await openSkinSettings(page)
      await openSettingsTab(page, 'conversation')
      await page.locator(SELECTORS.action).first().waitFor({ state: 'visible', timeout: 15000 })
      evidence.afterOpen = readChatConfig(home)
      const applyButton = page.locator(SELECTORS.action).filter({ hasText: COPY.apply }).first()
      await applyButton.waitFor({ state: 'visible', timeout: 10000 })
      evidence.applyDisabledBefore = await applyButton.isDisabled()
      await applyButton.click()
      evidence.afterApply = await waitForConfig(home, {
        transcriptView: 'standard', collapseTiming: 'completion', foldedReplies: 'final',
      }, 'apply Codex preset')
      await page.locator(SELECTORS.action).filter({ hasText: COPY.disable }).first().waitFor({ state: 'visible', timeout: 15000 })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await waitForSkin(page)
      await dismissOverlays(page)
      evidence.afterReloadConfig = readChatConfig(home)
      await openSkinSettings(page)
      await openSettingsTab(page, 'conversation')
      await page.locator(SELECTORS.action).filter({ hasText: COPY.disable }).first().waitFor({ state: 'visible', timeout: 15000 })
      evidence.reloadControl = await readSettingsControl(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
      evidence.initialConfig = initial
    },
    async duringTurn(context) {
      const { page } = context
      try {
        await signals.gate('reply2:arguments').arrival()
        await waitForLiveAction(page, 'readImage', 'diag1.png')
        await waitForFocusedTurn(page, '正在核对时序图。')
        evidence.firstAction = await readPresentation(page, { latestText: '正在核对时序图。' })
        const history = page.locator(SELECTORS.history).first()
        await history.focus()
        await page.keyboard.press('Enter')
        await waitFor(page, (selector) => document.querySelector(selector)?.getAttribute('aria-expanded') === 'true', SELECTORS.history, 'reveal earlier on Enter')
        evidence.firstRevealed = await readPresentation(page, { latestText: '正在核对时序图。' })
        evidence.revealOrder = await page.evaluate(() => {
          const flow = document.querySelector('[data-chat-flow]')
          if (flow === null) return null
          const shown = (element) => element instanceof Element && element.checkVisibility() && element.getBoundingClientRect().height > 0
          const find = (needle) => {
            const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT)
            for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
              if (!(node.textContent ?? '').includes(needle)) continue
              const parent = node.parentElement
              if (parent !== null && shown(parent)) return parent
            }
            return null
          }
          const first = find('先查找时序图。')
          const second = find('正在核对时序图。')
          if (first === null || second === null) return null
          return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        })
        // Open the earlier groups and their thinking and glob rows through the host's own controls.
        const openedGroup = await openNativeDetails(page)
        await waitFor(page, () => {
          const flow = document.querySelector('[data-chat-flow]')
          return flow !== null && flow.innerText.includes('phase-one')
        }, null, 'earlier thought body visible')
        evidence.openedThought = await page.evaluate(() => {
          const flow = document.querySelector('[data-chat-flow]')
          if (flow === null) return { group: false, thought: false, glob: false, globRow: null }
          const globRow = [...document.querySelectorAll('[data-tool="glob"][data-state]')]
            .find((row) => row instanceof Element && row.checkVisibility() && row.getBoundingClientRect().height > 0) ?? null
          const text = flow.innerText
          return {
            group: true,
            thought: text.includes('phase-one'),
            glob: globRow !== null && globRow.getAttribute('data-state') === 'ok',
            globRow: globRow === null ? null : globRow.getAttribute('data-state'),
          }
        })
        evidence.globExpanded = await page.evaluate(() => {
          const globRow = [...document.querySelectorAll('[data-tool="glob"][data-state]')]
            .find((row) => row instanceof Element && row.checkVisibility() && row.getBoundingClientRect().height > 0) ?? null
          if (globRow === null) return null
          const row = globRow.querySelector('[data-disclosure-header] > [data-disclosure-row]')
          return {
            expanded: row === null ? null : row.getAttribute('aria-expanded'),
            state: globRow.getAttribute('data-state'),
            text: (globRow.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
          }
        })
        evidence.openedGroup = openedGroup
        signals.gate('reply2:arguments').release()
        await signals.gate('reply3:thinking').arrival()
        await waitFor(page, () => {
          const shown = (element) => element instanceof Element && element.checkVisibility() && element.getBoundingClientRect().height > 0
          for (const button of document.querySelectorAll('button[data-process-activity]')) {
            if (button.getAttribute('data-process-activity') !== 'thinking' || !shown(button)) continue
            if (button.querySelector(':scope > [data-shimmer]') !== null && (button.innerText ?? '').includes('phase-three')) return true
          }
          return false
        }, null, 'third thinking header visible')
        evidence.thirdThinkingExpanded = await readPresentation(page, { latestText: '正在核对时序图。' })
        const revealButton = page.locator(SELECTORS.history).first()
        await revealButton.focus()
        await page.keyboard.press('Space')
        await waitFor(page, (args) => {
          const button = document.querySelector(args.history)
          if (button === null || button.getAttribute('aria-expanded') !== 'false') return false
          const marker = document.querySelector(args.thinkingMark)
          if (marker === null || !marker.checkVisibility()) return false
          const label = marker.querySelector(`:scope > ${args.label}`)
          const visible = label !== null && label.checkVisibility() && label.getBoundingClientRect().height > 0
          const shown = (element) => element instanceof Element && element.checkVisibility() && element.getBoundingClientRect().height > 0
          return visible && shown(marker) && !(marker.innerText ?? '').includes('phase-three')
        }, SELECTORS, 'collapsed thinking label')
        evidence.thirdThinkingCollapsed = await readPresentation(page, { latestText: '正在核对时序图。' })
        const framesPromise = recordUntil(
          page,
          readHandoff,
          (frames) => frames.some((frame) => frame.done),
          { ...SELECTORS, history: SELECTORS.history, following: '[data-chat-following-tail]', oldText: '先查找时序图。' },
          30000,
          'native completion handoff',
        )
        signals.gate('reply3:thinking').release()
        const frames = await framesPromise
        const following = frames.filter((frame) => frame.following)
        const gaps = following.map((frame) => frame.gap).filter((gap) => typeof gap === 'number')
        evidence.handoff = {
          frames: frames.length,
          done: frames.some((frame) => frame.done),
          oldVisibleFrames: frames.filter((frame) => frame.oldVisible).length,
          followingFrames: following.length,
          maxFollowGap: gaps.length === 0 ? 0 : Math.max(...gaps),
        }
      } finally {
        signals.releaseArrived()
      }
    },
    async afterTurn(context) {
      const { page, home, requests } = context
      try {
        await settlePage(page)
        evidence.turn1Done = await readPresentation(page, { latestText: '检查结束。' })
        evidence.turn1FinalCounts = await page.evaluate(() => {
          const flow = document.querySelector('[data-chat-flow]')
          const text = flow === null ? '' : flow.innerText
          const count = (needle) => text.split(needle).length - 1
          return {
            first: count('检查结束。'),
            second: count('两处标记已列出。'),
            oldHidden: !text.includes('先查找时序图。') && !text.includes('正在核对时序图。'),
            turnProcessCount: document.querySelectorAll('button[data-turn-process]').length,
          }
        })
        evidence.turn1Requests = conversationRequests(requests)
        // Expand the settled turn with the host's own control and open every disclosure.
        await page.locator(SELECTORS.turnProcess).first().click()
        await waitFor(page, (selector) => document.querySelector(selector)?.getAttribute('aria-expanded') === 'true', SELECTORS.turnProcess, 'expand settled turn')
        await page.waitForTimeout(250)
        evidence.nativeClicks = await openNativeDetails(page)
        evidence.turn1Expanded = await page.evaluate(() => {
          const flow = document.querySelector('[data-chat-flow]')
          const text = flow === null ? '' : flow.innerText
          const readImage = document.querySelector('[data-tool="read_image"][data-state]')
          const glob = document.querySelector('[data-tool="glob"][data-state]')
          return {
            firstExplanation: text.includes('先查找时序图。'),
            secondExplanation: text.includes('正在核对时序图。'),
            phaseOne: text.includes('phase-one'),
            phaseTwo: text.includes('phase-two'),
            thinkingRows: document.querySelectorAll('[data-variant="think"]').length,
            globState: glob === null ? null : glob.getAttribute('data-state'),
            globText: glob === null ? '' : (glob.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
            readImageState: readImage === null ? null : readImage.getAttribute('data-state'),
            readImageText: readImage === null ? '' : (readImage.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
            readImageExpanded: readImage === null ? null : readImage.querySelector('[data-disclosure-header] > [data-disclosure-row]')?.getAttribute('aria-expanded') ?? null,
            finalStillOnce: text.split('检查结束。').length - 1,
          }
        })
        evidence.turn1RequestsAfterExpand = conversationRequests(requests)
        await page.locator(SELECTORS.turnProcess).first().click()
        await waitFor(page, (selector) => document.querySelector(selector)?.getAttribute('aria-expanded') === 'false', SELECTORS.turnProcess, 'collapse settled turn')
        await page.waitForTimeout(200)
        evidence.turn1Collapsed = await readPresentation(page, { latestText: '检查结束。' })

        // Turn two: re-expand the first turn, go narrow, dark and reduced-motion, detach follow.
        await page.locator(SELECTORS.turnProcess).first().click()
        await waitFor(page, (selector) => document.querySelector(selector)?.getAttribute('aria-expanded') === 'true', SELECTORS.turnProcess, 're-expand first turn')
        await page.setViewportSize({ width: 390, height: 640 })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
        await page.waitForTimeout(250)
        await openNativeDetails(page)
        evidence.narrowBeforeScroll = await readPresentation(page)
        await sendPrompt(page, '检查文件')
        await signals.gate('reply4:arguments').arrival()
        await waitForLiveAction(page, 'search', '*.json')
        const scroller = page.locator(SELECTORS.scroll).first()
        const box = await scroller.boundingBox()
        if (box !== null) {
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
          await page.mouse.wheel(0, -3000)
        }
        await page.waitForTimeout(300)
        evidence.narrowScrolled = await readPresentation(page, { latestText: '' })
        evidence.turn2Action = await readPresentation(page, { latestText: '' })
        evidence.turn2RequestsAtAction = conversationRequests(requests)
        evidence.turn2ExpandedFirst = await page.evaluate(() => {
          const button = document.querySelector('button[data-turn-process="1"]')
          return button === null ? null : button.getAttribute('aria-expanded')
        })
        await signals.gate('reply4:arguments').release()
        await signals.gate('reply5:arguments').arrival()
        await waitForLiveAction(page, 'search', '*.png')
        await waitFor(page, (args) => {
          const flow = document.querySelector(args.flow)
          const history = document.querySelector(args.history)
          return flow !== null && flow.innerText.includes('继续检查文件。') &&
            history !== null && history.checkVisibility() && document.querySelectorAll(args.earlier).length > 0
        }, SELECTORS, 'second checkpoint focused turn')
        evidence.turn2SecondAction = await readPresentation(page, { latestText: '继续检查文件。' })
        evidence.turn2RequestsAtSecond = conversationRequests(requests)
        // Off and on through the plugin settings while the model is paused at the checkpoint.
        await openSkinSettingsNarrow(page)
        evidence.narrowControlBefore = await readSettingsControl(page)
        const disableButton = page.locator(SELECTORS.action).filter({ hasText: COPY.disable }).first()
        await disableButton.click()
        await page.locator(SELECTORS.action).filter({ hasText: COPY.enable }).first().waitFor({ state: 'visible', timeout: 15000 })
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
        evidence.turn2Disabled = await readPresentation(page, { latestText: '继续检查文件。' })
        evidence.turn2DisabledConfig = readChatConfig(home)
        await openSkinSettingsNarrow(page)
        await page.locator(SELECTORS.action).filter({ hasText: COPY.enable }).first().click()
        await page.locator(SELECTORS.action).filter({ hasText: COPY.disable }).first().waitFor({ state: 'visible', timeout: 15000 })
        await page.keyboard.press('Escape')
        await waitForAggregated(page)
        evidence.turn2Reenabled = await readPresentation(page, { latestText: '继续检查文件。' })
        evidence.turn2ReenabledConfig = readChatConfig(home)
        evidence.turn2RequestsAfterToggles = conversationRequests(requests)
        // Native PreferenceRow changes replies to all: aggregation pauses and does not write back.
        await setFoldedRepliesToAll(page)
        await waitForConfig(home, { foldedReplies: 'all' }, 'native folded-replies change')
        await waitFor(page, (args) => document.querySelectorAll(args.earlier).length === 0 && document.querySelector(args.history) === null, SELECTORS, 'aggregation paused on mismatch')
        evidence.nativeChanged = await readPresentation(page, { latestText: '继续检查文件。' })
        evidence.nativeChangedConfig = readChatConfig(home)
        await openSkinSettingsNarrow(page)
        evidence.pausedControl = await readSettingsControl(page)
        evidence.stillAllReplies = readChatConfig(home).foldedReplies
        const applyButton = page.locator(SELECTORS.action).filter({ hasText: COPY.apply }).first()
        await applyButton.waitFor({ state: 'visible', timeout: 10000 })
        await applyButton.click()
        await waitForConfig(home, { foldedReplies: 'final', transcriptView: 'standard', collapseTiming: 'completion' }, 're-apply preset')
        await waitFor(page, () => {
          for (const button of document.querySelectorAll('.dsh-deepcraft-progress-action')) {
            if ((button.textContent ?? '').trim() === '应用 Codex 会话预设' || (button.textContent ?? '').trim() === 'Apply Codex conversation preset') return false
          }
          return true
        }, null, 'host preset reapplied in the panel')
        await page.keyboard.press('Escape')
        await waitForAggregated(page)
        evidence.reapplied = await readPresentation(page, { latestText: '继续检查文件。' })
        evidence.reappliedConfig = readChatConfig(home)
        evidence.turn2RequestsAfterSettings = conversationRequests(requests)
        signals.gate('reply5:arguments').release()
        const turn2 = await currentTurn(page)
        await waitForTurnControl(page, turn2, true)
        await settlePage(page)
        evidence.turn2Done = await readPresentation(page, { latestText: '检查完成。' })
        evidence.turn2FinalTexts = await page.evaluate(() => {
          const flow = document.querySelector('[data-chat-flow]')
          const text = flow === null ? '' : flow.innerText
          return { first: text.includes('检查完成。'), second: text.includes('文件清单已核对。') }
        })
        evidence.turn2RequestsDone = conversationRequests(requests)

        // Turn three: stop while thinking, switching sessions at the checkpoint.
        await page.setViewportSize({ width: 1280, height: 900 })
        await page.waitForTimeout(300)
        await sendPrompt(page, '核对清单。')
        await signals.gate('reply8:thinking').arrival()
        await waitFor(page, (args) => {
          const history = document.querySelector(args.history)
          const marker = document.querySelector(args.thinkingMark)
          const flow = document.querySelector(args.flow)
          return flow !== null && flow.innerText.includes('核对清单。') &&
            history !== null && history.checkVisibility() &&
            marker !== null && marker.checkVisibility() &&
            marker.querySelector(`:scope > ${args.label}`) !== null
        }, SELECTORS, 'third turn thinking checkpoint')
        const history = page.locator(SELECTORS.history).first()
        await history.focus()
        await page.keyboard.press('Enter')
        await waitFor(page, (selector) => document.querySelector(selector)?.getAttribute('aria-expanded') === 'true', SELECTORS.history, 'reveal before switching session')
        evidence.beforeSwitch = await readPresentation(page, { latestText: '核对清单。' })
        const oldSession = await shownSession(page)
        const pressNew = async () => {
          const row = page.locator(SELECTORS.workspaceRow).first()
          await row.hover()
          await row.locator('button').nth(1).click()
        }
        const newSession = await startSession(page, oldSession, pressNew)
        await page.waitForTimeout(300)
        evidence.newSession = {
          id: newSession,
          ...await readPresentation(page, { latestText: '' }),
        }
        await openRow(page, `${SELECTORS.hostSessionRow}[data-row-key="session:${oldSession}"]`, oldSession)
        await waitFor(page, (args) => document.querySelector(args.running) !== null && document.querySelector(args.history) !== null, SELECTORS, 'return to running session')
        evidence.backToOld = await readPresentation(page, { latestText: '核对清单。' })
        evidence.oldSessionId = oldSession
        const stopButton = page.locator(SELECTORS.stop).filter({ visible: true }).first()
        await stopButton.waitFor({ state: 'visible', timeout: 10000 })
        await stopButton.click()
        signals.gate('reply8:thinking').release()
        const turn3 = await currentTurn(page)
        await waitForTurnControl(page, turn3, false)
        await settlePage(page)
        evidence.stopped = await readPresentation(page, { latestText: '核对清单。' })
        evidence.stoppedTurn = turn3
      } finally {
        signals.releaseArrived()
      }
    },
    async assert({ session }) {
      const checks = []
      const config = evidence
      const add = (name, ok, detail) => { checks.push(makeCheck(name, ok, detail)) }

      add('打开插件设置不修改宿主的三个选项与无关值',
        JSON.stringify(config.afterOpen) === JSON.stringify(config.beforeOpen) &&
          config.beforeOpen.transcriptView === 'verbose' &&
          config.beforeOpen.collapseTiming === 'next-input' &&
          config.beforeOpen.foldedReplies === 'all' &&
          config.beforeOpen.performanceUsage === 'compact' &&
          config.beforeOpen.linkOpening === 'new-tab',
        JSON.stringify({ before: config.beforeOpen, after: config.afterOpen }))
      add('点击应用会话预设后三项变为标准、回答结束后、仅最终回答，无关值保持不变',
        config.afterApply.transcriptView === 'standard' &&
          config.afterApply.collapseTiming === 'completion' &&
          config.afterApply.foldedReplies === 'final' &&
          config.afterApply.performanceUsage === 'compact' &&
          config.afterApply.linkOpening === 'new-tab',
        JSON.stringify(config.afterApply))
      add('重新加载后预设仍在且插件显示可关闭',
        config.afterReloadConfig.transcriptView === 'standard' &&
          config.afterReloadConfig.collapseTiming === 'completion' &&
          config.afterReloadConfig.foldedReplies === 'final' &&
          config.reloadControl.buttons.some((button) => COPY.disable.test(button.text) && button.visible && !button.disabled),
        JSON.stringify({ config: config.afterReloadConfig, buttons: config.reloadControl.buttons }))

      const first = config.firstAction
      add('首轮停在参数检查点时当前说明与读图动作同时可读，旧说明和旧组不占高度',
        first.running === true &&
          first.latestVisible === true &&
          first.firstOldShown === false &&
          first.firstOldTextVisible === false &&
          first.firstOldHeight === 0 &&
          first.history !== null && first.history.visible === true &&
          COPY.showEarlier.test(first.history.text) &&
          first.liveHeader !== null &&
          first.liveHeader.activity === 'readImage' &&
          first.liveHeader.text.includes('diag1.png'),
        JSON.stringify({ liveHeader: first.liveHeader, firstOldShown: first.firstOldShown, history: first.history }))
      add('Enter 展开此前过程后原说明与工作组按顺序出现',
        config.firstRevealed.history !== null &&
          config.firstRevealed.history.expanded === 'true' &&
          COPY.hideEarlier.test(config.firstRevealed.history.text) &&
          config.firstRevealed.firstOldShown === true &&
          config.firstRevealed.latestVisible === true &&
          config.revealOrder === true,
        JSON.stringify({ reveal: config.firstRevealed.history, oldShown: config.firstRevealed.firstOldShown, order: config.revealOrder }))
      add('展开后能点开原生思考与 glob 工具内容并看见结果',
        config.openedGroup > 0 &&
          config.openedThought?.thought === true &&
          config.globExpanded !== null &&
          config.globExpanded.expanded === 'true' &&
          config.globExpanded.state === 'ok' &&
          config.globExpanded.text.length > 0,
        JSON.stringify({ openedGroup: config.openedGroup, thought: config.openedThought, glob: config.globExpanded }))
      const thirdExpanded = config.thirdThinkingExpanded
      add('新推理到达时此前过程保持展开',
        thirdExpanded.history !== null &&
          thirdExpanded.history.expanded === 'true' &&
          thirdExpanded.firstOldShown === true,
        JSON.stringify({ history: thirdExpanded.history, oldShown: thirdExpanded.firstOldShown }))
      const thirdCollapsed = config.thirdThinkingCollapsed
      add('空格收起此前过程后活动组只显示正在思考且 phase-three 不混入标题',
        thirdCollapsed.history !== null &&
          thirdCollapsed.history.expanded === 'false' &&
          thirdCollapsed.firstOldShown === false &&
          thirdCollapsed.liveHeader !== null &&
          thirdCollapsed.liveHeader.activity === 'thinking' &&
          thirdCollapsed.liveHeader.marked === true &&
          thirdCollapsed.liveHeader.labelVisible === true &&
          COPY.thinking.test(thirdCollapsed.liveHeader.labelText) &&
          thirdCollapsed.liveHeader.shimmerDisplay === 'none' &&
          !thirdCollapsed.liveHeader.text.includes('phase-three'),
        JSON.stringify(thirdCollapsed.liveHeader))
      add('运行中原生停止按钮、最新回复与输入区正常',
        thirdCollapsed.stop.some((button) => button.visible && !button.disabled) &&
          thirdCollapsed.latestVisible === true &&
          thirdCollapsed.composer === true,
        JSON.stringify({ stop: thirdCollapsed.stop, latest: thirdCollapsed.latestVisible, composer: thirdCollapsed.composer }))
      add('收尾帧记录中旧内容没有闪回，跟随时长不超出上限，原生耗时控件出现后插件按钮消失',
        config.handoff.done === true &&
          config.handoff.oldVisibleFrames === 0 &&
          config.handoff.maxFollowGap <= FOLLOW_MAX_GAP,
        JSON.stringify(config.handoff))

      const done = config.turn1Done
      add('首轮完成后旧行没有插件标记，只剩一个原生耗时按钮，最终答复完整且只显示一次',
        done.historyCount === 0 &&
          done.earlierCount === 0 &&
          done.markedThinkingCount === 0 &&
          done.turnProcess.length === 1 &&
          done.turnProcess[0].visible === true &&
          !COPY.stopped.test(done.turnProcess[0].text) &&
          done.turnProcess[0].text.length > 0 &&
          config.turn1FinalCounts.first === 1 &&
          config.turn1FinalCounts.second === 1 &&
          config.turn1FinalCounts.oldHidden === true,
        JSON.stringify({ done: done.turnProcess, counts: config.turn1FinalCounts }))
      add('首轮恰好三次会话模型请求，展开与收起不增加请求',
        config.turn1Requests === 3 && config.turn1RequestsAfterExpand === 3,
        JSON.stringify({ afterTurn: config.turn1Requests, afterExpand: config.turn1RequestsAfterExpand }))
      const expanded = config.turn1Expanded
      add('原生耗时按钮展开后两段说明、两段思考与两条工具调用都能回看',
        expanded.firstExplanation === true &&
          expanded.secondExplanation === true &&
          expanded.phaseOne === true &&
          expanded.phaseTwo === true &&
          expanded.thinkingRows >= 2 &&
          expanded.globState === 'ok' &&
          expanded.globText.length > 0 &&
          expanded.readImageState !== null &&
          expanded.finalStillOnce === 1,
        JSON.stringify({ expanded: { ...expanded, globText: expanded.globText.length, readImageText: expanded.readImageText.length }, clicks: config.nativeClicks }))
      add('读取图片按宿主实际结果呈现，不把拒绝写成成功',
        expanded.readImageState === 'ok' || expanded.readImageState === 'error' || expanded.readImageState === 'stopped',
        JSON.stringify({ state: expanded.readImageState, text: expanded.readImageText }))
      add('原生耗时按钮再次点击后收起过程且最终答复保持不变',
        config.turn1Collapsed.turnProcess.length === 1 &&
          config.turn1Collapsed.turnProcess[0].expanded === 'false' &&
          config.turn1Collapsed.latestVisible === true &&
          config.turn1Collapsed.historyCount === 0,
        JSON.stringify(config.turn1Collapsed.turnProcess))

      const narrow = config.narrowScrolled
      add('第二轮 390px 深色减动画下内容溢出且手动上滚脱离跟随',
        narrow.dark === true && narrow.reducedMotion === true &&
          narrow.scroller !== null &&
          narrow.scroller.height > narrow.scroller.client &&
          narrow.scroller.following === false,
        JSON.stringify({ dark: narrow.dark, reduced: narrow.reducedMotion, scroller: narrow.scroller }))
      const t2a = config.turn2Action
      add('第二轮无助手说明的 glob 动作独立可见，第一轮保持展开且不强制回到底部',
        t2a.liveHeader !== null &&
          t2a.liveHeader.activity === 'search' &&
          t2a.liveHeader.text.includes('*.json') &&
          config.turn2ExpandedFirst === 'true' &&
          t2a.scroller !== null &&
          t2a.scroller.following === false &&
          t2a.scroller.gap > 0,
        JSON.stringify({ action: t2a.liveHeader, firstExpanded: config.turn2ExpandedFirst, scroller: t2a.scroller }))
      add('第二轮参数检查点只有一次新会话请求',
        config.turn2RequestsAtAction === 4,
        JSON.stringify({ count: config.turn2RequestsAtAction }))
      const t2b = config.turn2SecondAction
      add('第二轮第二个检查点当前动作与最新说明清晰，旧组折叠且滚动仍在原位',
        t2b.liveHeader !== null &&
          t2b.liveHeader.activity === 'search' &&
          t2b.liveHeader.text.includes('*.png') &&
          t2b.latestVisible === true &&
          t2b.history !== null &&
          t2b.history.visible === true &&
          t2b.earlierCount > 0 &&
          t2b.scroller !== null &&
          t2b.scroller.following === false &&
          t2b.scroller.gap > 0,
        JSON.stringify({ action: t2b.liveHeader, history: t2b.history, scroller: t2b.scroller }))
      add('窄屏下设置操作按钮完整可见且页面与对话框没有横向溢出',
        config.narrowControlBefore.buttons.length >= 1 &&
          config.narrowControlBefore.buttons.every((button) => button.visible && !button.disabled && button.inside && button.rect.width > 0 && button.rect.height > 0) &&
          config.narrowControlBefore.pageOverflow === false &&
          config.narrowControlBefore.dialogOverflow === false,
        JSON.stringify(config.narrowControlBefore))
      add('关闭进度聚合立即恢复此前组显示并保留宿主三项与无关值',
        config.turn2Disabled.historyCount === 0 &&
          config.turn2Disabled.earlierCount === 0 &&
          config.turn2Disabled.turnProcess.length === 1 &&
          config.turn2DisabledConfig.transcriptView === 'standard' &&
          config.turn2DisabledConfig.collapseTiming === 'completion' &&
          config.turn2DisabledConfig.foldedReplies === 'final' &&
          config.turn2DisabledConfig.performanceUsage === 'compact' &&
          config.turn2DisabledConfig.linkOpening === 'new-tab',
        JSON.stringify({ marks: { history: config.turn2Disabled.historyCount, earlier: config.turn2Disabled.earlierCount }, config: config.turn2DisabledConfig }))
      add('重新开启进度聚合立即重新折叠此前组且不改宿主设置',
        config.turn2Reenabled.historyCount === 1 &&
          config.turn2Reenabled.history !== null &&
          config.turn2Reenabled.history.visible === true &&
          config.turn2Reenabled.earlierCount > 0 &&
          JSON.stringify(config.turn2ReenabledConfig) === JSON.stringify(config.turn2DisabledConfig),
        JSON.stringify({ history: config.turn2Reenabled.history, earlier: config.turn2Reenabled.earlierCount, config: config.turn2ReenabledConfig }))
      add('关闭再开启增强与预设切换都不增加模型请求',
        config.turn2RequestsAtSecond === 5 &&
          config.turn2RequestsAfterToggles === 5 &&
          config.turn2RequestsAfterSettings === 5,
        JSON.stringify({ atSecond: config.turn2RequestsAtSecond, afterToggles: config.turn2RequestsAfterToggles, afterSettings: config.turn2RequestsAfterSettings }))
      add('原生改为全部回复后宿主值只改这一项且聚合立即暂停、没有自动写回',
        config.nativeChangedConfig.foldedReplies === 'all' &&
          config.nativeChangedConfig.transcriptView === 'standard' &&
          config.nativeChangedConfig.collapseTiming === 'completion' &&
          config.nativeChangedConfig.performanceUsage === 'compact' &&
          config.nativeChangedConfig.linkOpening === 'new-tab' &&
          config.stillAllReplies === 'all' &&
          config.nativeChanged.historyCount === 0 &&
          config.nativeChanged.earlierCount === 0 &&
          config.pausedControl.status.some((text) => COPY.paused.test(text)) &&
          config.pausedControl.buttons.some((button) => COPY.apply.test(button.text) && button.visible && !button.disabled),
        JSON.stringify({ config: config.nativeChangedConfig, still: config.stillAllReplies, control: config.pausedControl }))
      add('重新应用预设后恢复聚合且无关值保持不变',
        config.reappliedConfig.transcriptView === 'standard' &&
          config.reappliedConfig.collapseTiming === 'completion' &&
          config.reappliedConfig.foldedReplies === 'final' &&
          config.reappliedConfig.performanceUsage === 'compact' &&
          config.reappliedConfig.linkOpening === 'new-tab' &&
          config.reapplied.historyCount === 1 &&
          config.reapplied.earlierCount > 0,
        JSON.stringify({ config: config.reappliedConfig, history: config.reapplied.historyCount, earlier: config.reapplied.earlierCount }))
      add('第二轮完成后过程交还宿主，最终答复两段都出现',
        config.turn2Done.historyCount === 0 &&
          config.turn2Done.earlierCount === 0 &&
          config.turn2Done.turnProcess.length === 2 &&
          config.turn2FinalTexts.first === true &&
          config.turn2FinalTexts.second === true &&
          config.turn2RequestsDone === 6,
        JSON.stringify({ done: config.turn2Done.turnProcess, final: config.turn2FinalTexts, requests: config.turn2RequestsDone }))

      const beforeSwitch = config.beforeSwitch
      add('第三轮切换会话前此前过程已展开且状态属于本会话',
        beforeSwitch.running === true &&
          beforeSwitch.history !== null &&
          beforeSwitch.history.expanded === 'true' &&
          beforeSwitch.firstOldShown === true,
        JSON.stringify({ history: beforeSwitch.history, oldShown: beforeSwitch.firstOldShown }))
      const fresh = config.newSession
      add('切到新会话后旧按钮、标记与状态不会串用',
        fresh.id !== config.oldSessionId &&
          fresh.historyCount === 0 &&
          fresh.earlierCount === 0 &&
          fresh.markedThinkingCount === 0 &&
          fresh.labelCount === 0 &&
          fresh.running === false,
        JSON.stringify({ id: fresh.id, old: config.oldSessionId, history: fresh.historyCount, earlier: fresh.earlierCount, running: fresh.running }))
      const returned = config.backToOld
      add('返回原会话后按钮与展开状态重置，当前组恢复正在思考',
        returned.running === true &&
          returned.history !== null &&
          returned.history.expanded === 'false' &&
          returned.earlierCount > 0 &&
          returned.liveHeader !== null &&
          returned.liveHeader.activity === 'thinking' &&
          returned.liveHeader.marked === true &&
          returned.liveHeader.labelVisible === true &&
          COPY.thinking.test(returned.liveHeader.labelText) &&
          !returned.liveHeader.text.includes('phase-stop'),
        JSON.stringify({ history: returned.history, live: returned.liveHeader, earlier: returned.earlierCount }))
      const stopped = config.stopped
      const stoppedButton = stopped.turnProcess.find((button) => button.turn === String(config.stoppedTurn))
      add('停止后保留宿主的停止结果，没有插件忙碌标记与成功摘要',
        stoppedButton !== undefined &&
          stoppedButton.visible === true &&
          COPY.stopped.test(stoppedButton.text) &&
          !COPY.duration.test(stoppedButton.text) &&
          stopped.historyCount === 0 &&
          stopped.earlierCount === 0 &&
          stopped.markedThinkingCount === 0 &&
          stopped.labelCount === 0 &&
          stopped.running === false,
        JSON.stringify({ button: stoppedButton, history: stopped.historyCount, earlier: stopped.earlierCount, thinking: stopped.markedThinkingCount }))
      add('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | '))
      return checks
    },
  }
}

module.exports = { conversationProgressScenario }
