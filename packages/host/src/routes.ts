/**
 * The plugin's host routes: everything the browser half cannot reach itself.
 *
 * These are the surfaces D75 describes — the model copy document, the
 * webfonts, the routed assets, session deletion and the reader's brand images
 * (packages/host/src/brand.ts) — each registered on the host's web server
 * under this plugin's route prefix. Every route is registered on its own: one
 * path the web server refuses is reported, and the other routes still
 * register.
 *
 * The paths are the shared contract (`@dsh-deepcraft/contracts/routes`, * D73): the browser half addresses the same names.
 */
import { PACKAGE_NAME } from '@dsh-deepcraft/contracts/package'
import { ROUTE_PREFIX, SESSION_DELETE_PATH } from '@dsh-deepcraft/contracts/routes'
import { existsSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { brandRoutes } from './brand.js'
import type { DshAgents, DshContext, DshRequest, DshResponse, DshRoute, DshScope, DshSessions } from '@dsh-deepcraft/engine/node/dsh'
import { harnessPath } from '@dsh-deepcraft/engine/node/harness-home'
import { pluginPath } from './harness-home.js'
import { endSocketAfterAnswer, methodRefused, readRequestBody, refusalOf, sendJson } from '@dsh-deepcraft/engine/node/http'
import { sendFault } from './route-fault.js'
import { createStaticFiles } from '@dsh-deepcraft/engine/node/static-files'
import { packageRoot } from './package-root.js'
import { petRoutes } from './pets/routes.js'
import { petSoundRoutes } from './pet-sound.js'
import { wallpaperRoutes } from './wallpaper.js'
import { restartRoutes } from './restart.js'
import { subagentModelRoutes } from './subagent-models/route.js'
import type { SubagentModelStore } from './subagent-models/store.js'

/** The copy document, built from `packages/client/data/model-descriptions.json` by scripts/build.mjs. */
const COPY_FILE = 'model-descriptions.json'
/**
 * Webfonts this plugin serves under `${ROUTE_PREFIX}/fonts/`, mapped to their
 * content type. The table is a whitelist: the filename is the whole request
 * contract, so no path outside the two directories below is reachable and no
 * path traversal is possible.
 *
 * A name is looked up in the user's own drop point first — the harness home's
 * `dsh-deepcraft/fonts/` — and then in the package's `lib/fonts/` (D75). The
 * JetBrains Mono files and the two look-alike faces behind the Anthropic ones
 * (Inter, Noto Serif) ship in the npm package; the Anthropic faces do not
 * (copyright), so only a copy the user dropped in answers them. A name neither
 * directory holds is absent: sendFile's ENOENT becomes a 404, which the browser
 * half's font stacks fall back from.
 *
 * The HarmonyOS Sans SC slices are too many to list one by one, so the
 * whitelist carries them as the one directory `harmonyos/<basename>.woff2`:
 * the pattern below still refuses every separator but that one.
 */
const FONT_FILES = {
  'JetBrainsMonoVariable.ttf': 'font/ttf',
  'JetBrainsMonoItalicVariable.ttf': 'font/ttf',
  'AnthropicSansWebText.ttf': 'font/ttf',
  'AnthropicSerifWebText.ttf': 'font/ttf',
  'AnthropicMonoWeb.ttf': 'font/ttf',
  'InterVariable.woff2': 'font/woff2',
  'NotoSerifVariable.woff2': 'font/woff2',
  'GeistSansVariable.woff2': 'font/woff2',
  'FixelText-Regular.woff2': 'font/woff2',
  'FixelText-Medium.woff2': 'font/woff2',
  'FixelText-SemiBold.woff2': 'font/woff2',
  'AtkinsonHyperlegibleNextVariable.woff2': 'font/woff2',
  'SourceSerif4Variable.woff2': 'font/woff2',
  'SourceSerif4Variable-Italic.woff2': 'font/woff2',
  'LiterataVariable.woff2': 'font/woff2',
  'LiterataVariable-Italic.woff2': 'font/woff2',
  'EBGaramondVariable.woff2': 'font/woff2',
  'EBGaramondVariable-Italic.woff2': 'font/woff2',
  'GeistMonoVariable.woff2': 'font/woff2',
  'GeistMonoVariable-Italic.woff2': 'font/woff2',
  'FiraCodeVariable.woff2': 'font/woff2',
  'CommitMono-Regular.woff2': 'font/woff2',
  'CommitMono-Italic.woff2': 'font/woff2',
}
/**
 * The assets the build routed rather than inlined, served under
 * `${ROUTE_PREFIX}/assets/` from the build output in `lib/assets/`
 *
 * The request name is the whole contract: it must be a key of the build's
 * manifest, which is `<content hash>.<ext>` — no separator, no dot segment —
 * so nothing outside that directory is reachable and a name the build did not
 * produce is a 404. The name carries the content hash, so the answer may be
 * cached for good. A text asset is stored brotli-compressed beside its name:
 * a client that takes brotli receives it as it lies, and one that does not
 * gets it decompressed, so the package carries the text once, small.
 */
const ASSETS_PATH = `${ROUTE_PREFIX}/assets/`
/** Largest deletion request body read; a real one carries one id. */
const DELETE_BODY_MAX = 4096

/**
 * The single directory name the harness stores one session id under: a code
 * unit outside `A-Za-z0-9._-` becomes `~XXXX`, `.` and `..` included, so the
 * mapping is injective over every id and a plugin-generated id
 * (`im:<channel>:dm:<user>:<token>@<domain>`) has a name of its own.
 *
 * This restates `encodeSegment` in the host's session persistence
 * (`@deepseek-ai/dsh-session-persistence-jsonl`), which no shared module hands
 * to the host half, so the storage layout lives beside the one route that reads
 * it.
 */
function sessionDirectoryName(id: string): string {
  if (id === '.') return '~002E'
  if (id === '..') return '~002E~002E'
  let name = ''
  for (let index = 0; index < id.length; index += 1) {
    const unit = id.charAt(index)
    name += unit !== '~' && /^[A-Za-z0-9._-]$/.test(unit)
      ? unit
      : `~${id.charCodeAt(index).toString(16).toUpperCase().padStart(4, '0')}`
  }
  return name
}

/**
 * An id the deletion route takes: the characters a plugin-generated id carries
 * (`:`, `@`), and none that could name a place of its own.
 *
 * The stored name below escapes `/`, `\` and `~` as well, so an id carrying one
 * is refused here rather than silently resolved through the escape: a client
 * naming a path segment is not naming a session.
 */
const SESSION_ID_RE = /^[A-Za-z0-9._\-:@]{1,200}$/

/**
 * Whether the session's agent is inside a turn right now (D86).
 *
 * Only a running turn refuses deletion: a turn in flight is appending to the
 * log, so its directory must not be removed under the writer. A finished turn
 * leaves the agent idle while the host process keeps the session in its live
 * store — only disposal removes that entry, and no service offers disposal by
 * id — so presence in the store must not refuse a conversation that is merely
 * idle. The agents service answers from the agent's status, with any status
 * other than `idle` counting as running. A host without that service falls
 * back to presence in the sessions store, which refuses every live session;
 * a host offering no way to read either set refuses too: an unreadable state
 * cannot authorize the deletion. A read that throws fails the request (500),
 * which refuses the deletion as well.
 */
function sessionRunning(ctx: DshContext, sessionId: string): boolean {
  const agents: DshAgents | undefined = ctx.get('agents')
  if (typeof agents?.get === 'function') {
    const agent = agents.get(sessionId)
    if (agent === undefined || agent === null) return false
    return agent.status !== 'idle'
  }
  const sessions: DshSessions | undefined = ctx.get('sessions')
  if (sessions === null || sessions === undefined) return true
  if (typeof sessions.get === 'function') {
    const found = sessions.get(sessionId)
    return found !== undefined && found !== null
  }
  if (typeof sessions.list === 'function') {
    const listed = sessions.list()
    if (Array.isArray(listed)) {
      return listed.some((item) => (typeof item === 'string' ? item : (item as { id?: string, sessionId?: string } | null)?.id ?? (item as { sessionId?: string } | null)?.sessionId) === sessionId)
    }
  }
  return true
}

/**
 * Flush one live session's buffered events before its directory is removed (D86).
 *
 * An idle live session can still hold events no flush has reached storage yet;
 * removing the directory first would leave that flush writing into a removed
 * tree. A session the store does not hold, or a store without a flush, has
 * nothing to settle here. A failing flush propagates and fails the request.
 */
async function flushLiveSession(ctx: DshContext, sessionId: string) {
  const sessions: DshSessions | undefined = ctx.get('sessions')
  if (typeof sessions?.flush !== 'function' || typeof sessions.get !== 'function') return
  const session = sessions.get(sessionId)
  if (session === undefined || session === null) return
  await sessions.flush(session)
}

/**
 * Drop one id from the workspace registry's archive set, durably.
 *
 * The registry is read at request time: it mounts with the workspace domain and
 * can complete after this plugin. A host without one has no archive set to
 * update — and no archived list to delete from — while a failing unarchive
 * propagates: the route answers 500, the row stays, and the next delete
 * retries through the miss branch.
 */
async function unarchiveSession(ctx: DshContext, sessionId: string) {
  const registry = ctx.get('workspaceRegistry')
  if (typeof registry?.unarchiveSession !== 'function') return
  await registry.unarchiveSession(sessionId)
}

/**
 * Drop one id from the workspace registry's pin set, durably (D86).
 *
 * Deletion is offered on pinned rows too, so the registry entry has to leave
 * with the record; a failing unpin propagates like the unarchive beside it,
 * and the next delete retries through the miss branch.
 */
async function unpinSession(ctx: DshContext, sessionId: string) {
  const registry = ctx.get('workspaceRegistry')
  if (typeof registry?.unpinSession !== 'function') return
  await registry.unpinSession(sessionId)
}

/**
 * Delete one stored session: the directory named by the id under one of the
 * sessions root's working-directory directories, and the id's entries in the
 * workspace registry's archive set and pin set.
 *
 * The id reaches the filesystem as the name the harness stores it under, never
 * as its own spelling, and only after the id check: the lookup is by exact name
 * and the resolved directory must stay inside the sessions root.
 *
 * The archive set can name a session whose stored directory is already gone —
 * an earlier removal took the directory while the registry entry stayed, and
 * the stale session summary keeps its row on the archived list. The miss
 * answers success too: the registry's unarchive runs no existence check and
 * resolves without writing for an id that is not archived, so the entry leaves
 * the set either way and the row is gone for good instead of coming back on
 * the next reload.
 */
async function deleteSession(ctx: DshContext, req: DshRequest, res: DshResponse, peer?: unknown) {
  const refused = refusalOf(ctx, req, peer)
  if (refused !== undefined) {
    sendJson(res, refused, { ok: false, error: refused === 401 ? 'unauthorized' : 'forbidden' })
    return
  }
  const raw = await readRequestBody(req, DELETE_BODY_MAX)
  if (raw === null) {
    // An oversized body leaves its remainder unread: the socket is ended
    // gracefully once this answer is out — `destroy()` would RST it and drop
    // the response itself.
    endSocketAfterAnswer(req, res)
  }
  let request = null
  try {
    request = raw === null ? null : JSON.parse(raw.toString('utf8'))
  } catch {
    // A body that is not JSON is the client's error: the id check below answers 400.
    request = null
  }
  const sessionId = request !== null && typeof request.sessionId === 'string' ? request.sessionId : ''
  if (!SESSION_ID_RE.test(sessionId)) {
    sendJson(res, 400, { ok: false, error: 'invalid session id' })
    return
  }
  // The id is looked up under the name the storage holds it under, never under
  // its own spelling: `:` and `@` in a plugin-generated id are escaped there.
  const storedName = sessionDirectoryName(sessionId)
  if (sessionRunning(ctx, sessionId)) {
    sendJson(res, 409, { ok: false, error: 'session is running' })
    return
  }
  // An idle live session is deleted too (D86): settle its buffered events
  // first, then ask once more — the flush waited, and a turn could have begun
  // meanwhile. No await follows the second answer before the directory scan
  // and removal below, so the refusal and the removal stay one synchronous
  // stretch in this process.
  await flushLiveSession(ctx, sessionId)
  if (sessionRunning(ctx, sessionId)) {
    sendJson(res, 409, { ok: false, error: 'session is running' })
    return
  }
  const root = resolve(harnessPath(ctx, 'sessions'))
  let dir = null
  // The root listing is the storage's own answer, so a failure there is a
  // fault and propagates to the route's 500 answer; a candidate that does not
  // exist is "not under this entry", and the scan moves past it.
  for (const entry of readdirSync(root)) {
    const candidate = join(root, entry, storedName)
    if (statSync(candidate, { throwIfNoEntry: false })?.isDirectory() === true) {
      dir = candidate
      break
    }
  }
  if (dir === null) {
    await unarchiveSession(ctx, sessionId)
    await unpinSession(ctx, sessionId)
    sendJson(res, 200, { ok: true, ghost: true })
    return
  }
  // The comparison has to be between resolved paths: an entry inside the root
  // that is itself a symlink carries a recursive removal out of it, and
  // `resolve` only normalizes the spelling (D75).
  const realRoot = realpathSync(root)
  if (!realpathSync(dir).startsWith(realRoot + sep)) {
    sendJson(res, 403, { ok: false, error: 'session directory outside the sessions root' })
    return
  }
  // A storage fault propagates to the route's 500 answer, carrying the OS error.
  rmSync(dir, { recursive: true, force: true })
  await unarchiveSession(ctx, sessionId)
  await unpinSession(ctx, sessionId)
  sendJson(res, 200, { ok: true, ghost: false })
}

/**
 * Register the plugin's host routes.
 *
 * @param ctx - host plugin context.
 * @param scope - the inject scope that carries the `webServer` declaration, or
 *     `ctx` itself on a host whose context injects nothing.
 * @param models - the subagent selection store the route reads and writes.
 */
export function registerRoutes(ctx: DshContext, scope: DshScope, models: SubagentModelStore) {
  // The built output and the bundled fonts hang off the plugin package's own
  // directory; the fonts a user drops in live under the harness home.
  const root = packageRoot()
  // The copy document is build output beside the client bundle in lib/.
  const file = join(root, 'lib', COPY_FILE)
  const fontsDir = join(root, 'lib', 'fonts')
  /** Where a user's own faces live; resolved per request, so a file added while the host runs is served. */
  const userFontsDir = () => pluginPath(ctx, 'fonts')
  const assetsDir = join(root, 'lib', 'assets')
  const { sendFile, sendAsset } = createStaticFiles(ctx, PACKAGE_NAME, assetsDir)

  scope.effect(() => {
    const disposers: (() => void)[] = []
    const report = (message: string, error: unknown) => ctx.logger?.warn?.(`${PACKAGE_NAME}: ${message}: ${(error as { message?: string } | null)?.message ?? String(error)}`)

    /**
     * Register one route. The web server refuses a path another plugin already
     * holds by throwing; that refusal is reported and the other routes still
     * register, because a throw here would fail this fiber and drop the client
     * bundle — the whole skin — with it (D12).
     *
     * A host that serves no web server at all registers nothing: that is said
     * once here, and nothing below is built, so the teardown is left with the
     * real disposers alone.
     */
    const server = scope.webServer
    if (server === undefined || server === null) {
      report('web server unavailable', new Error('the host carries no webServer service, so no route of this plugin is registered'))
      return
    }
    const register = (label: string, route: DshRoute) => {
      try {
        const dispose = server.register(route)
        // A register that answers nothing has nothing to dispose; a rejection
        // is what the catch below reports.
        if (typeof dispose === 'function') disposers.push(dispose as () => void)
      } catch (error) {
        report(`${label} route unavailable`, error)
      }
    }

    register('model copy', {
      kind: 'prefix',
      path: ROUTE_PREFIX,
      handler: (req: DshRequest, res: DshResponse) => {
        if (methodRefused(req, res, ['GET', 'HEAD'])) return
        /* v8 ignore next -- node:http always sets url on server requests. */
        const sub = new URL(req.url ?? '/', 'http://x').pathname.slice(ROUTE_PREFIX.length)
        if (sub === `/${COPY_FILE}`) {
          sendFile(res, req.method ?? 'GET', file, {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-cache',
          })
          return
        }
        const fontName = sub.startsWith('/fonts/') ? sub.slice('/fonts/'.length) : ''
        const font = fontName !== ''
          ? ((FONT_FILES as Record<string, string | undefined>)[fontName] ??
            (/^harmonyos\/[A-Za-z0-9_-]+\.woff2$/.test(fontName) ? 'font/woff2' : undefined))
          : undefined
        if (font !== undefined) {
          // The whitelisted name is the whole contract; the user's own copy
          // wins over the bundled face of the same name.
          const name = sub.slice('/fonts/'.length)
          const dropped = join(userFontsDir(), name)
          // The filename changes with the package, so a long cache is safe
          // and keeps the code face off the network after first paint.
          sendFile(res, req.method ?? 'GET', existsSync(dropped) ? dropped : join(fontsDir, name), {
            'content-type': font,
            'cache-control': 'public, max-age=86400',
          })
          return
        }
        const sheet = sub.startsWith('/assets/') ? sub.slice('/assets/'.length) : ''
        if (sheet !== '' && !sheet.includes('/')) {
          if (!sendAsset(req, res, sheet)) {
            res.writeHead(404)
            res.end()
          }
          return
        }
        res.writeHead(404)
        res.end()
      },
    })

    register('session delete', {
      kind: 'exact',
      path: SESSION_DELETE_PATH,
      handler: (req: DshRequest, res: DshResponse, peer?: unknown) => {
        // POST only: the browser half sends one id, and a GET must never
        // reach the filesystem.
        if (methodRefused(req, res, ['POST'])) return
        // A fault anywhere in the deletion answers 500 with its message.
        void deleteSession(ctx, req, res, peer).catch((error: unknown) => sendFault(res, error, message => ({ ok: false, error: message })))
      },
    })

    for (const { label, route } of brandRoutes(ctx)) register(label, route)
    for (const { label, route } of wallpaperRoutes(ctx)) register(label, route)
    for (const { label, route } of petRoutes(ctx)) register(label, route)
    for (const { label, route } of petSoundRoutes(ctx)) register(label, route)
    for (const { label, route } of restartRoutes(ctx)) register(label, route)
    for (const { label, route } of subagentModelRoutes(ctx, models)) register(label, route)
    return () => {
      // One route's disposer failing must not keep the others registered
      // (D12); the failure is reported.
      for (const dispose of disposers) {
        try {
          dispose()
        } catch (error) {
          report('route disposal failed', error)
        }
      }
    }
  }, `${PACKAGE_NAME}: host routes`)
}
