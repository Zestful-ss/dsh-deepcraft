#!/usr/bin/env node
/**
 * motion.cjs — the transitions.dev surfaces on the real page (D9, D66).
 *
 * Registered in the lane's scenario table (packages/testing/scenarios.cjs).
 *
 * Each surface is read where it moves, by the animation or the transition it
 * plays and the state it comes to rest in: a settings switch that bounces only
 * once pressed, and a settings tab sliding in while a still copy of the one it
 * replaced slides out. The page's own hero and the host's chat area are the
 * host's to animate (D81), so they carry no case here.
 */
'use strict'
const { waitForSkin } = require('./dsh-web.cjs')
const { recordUntil } = require('./lane.cjs')
const { openSkinSettings } = require('./remote-settings.cjs')

/** The skin's own marks (the stylesheets and modules each names). */
const SKIN = {
  page: '.dsh-deepcraft-settings',
  switch: 'fieldset.dsh-deepcraft-settings-rows .dsh-deepcraft-settings-switch:not(:disabled)',
  tab: '.dsh-deepcraft-settings-tabs [role="tab"]',
  rows: '.dsh-deepcraft-settings-pages > fieldset.dsh-deepcraft-settings-rows',
  leaving: '.dsh-deepcraft-settings-leaving',
}

/** The first settings switch's knob, read inside the page, with whether its own motion is still running. */
function knobInPage(marks) {
  const element = document.querySelector(marks.switch)
  const knob = element.querySelector('.dsh-deepcraft-settings-switch-knob')
  const style = getComputedStyle(knob)
  return {
    label: element.getAttribute('aria-label'),
    moved: element.hasAttribute('data-moved'),
    on: element.hasAttribute('data-on'),
    animation: style.animationName,
    running: knob.getAnimations().some((animation) => (animation.playState === 'running' || animation.playState === 'pending') && animation.effect?.getComputedTiming().iterations !== Infinity),
  }
}

/** A press's frames end once the motion it started has run and stopped. */
const motionLanded = (frames) => frames.some((frame) => frame.running) && !frames[frames.length - 1].running

/**
 * The settings switch: read at rest, recorded on every frame from a press
 * until its knob lands, and left with the value it had.
 */
async function readSwitch(page) {
  const control = page.locator(SKIN.switch).first()
  const before = await page.evaluate(knobInPage, SKIN)
  // Recording starts before the press: on a loaded runner the evaluate
  // round-trip can outlast the spring, and a post-press start can miss every
  // running frame.
  const frames = recordUntil(page, knobInPage, motionLanded, SKIN, 8000, 'the switch knob landing')
  await control.click()
  const pressed = await frames
  let after = pressed[pressed.length - 1]
  if (after.on !== before.on) {
    const back = recordUntil(page, knobInPage, motionLanded, SKIN, 8000, 'the switch knob landing again')
    await control.click()
    after = (await back).at(-1)
  }
  return { before, pressed: pressed.filter((frame) => frame.animation !== 'none'), after }
}

/** The settings page's rows and the still copy of a tab leaving, read inside the page. */
function slideInPage(marks) {
  const rows = document.querySelector(marks.rows)
  const still = document.querySelector(`${marks.leaving} > *`)
  return {
    enter: rows === null ? null : rows.getAttribute('data-dsh-deepcraft-page-enter'),
    enterAnimation: rows === null ? null : getComputedStyle(rows).animationName,
    leave: still === null ? null : still.getAttribute('data-dsh-deepcraft-page-leave'),
    leaveAnimation: still === null ? null : getComputedStyle(still).animationName,
    hidden: still === null ? null : still.getAttribute('aria-hidden') === 'true' && still.hasAttribute('inert') && !still.hasAttribute('role'),
    leaving: document.querySelectorAll(`${marks.leaving} > *`).length,
    running: rows !== null && rows.getAnimations().some((animation) => (animation.playState === 'running' || animation.playState === 'pending') && animation.effect?.getComputedTiming().iterations !== Infinity),
  }
}

/** A slide's frames end once its still copy is gone and the arriving rows have landed. */
const slideLanded = (frames) => frames.some((frame) => frame.leaving > 0) && frames[frames.length - 1].leaving === 0 && !frames[frames.length - 1].running

/** A tab change: every frame of the slide, from the press until it has landed. */
async function readTabSlide(page, tab) {
  // The recorder goes in first: on a loaded runner the evaluate round-trip can
  // outlast the slide, and a post-click start can miss every leaving frame.
  const frames = recordUntil(page, slideInPage, slideLanded, SKIN, 8000, 'the settings tab slide landing')
  await page.locator(SKIN.tab).nth(tab).click()
  const recorded = await frames
  return { during: recorded.filter((frame) => frame.leaving > 0), after: recorded[recorded.length - 1].leaving }
}

