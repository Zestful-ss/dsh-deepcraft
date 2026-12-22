#!/usr/bin/env node
/**
 * settings-route.cjs — entering the skin's settings page from the host's shell
 * (D66).
 *
 * The way in is the host's own shortcut, and which shell answers it decides the
 * route: the older web shell opens the settings dialog itself, while the newer
 * one — the desktop and the current web shell — answers it with its account
 * menu, whose settings row leads to the dialog. Both lanes that walk the
 * settings page come in through here, so the route lives in one place.
 */
'use strict'
const { bound } = require('./bounds.cjs')

/** The skin's settings root: what both routes end on. */
const SETTINGS_PAGE = '.dsh-deepcraft-settings'

/** How long the settings dialog may take after its entry is pressed. */
const SETTINGS_WAIT_MS = bound('settingsRouteDialogWaitMs')

/** Open the settings dialog through the shell's footer or account menu. */
async function openHostSettingsDialog(page) {
  const entry = page.getByText('DeepCraft', { exact: true })
  const dialog = page.getByRole('dialog').filter({ has: entry }).last()
  if (await dialog.isVisible()) return
  const button = page.locator('[data-dsh-deepcraft-part~="settings-area"] button[aria-haspopup="dialog"]:visible').first()
  if (await button.count() > 0) {
    await button.click({ timeout: SETTINGS_WAIT_MS })
  } else {
    const trigger = page.locator('[aria-haspopup="menu"][data-signed-out]').first()
    if (await trigger.getAttribute('aria-expanded', { timeout: SETTINGS_WAIT_MS }) !== 'true') {
      await trigger.click({ timeout: SETTINGS_WAIT_MS })
    }
    const menu = page.getByRole('menu').first()
    await menu.waitFor({ timeout: SETTINGS_WAIT_MS })
    const marked = menu.locator('[role="menuitem"][aria-keyshortcuts]').first()
    const named = menu.getByRole('menuitem').filter({ hasText: /(Settings|设置)/ }).first()
    const row = await marked.count() > 0 ? marked : named
    // Opening the dialog detaches its menu row during the activation.
    await row.dispatchEvent('click', {}, { timeout: SETTINGS_WAIT_MS })
  }
  await dialog.waitFor({ timeout: SETTINGS_WAIT_MS })
}

/** Open the skin's entry inside the host's settings dialog. */
async function openSkinSettings(page) {
  await openHostSettingsDialog(page)
  await page.getByText('DeepCraft', { exact: true }).first().click({ force: true })
  await page.locator(SETTINGS_PAGE).first().waitFor({ timeout: SETTINGS_WAIT_MS })
}

/**
 * Open one of the skin's five settings tabs by its stable data-tab id. The
 * visible label follows the shell language, so tests never locate a tab by its
 * translated text or its position in the strip (D92).
 */
async function openSettingsTab(page, id) {
  const tab = page.locator(`.dsh-deepcraft-settings-tabs [role="tab"][data-tab="${id}"]`).first()
  // The host can replace its dialog while a settings write settles; reopen it
  // through the same entry before looking for the tab.
  if (await tab.count() === 0) {
    await openSkinSettings(page)
    return openSettingsTab(page, id)
  }
  if (await tab.getAttribute('aria-selected') === 'true') return
  await tab.click()
  await page.waitForFunction((wanted) => document.querySelector(`.dsh-deepcraft-settings-tabs [role="tab"][data-tab="${wanted}"]`)?.getAttribute('aria-selected') === 'true', id, { timeout: SETTINGS_WAIT_MS })
  await page.waitForTimeout(400)
}

/**
 * Write the reader's custom accent through the colour well. React reads the
 * native setter's write; a plain `value =` update is invisible to it.
 *
 * @param page - the Playwright page on the host.
 * @param value - a `#rrggbb` colour.
 */
async function setAccentColor(page, value) {
  await page.evaluate((hex) => {
    const input = document.querySelector('.dsh-deepcraft-settings-color')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(input, hex)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

module.exports = { openHostSettingsDialog, openSkinSettings, openSettingsTab, setAccentColor, SETTINGS_PAGE }
