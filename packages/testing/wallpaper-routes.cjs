#!/usr/bin/env node
/**
 * wallpaper-routes.cjs — the wallpaper walk's wire plumbing (D66).
 *
 * The requests the scenario holds, answers and rewrites, and the envelope of
 * the host's settings RPC the matcher reads: everything here is a request in
 * flight or the bytes it carries, so the walk itself (wallpaper.cjs) reads as
 * the reader's own moves and what the page shows for them.
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const WALLPAPER_DIRECTORY = path.join('dsh-deepcraft', 'wallpaper')

/** The store attempts PNG first. An empty directory there makes DELETE fail before reaching the WebP. */
async function withWallpaperDeletionFault(home, read) {
  const obstruction = path.join(home, WALLPAPER_DIRECTORY, 'wallpaper.png')
  fs.mkdirSync(obstruction)
  try {
    return await read()
  } finally {
    fs.rmdirSync(obstruction)
  }
}

/** Keep the old video open until its replacement is uploaded, as a reader's stream would. */
async function withOpenWallpaperVideo(home, replace) {
  const reader = fs.openSync(path.join(home, WALLPAPER_DIRECTORY, 'wallpaper.mp4'), 'r')
  try {
    return await replace()
  } finally {
    fs.closeSync(reader)
  }
}

const requestVersion = (request) => new URL(request.url()).searchParams.get('v')
const versionIs = (version) => (route) => requestVersion(route.request()) === version

/** Wait until a Node-side condition holds, failing by name when it never does. */
async function until(condition, what, timeoutMs = 20000) {
  const started = Date.now()
  while (!(await condition())) {
    if (Date.now() - started > timeoutMs) throw new Error(`waited for ${what} and it never came`)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

/** One wait on the page, failing by the name of what it waited for. */
async function waitFor(page, what, inPage, arg) {
  try {
    await page.waitForFunction(inPage, arg, { timeout: 20000 })
  } catch (error) {
    throw new Error(`waited for ${what}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Wait until every settings write the page carried has settled. */
const waitSaved = (page) => waitFor(page, 'the settings writes to settle', () => !document.body.hasAttribute('data-dsh-deepcraft-saving'))

/**
 * Hold the requests one route carries, answering each on demand: the request
 * reaches this process and waits for the walk, so the page's own state can be
 * read while the answer is in flight. A request the filter lets through is sent
 * on untouched.
 *
 * Release lets subsequent requests through too: a video may ask for another
 * range after its first frame. Stop cancels outstanding requests on failure,
 * before the scenario's own cleanup sends its DELETE. The outstanding routes
 * are claimed before the interceptor comes off: `unroute` releases a route
 * still in flight to the next handler (Playwright's
 * notifyRoutesInFlightAboutRemovedHandler), so aborting one only afterwards
 * would touch a request already answered — the abort belongs to the requests
 * this hold never answered, and a failure of the walk itself must survive
 * alongside it rather than underneath it.
 */
async function holdRoute(page, path, { method, when }, stops) {
  const pattern = `**${path}*`
  const held = []
  let holding = true
  const handler = (route) => {
    const request = route.request()
    if (!holding || request.method() !== method || (when !== undefined && !when(request))) return route.fallback()
    held.push(route)
  }
  async function stop() {
    holding = false
    const outstanding = held.splice(0)
    stops.delete(stop)
    let failure
    try {
      await Promise.all(outstanding.map(route => route.abort().catch((error) => { failure = failure ?? error })))
    } finally {
      await page.unroute(pattern, handler)
    }
    if (failure !== undefined) throw failure
  }
  await page.route(pattern, handler)
  stops.add(stop)
  return {
    held,
    async answer(send, matches) {
      const pending = matches === undefined ? held.slice() : held.filter(matches)
      if (pending.length === 0) throw new Error(`no ${method} ${path} request to answer`)
      for (const route of pending) held.splice(held.indexOf(route), 1)
      return Promise.all(pending.map(send))
    },
    async release() {
      holding = false
      await Promise.all(held.splice(0).map(route => route.continue()))
    },
    stop,
  }
}

/** Read the response carried back to the page by this request. */
const waitResponse = (page, path, method) => page.waitForResponse(response =>
  response.request().method() === method && new URL(response.url()).pathname === path)

/**
 * Whether this mutation writes the wallpaper source. The envelope is the
 * connection's own (`{type, rpcId, method, payload}`), and the payload carries
 * the procedure's one named-args object: `{ns, ops, expectedRevision}` at
 * `payload.args` (the Gateway reads no other slot).
 */
const isSourceWrite = (request) => {
  const args = request.postDataJSON()?.payload?.args
  return Array.isArray(args?.ops) && args.ops.some(op => op.path?.[0] === 'wallpaperSource') === true
}

/** The form sent a valid write, but the revision on this flight is stale: the host's own conflict answers it. */
function sendStaleWrite(route) {
  const message = route.request().postDataJSON()
  const args = message?.payload?.args
  if (typeof args?.expectedRevision !== 'number') throw new Error('the wallpaper source write did not carry a revision')
  return route.continue({
    postData: { ...message, payload: { ...message.payload, args: { ...args, expectedRevision: args.expectedRevision + 1 } } },
  })
}

/**
 * One file replaced through the file endpoint itself, the way another writer
 * on this host would change it: no lane of the page knows about the flight,
 * so only the status reads after it can carry it.
 *
 * @returns the answer's stored file, or null when the route refused the write.
 */
async function putFile(page, route, type, bytes) {
  const answer = await page.evaluate(async ({ target, mime, base64 }) => {
    const body = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    const response = await fetch(target, { method: 'PUT', headers: { 'content-type': mime }, body: new Blob([body], { type: mime }) })
    return response.json().catch(() => null)
  }, { target: route, mime: type, base64: bytes.toString('base64') })
  return answer?.wallpaper ?? null
}

/** The asset address one painted builtin wallpaper carries, as a path the walk can hold. */
const builtinAssetPath = (image) => /url\("(\/dsh-deepcraft\/assets\/[^"?]+)"\)/.exec(image ?? '')?.[1] ?? null

module.exports = {
  builtinAssetPath,
  holdRoute,
  isSourceWrite,
  putFile,
  requestVersion,
  sendStaleWrite,
  until,
  versionIs,
  waitFor,
  waitResponse,
  waitSaved,
  withOpenWallpaperVideo,
  withWallpaperDeletionFault,
}
