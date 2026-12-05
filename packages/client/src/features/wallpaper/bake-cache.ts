/**
 * The baked wallpaper bitmaps, kept in IndexedDB across page loads
 * (wallpaper.ts): the blur and the colour treatment a background cannot take
 * on its own are painted into a canvas copy, and that bake costs a full-size
 * filtered draw at every start. The key is the baked answer's whole input —
 * the file's version, the treatment, the blur and the window width it was
 * scaled against — so a hit replays the bytes exactly, and a changed dial or
 * a replaced file misses by construction.
 *
 * The store is a cache, never the only copy: a fault in it stops at this
 * boundary (D12) and the caller bakes again, which is the answer it would
 * have had before the cache existed.
 */

/** The store's own name inside the database the plugin keeps for the page. */
const DATABASE = 'dsh-deepcraft'
const STORE = 'wallpaper-bakes'
/** The entries kept at most; a baked bitmap is a full-size webp, so the oldest make room. */
const MAX_ENTRIES = 12

interface BakeEntry {
  key: string
  blob: Blob
  /** The write's own clock reading, which is what the trim orders the entries by. */
  written: number
}

/** One request as a promise; the error stops at the caller's boundary. */
function requestAnswer<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('indexedDB request failed'))
  })
}

export interface BakeCache {
  /** The stored bitmap for `key`, or null on a miss and on any store fault. */
  read(key: string): Promise<Blob | null>
  /** Keep `blob` under `key` and trim the oldest entries past the cap. */
  write(key: string, blob: Blob): void
  /** Drop the database handle. */
  dispose(): void
}

export function createBakeCache(): BakeCache {
  let database: Promise<IDBDatabase> | null = null
  let dead = false

  /** Open the store once per generation; the promise is kept so concurrent reads share it. */
  function open(): Promise<IDBDatabase> {
    if (dead) return Promise.reject(new Error('bake cache disposed'))
    if (database !== null) return database
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) {
          // The trim reads the entries oldest-first through this index: the
          // store's own key order is the keys' collation, not their age.
          request.result.createObjectStore(STORE, { keyPath: 'key' }).createIndex('written', 'written')
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('indexedDB open failed'))
    })
    database = opening
    opening.catch(() => {
      if (database === opening) database = null
    })
    return opening
  }

  return {
    read(key) {
      return open()
        .then(db => requestAnswer(db.transaction(STORE, 'readonly').objectStore(STORE).get(key) as IDBRequest<BakeEntry | undefined>))
        .then(entry => entry?.blob ?? null, () => null)
    },
    write(key, blob) {
      void (async () => {
        try {
          const db = await open()
          if (dead) return
          // One transaction holds the write and the trim: the count the trim
          // reads already carries the entry just written.
          const transaction = db.transaction(STORE, 'readwrite')
          const store = transaction.objectStore(STORE)
          store.put({ key, blob, written: Date.now() } satisfies BakeEntry)
          let remaining = (await requestAnswer(store.count())) - MAX_ENTRIES
          if (remaining <= 0) return
          await new Promise<void>((resolve, reject) => {
            const cursor = store.index('written').openKeyCursor()
            cursor.onerror = () => reject(cursor.error ?? new Error('indexedDB cursor failed'))
            cursor.onsuccess = () => {
              const entry = cursor.result
              if (entry === null || remaining <= 0) {
                resolve()
                return
              }
              remaining -= 1
              store.delete(entry.primaryKey)
              entry.continue()
            }
          })
        } catch {
          // The baked bytes are reproducible from the source file; a store
          // that refuses them loses only the cache itself (D12).
        }
      })()
    },
    dispose() {
      dead = true
      if (database !== null) void database.then(db => db.close(), () => {})
      database = null
    },
  }
}