function motionScenario({ check }) {
  return {
    script: 'greeting',
    prompt: 'hello there',
    viewport: { width: 1280, height: 900 },
    /** The settings page before the turn: a tab change and a switch press. */
    async beforeSend(context) {
      const { page, notes } = context
      await waitForSkin(page)
      await openSkinSettings(page)
      notes.slide = await readTabSlide(page, 1)
      await readTabSlide(page, 0)
      notes.switch = await readSwitch(page)
      // The strip navigates five tabs by keyboard: End, an arrow and Home move
      // both selection and focus, each tab keeps one stop in the Tab order and
      // the open tab names the panel it controls (D92).
      await page.locator(SKIN.tab).first().focus()
      const readActive = () => page.evaluate(() => {
        const active = document.querySelector('.dsh-deepcraft-settings-tab[aria-selected="true"]')
        return active === null ? null : {
          tab: active.getAttribute('data-tab'),
          focused: document.activeElement === active,
        }
      })
      const press = async (key) => {
        await page.keyboard.press(key)
        const wanted = key === 'End' ? 'companion' : key === 'ArrowLeft' ? 'brand' : 'general'
        await page.waitForFunction((id) => document.querySelector('.dsh-deepcraft-settings-tab[aria-selected="true"]')?.getAttribute('data-tab') === id, wanted, { timeout: 5000 })
        await page.waitForTimeout(350)
        return readActive()
      }
      notes.keyboard = {
        tabs: await page.evaluate(() => {
          const list = document.querySelector('.dsh-deepcraft-settings-tabs')
          const tabs = [...(list === null ? [] : list.querySelectorAll('[role="tab"]'))]
          const active = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')
          const panel = active === undefined ? null : document.getElementById(active.getAttribute('aria-controls') ?? '')
          return {
            role: list === null ? null : list.getAttribute('role'),
            named: list === null ? '' : list.getAttribute('aria-label'),
            count: tabs.length,
            stops: tabs.filter((tab) => tab.tabIndex === 0).length,
            panel: panel !== null && panel.getAttribute('role') === 'tabpanel' && panel.getAttribute('aria-labelledby') === active.id,
          }
        }),
        end: await press('End'),
        left: await press('ArrowLeft'),
        home: await press('Home'),
      }
      await page.keyboard.press('Escape')
      await page.locator(SKIN.page).first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {})
    },
    async assert({ session, notes }) {
      const sw = notes.switch ?? {}
      const slide = notes.slide ?? {}
      const kb = notes.keyboard ?? {}
      return [
        check('开关打开页面时静止，按下的那一刻才弹跳着过去，最后留下原来的值',
          sw.before?.moved === false && sw.before?.animation === 'none' &&
            sw.pressed?.[0]?.moved === true && sw.pressed[0].on !== sw.before?.on &&
            sw.pressed[0].animation === (sw.pressed[0].on ? 'dsh-deepcraft-switch-on' : 'dsh-deepcraft-switch-off') &&
            sw.after?.on === sw.before?.on,
          JSON.stringify(sw)),
        check('切到右侧的标签时新页从右侧滑入，旧页的静止副本向左滑出、不进入读屏与 Tab 顺序，播完即移除',
          (slide.during ?? []).length > 0 && slide.during.every((frame) => frame.enter === 'forward' && frame.enterAnimation === 'dsh-deepcraft-page-in' &&
            frame.leave === 'forward' && frame.leaveAnimation === 'dsh-deepcraft-page-out' && frame.hidden === true) && slide.after === 0,
          JSON.stringify({ during: (slide.during ?? []).slice(0, 2), frames: (slide.during ?? []).length, after: slide.after })),
        check('标签栏是五个命名标签的 tablist，单选停靠；End、左方向键与 Home 同时移动选中项与焦点，面板由当前标签命名',
          kb.tabs?.role === 'tablist' && kb.tabs?.named.length > 0 && kb.tabs?.count === 5 && kb.tabs?.stops === 1 && kb.tabs?.panel === true &&
            kb.end?.tab === 'companion' && kb.end?.focused === true &&
            kb.left?.tab === 'brand' && kb.left?.focused === true &&
            kb.home?.tab === 'general' && kb.home?.focused === true,
          JSON.stringify(kb)),
        check('控制台没有异常', session.problems.length === 0, session.problems.slice(0, 3).join(' | ')),
      ]
    },
  }
}

module.exports = { motionScenario }
