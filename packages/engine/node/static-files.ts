/**
 * Serving the files a plugin ships beside its code: one static file per request,
 * and the content-hashed assets a build routed rather than inlined.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import type { DshContext, DshRequest, DshResponse } from './dsh'

/** The build's asset manifest inside the assets directory: which names exist, their type and their storage. */
const ASSETS_MANIFEST = 'manifest.json'

/**
 * @param ctx - host plugin context, for the warning an unreadable manifest leaves.
 * @param packageName - the plugin's name, which prefixes that warning.
 * @param assetsDir - the build output directory holding the routed assets and their manifest.
 */
export function createStaticFiles(ctx: DshContext, packageName: string, assetsDir: string) {
  /** The decompressed payload of each brotli-stored asset served to a client that cannot take it. */
  const unpressed = new Map<string, Buffer>()
  /**
   * The stored bytes of each small routed asset already read, compressed or
   * plain. The names are content hashes — `immutable` in the cache-control
   * below is the same promise — so the bytes cannot change under one name.
   * Large assets are streamed per request instead: a wall video held whole in
   * memory per host would be the cache costing more than the read it saves.
   */
  const storedBytes = new Map<string, Buffer | null>()
  /** The size under which a routed asset is cached in memory; above it the file streams per request. */
  const CACHED_ASSET_BYTES = 1024 * 1024

  /**
   * Answer one request with a static file.
   * @param res - node response.
   * @param method - request method; HEAD sends headers only.
   * @param path - absolute file to read.
   * @param headers - content-type / cache-control pair for the payload.
   * @param body - the payload, when the caller already holds it.
   * @param rangeHeader - the request's range header, when it carries one.
   */
  function sendFile(res: DshResponse, method: string, path: string, headers: Record<string, string>, body: Buffer | null = null, rangeHeader?: string) {
    // An optional file the user never dropped in, or a name no build shipped —
    // including one removed between the manifest's read and this one — is
    // absent: 404. Small files are read whole: an in-place edit then shows up
    // on reload without restarting the host. A file beyond the in-memory
    // threshold streams: a wall video read synchronously would block the
    // host's event loop per request.
    if (body !== null) {
      res.writeHead(200, {
        ...headers,
        'content-length': String(body.byteLength),
      })
      res.end(method === 'HEAD' ? undefined : body)
      return
    }
    let size: number
    try {
      size = statSync(path).size
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        res.writeHead(404)
        res.end()
        return
      }
      throw error
    }
    if (size <= CACHED_ASSET_BYTES) {
      let payload: Buffer
      try {
        payload = readFileSync(path)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          res.writeHead(404)
          res.end()
          return
        }
        throw error
      }
      res.writeHead(200, {
        ...headers,
        'content-length': String(payload.byteLength),
      })
      res.end(method === 'HEAD' ? undefined : payload)
      return
    }
    /**
     * One byte range, for the media a `<video>` element asks for in pieces:
     * a browser that cannot seek refuses the file outright on some engines,
     * and a moov atom at the tail costs the whole download without it. A
     * start beyond the end is a 416; anything richer than a single byte
     * range falls through to the full body, which the spec allows a server
     * to answer any range request with. Only the streamed path needs this:
     * a cached body is cheap to send whole and small enough not to seek in.
     */
    const range = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader ?? '')
    if (range !== null) {
      const start = Number(range[1])
      const end = range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1)
      if (start >= size || end < start) {
        res.writeHead(416, { 'content-range': `bytes */${size}` })
        res.end()
        return
      }
      res.writeHead(206, {
        ...headers,
        'accept-ranges': 'bytes',
        'content-range': `bytes ${start}-${end}/${size}`,
        'content-length': String(end - start + 1),
      })
      if (method === 'HEAD') {
        res.end()
        return
      }
      const stream = createReadStream(path, { start, end })
      stream.on('error', () => res.end())
      stream.pipe(res)
      return
    }
    res.writeHead(200, {
      ...headers,
      'accept-ranges': 'bytes',
      'content-length': String(size),
    })
    if (method === 'HEAD') {
      res.end()
      return
    }
    // The stream is opened after the stat, so a file removed in between fails
    // the stream after the head was written: the response ends truncated,
    // which the content-length mismatch reports to the client as an error.
    const stream = createReadStream(path)
    stream.on('error', () => res.end())
    stream.pipe(res)
  }

  /** The build's asset manifest, or undefined when the build has not run. */
  function readManifest() {
    const path = join(assetsDir, ASSETS_MANIFEST)
    if (!existsSync(path)) return undefined
    try {
      return JSON.parse(readFileSync(path, 'utf8')).assets
    } catch (error) {
      // A manifest that cannot be read is a build that did not finish; say so
      // once per request and answer 404 rather than failing the route (D12).
      ctx.logger?.warn?.(`${packageName}: lib/assets/${ASSETS_MANIFEST} is unreadable: ${(error as { message?: string } | null)?.message ?? String(error)}`)
      return undefined
    }
  }

  /**
   * Answer one request for a routed asset.
   *
   * The manifest is read per request, like every other file here: the build
   * decides what exists, and a rebuild then shows up without restarting the
   * host. A name the manifest does not carry is a 404 — that is also what
   * keeps the directory unreachable by any other spelling.
   *
   * @param req - node request (its accept-encoding decides the payload).
   * @param res - node response.
   * @param name - the file name from the request path.
   * @returns whether the request was answered.
   */
  function sendAsset(req: DshRequest, res: DshResponse, name: string) {
    const asset = readManifest()?.[name]
    if (asset === undefined) return false
    const stored = join(assetsDir, asset.encoding === 'br' ? `${name}.br` : name)
    const headers = {
      'content-type': asset.type,
      'cache-control': 'public, max-age=31536000, immutable',
    }
    const method = req.method ?? 'GET'
    /**
     * The stored bytes: a small asset from memory, undefined for a file too
     * large to hold — its requests fall through to sendFile's own read, which
     * streams them. An absent file is never cached: the bytes are immutable
     * under one content hash, but absence is not — the build rewrites assets
     * in place while the host keeps serving, and a negative entry cached in
     * that window would answer 404 for the process's remaining life. The
     * re-read costs one stat per request of a name that should not exist.
     */
    const readStored = () => {
      const hit = storedBytes.get(name)
      if (hit !== undefined) return hit
      let bytes: Buffer | null = null
      try {
        if (statSync(stored).size > CACHED_ASSET_BYTES) return undefined
        bytes = readFileSync(stored)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      }
      if (bytes !== null) storedBytes.set(name, bytes)
      return bytes
    }
    if (asset.encoding !== 'br') {
      const bytes = readStored()
      if (bytes === null) {
        res.writeHead(404)
        res.end()
        return true
      }
      sendFile(res, method, stored, headers, bytes ?? null, req.headers.range)
      return true
    }
    if (/\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
      const bytes = readStored()
      if (bytes === null) {
        res.writeHead(404)
        res.end()
        return true
      }
      sendFile(res, method, stored, { ...headers, 'content-encoding': 'br' }, bytes ?? null)
      return true
    }
    // A client that does not take brotli: the sheet is decompressed, so it
    // is served rather than missing. Cached: the same few sheets are asked
    // for again on every reload of a page that never got them compressed.
    const cached = unpressed.get(name)
    if (cached !== undefined) {
      sendFile(res, method, stored, headers, cached)
      return true
    }
    if (!existsSync(stored)) {
      res.writeHead(404)
      res.end()
      return true
    }
    try {
      const body = brotliDecompressSync(readFileSync(stored))
      unpressed.set(name, body)
      sendFile(res, method, stored, headers, body)
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        res.writeHead(404)
        res.end()
        return true
      }
      throw error
    }
  }

  return { sendFile, sendAsset }
}
