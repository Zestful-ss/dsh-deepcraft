#!/usr/bin/env node
/**
 * wallpaper-pending.cjs — the upload preview card on the wallpaper picker
 * (packages/client/src/features/wallpaper/wallpaper.settings.ts): the file's
 * name, dimensions, aspect ratio and size are read before the reader confirms
 * the upload.
 */
'use strict'

const CARD = '.dsh-deepcraft-settings-wallpaper-pending'
const CONFIRM = /^(确认上传|Upload wallpaper)$/

/** Wait for the picked file's preview to settle, read its facts and confirm it; settle=false leaves a queued upload for the caller. */
async function confirmPendingUpload(page, settle = true) {
  const pending = page.locator(CARD)
  await pending.waitFor({ state: 'visible', timeout: 10000 })
  const confirm = pending.locator('button').filter({ hasText: CONFIRM })
  await confirm.waitFor({ timeout: 10000 })
  await page.waitForFunction((selector) => {
    const card = document.querySelector(selector)
    const button = card === null ? null : card.querySelector('button')
    return button !== null && !button.disabled
  }, CARD, { timeout: 10000 })
  const reading = {
    name: (await pending.locator('.dsh-deepcraft-settings-wallpaper-pending-name').textContent()) ?? '',
    info: (await pending.locator('.dsh-deepcraft-settings-wallpaper-pending-info').textContent()) ?? '',
    confirmDisabled: await confirm.isDisabled(),
  }
  await confirm.click()
  if (settle) await pending.waitFor({ state: 'detached', timeout: 20000 })
  await page.waitForTimeout(300)
  return reading
}

/** The scenario's one check for the preview facts; kept beside its helper. */
function pendingPreviewCheck(check, pending) {
  return check('上传前预览列出文件名、尺寸、比例与体积，再确认上传',
    pending?.name === 'replacement.webp' &&
      /\d+ × \d+ · \d+:\d+ · [\d.]+ (MB|KB)$/.test(pending?.info ?? '') &&
      pending?.confirmDisabled === false,
    JSON.stringify(pending))
}

module.exports = { confirmPendingUpload, pendingPreviewCheck }
