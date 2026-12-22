// packages/host/src/wallpaper-gallery.ts
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, resolve } from "node:path";

// packages/contracts/src/routes.ts
var ROUTE_PREFIX = "/dsh-deepcraft";
var SESSION_DELETE_PATH = `${ROUTE_PREFIX}/session-delete`;
var BRAND_PATH = `${ROUTE_PREFIX}/brand`;
var BRAND_MARK_PATH = `${ROUTE_PREFIX}/brand/mark`;
var BRAND_WORDMARK_PATH = `${ROUTE_PREFIX}/brand/wordmark`;
var PETS_PATH = `${ROUTE_PREFIX}/pets`;
var PETS_ENSURE_PATH = `${PETS_PATH}/ensure`;
var PETS_IMPORT_PATH = `${PETS_PATH}/import`;
var PETS_IMPORT_URL_PATH = `${PETS_PATH}/import-url`;
var SUBAGENT_MODELS_PATH = `${ROUTE_PREFIX}/subagent-models`;
var PETS_IMAGE_PATH = `${PETS_PATH}/image`;
var PET_SOUNDS_PATH = `${ROUTE_PREFIX}/pet-sounds`;
var PET_SOUND_FILE_PATH = `${PET_SOUNDS_PATH}/file`;
var WALLPAPER_PATH = `${ROUTE_PREFIX}/wallpaper`;
var WALLPAPER_FILE_PATH = `${WALLPAPER_PATH}/file`;
var WALLPAPER_GALLERY_PATH = `${WALLPAPER_PATH}/gallery`;
var RESTART_PATH = `${ROUTE_PREFIX}/restart`;

// packages/contracts/src/wallpaper.ts
var WALLPAPER_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "video/mp4": "mp4"
};
var WALLPAPER_MAX_BYTES = 100 * 1024 * 1024;

// packages/engine/node/http.ts
function refusalOf(ctx, req, peer) {
  if (peer !== void 0) return void 0;
  const connection = ctx.get("connection");
  if (typeof connection?.requestRejection === "function") return connection.requestRejection(req);
  if (!isLoopbackPeer(req.socket.remoteAddress)) return 403;
  const host = req.headers.host;
  if (host !== void 0) {
    if (!URL.canParse(`http://${host}`)) return 403;
    const name = new URL(`http://${host}`).hostname;
    if (name !== "localhost" && name !== "[::1]" && !/^127\.\d+\.\d+\.\d+$/.test(name)) return 403;
  }
  const site = req.headers["sec-fetch-site"];
  if (site !== void 0 && site !== "same-origin" && site !== "none") return 403;
  const origin = req.headers.origin;
  if (origin === void 0) return void 0;
  if (!URL.canParse(origin)) return 403;
  return new URL(origin).host === host ? void 0 : 403;
}
function isLoopbackPeer(address) {
  if (address === void 0) return false;
  const plain = address.startsWith("::ffff:") ? address.slice("::ffff:".length) : address;
  return plain === "::1" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(plain);
}
function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(body.byteLength),
    "cache-control": "no-store"
  });
  res.end(body);
}
function endSocketAfterAnswer(req, res) {
  res.once("finish", () => setTimeout(() => req.socket.end(), 0));
}
function methodRefused(req, res, methods) {
  if (req.method !== void 0 && methods.includes(req.method)) return false;
  endSocketAfterAnswer(req, res);
  res.writeHead(405, { allow: methods.join(", ") });
  res.end();
  return true;
}
function fenceRefused(ctx, req, res, peer) {
  const refused = refusalOf(ctx, req, peer);
  if (refused === void 0) return false;
  endSocketAfterAnswer(req, res);
  sendJson(res, refused, { ok: false, error: refused === 401 ? "unauthorized" : "forbidden" });
  return true;
}

// packages/host/src/wallpaper-gallery.ts
import { pluginPath } from "./harness-home.js";
import { mediaFile, serveMedia } from "./media-store.js";
import { sendFault } from "./route-fault.js";
var TYPES = /* @__PURE__ */ new Map([[".jpeg", "image/jpeg"]]);
for (const [type, extension] of Object.entries(WALLPAPER_TYPES)) {
  if (type.startsWith("image/")) TYPES.set(`.${extension}`, type);
}
var byName = new Intl.Collator(void 0, { numeric: true });
var THUMBNAILS = "thumbnails";
var EVERGARDEN_PREFIX = "evergarden:";
var EVERGARDEN_BUILTIN_ALBUM = "Evergarden built-in";
var EVERGARDEN_JOURNAL_ALBUM = "Evergarden Journal";
var EVERGARDEN_PREVIEW_ALBUM = "Evergarden previews";
var PREVIEW_TYPES = /* @__PURE__ */ new Set(["image/jpeg", "image/png", "image/webp"]);
var PREVIEW_HASH = /^[0-9a-f]{64}$/;
function validName(name) {
  return name !== "" && name === name.trim() && !name.startsWith(".") && !name.endsWith(".") && !/[\x00-\x1f\\/:]/.test(name);
}
function directory(path) {
  return lstatSync(path, { throwIfNoEntry: false })?.isDirectory() === true;
}
function imageIn(dir, name) {
  const type = TYPES.get(extname(name).toLowerCase());
  if (type === void 0) return null;
  const path = join(dir, name);
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size === 0 || stat.size > WALLPAPER_MAX_BYTES) return null;
  return mediaFile(path, type, stat);
}
function listGallery(root) {
  const images = [];
  if (!directory(root)) return images;
  for (const album of readdirSync(root, { withFileTypes: true })) {
    if (!album.isDirectory() || !validName(album.name)) continue;
    const dir = join(root, album.name);
    const thumbnails = join(dir, THUMBNAILS);
    const hasThumbnails = directory(thumbnails);
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !validName(entry.name)) continue;
      const original = imageIn(dir, entry.name);
      if (original === null) continue;
      const thumbnail = hasThumbnails ? imageIn(thumbnails, entry.name) : null;
      images.push({
        id: `${album.name}/${entry.name}`,
        album: album.name,
        title: entry.name.slice(0, -extname(entry.name).length),
        type: original.type,
        version: original.version,
        thumbnailVersion: thumbnail?.version
      });
    }
  }
  return images.sort((a, b) => byName.compare(a.id, b.id));
}
function findImage(root, id, thumbnail) {
  const parts = id.split("/");
  if (parts.length !== 2 || !parts.every(validName) || !directory(root)) return null;
  const [album, name] = parts;
  const dir = join(root, album);
  if (!directory(dir)) return null;
  const original = imageIn(dir, name);
  if (original === null || !thumbnail) return original;
  const thumbnails = join(dir, THUMBNAILS);
  return directory(thumbnails) ? imageIn(thumbnails, name) : null;
}
function evergardenHome() {
  const override = process.env.EVERGARDEN_HOME?.trim();
  return override === void 0 || override === "" ? join(homedir(), ".evergarden") : resolve(override);
}
function evergardenCacheHome() {
  const override = process.env.EVERGARDEN_CACHE_HOME?.trim();
  if (override !== void 0 && override !== "") return resolve(override);
  if (process.platform !== "win32") return null;
  const local = process.env.LOCALAPPDATA?.trim();
  return local === void 0 || local === "" ? join(homedir(), "AppData", "Local", "Evergarden") : join(local, "Evergarden");
}
function slugTitle(slug) {
  return slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function journalTitle(dir, slug) {
  try {
    const manifest = JSON.parse(readFileSync(join(dir, "evergarden.json"), "utf8"));
    if (typeof manifest.title === "string") {
      const title = manifest.title.trim();
      if (title !== "") return title.slice(0, 80);
    }
  } catch {
  }
  return slugTitle(slug);
}
function listEvergarden(home) {
  const images = [];
  const builtins = join(home, "builtin", "items");
  if (directory(builtins)) {
    for (const entry of readdirSync(builtins, { withFileTypes: true })) {
      if (!entry.isFile() || !validName(entry.name)) continue;
      const original = imageIn(builtins, entry.name);
      if (original === null) continue;
      const stem = entry.name.slice(0, -extname(entry.name).length);
      images.push({
        id: `${EVERGARDEN_PREFIX}builtin:${entry.name}`,
        album: EVERGARDEN_BUILTIN_ALBUM,
        title: slugTitle(stem),
        type: original.type,
        version: original.version
      });
    }
  }
  const journals = join(home, "journal", "items");
  if (directory(journals)) {
    for (const entry of readdirSync(journals, { withFileTypes: true })) {
      if (!entry.isDirectory() || !validName(entry.name)) continue;
      const dir = join(journals, entry.name);
      const preview = imageIn(dir, "preview.jpg");
      if (preview === null) continue;
      images.push({
        id: `${EVERGARDEN_PREFIX}journal:${entry.name}`,
        album: EVERGARDEN_JOURNAL_ALBUM,
        title: journalTitle(dir, entry.name),
        type: preview.type,
        version: preview.version
      });
    }
  }
  return images.sort((a, b) => byName.compare(a.id, b.id));
}
function downloadedJournalIds(home) {
  const ids = /* @__PURE__ */ new Set();
  const journals = join(home, "journal", "items");
  if (directory(journals)) {
    for (const entry of readdirSync(journals, { withFileTypes: true })) {
      if (entry.isDirectory() && validName(entry.name)) ids.add(entry.name);
    }
  }
  return ids;
}
function catalogTitle(item, fallback) {
  const title = item.title;
  if (typeof title === "string" && title.trim() !== "") return title.trim().slice(0, 80);
  if (title !== null && typeof title === "object") {
    const texts = title;
    for (const key of ["en", "zh-Hans"]) {
      const text = texts[key];
      if (typeof text === "string" && text.trim() !== "") return text.trim().slice(0, 80);
    }
  }
  return fallback;
}
function imageObject(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size === 0 || stat.size > WALLPAPER_MAX_BYTES) return null;
  let fd = null;
  try {
    fd = openSync(path, "r");
    const head = Buffer.alloc(12);
    readSync(fd, head, 0, head.length, 0);
    const jpeg = head[0] === 255 && head[1] === 216 && head[2] === 255;
    const png = head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const webp = head.subarray(0, 4).toString("ascii") === "RIFF" && head.subarray(8, 12).toString("ascii") === "WEBP";
    if (jpeg) return mediaFile(path, "image/jpeg", stat);
    if (png) return mediaFile(path, "image/png", stat);
    if (webp) return mediaFile(path, "image/webp", stat);
    return null;
  } catch {
    return null;
  } finally {
    if (fd !== null) closeSync(fd);
  }
}
function listEvergardenPreviews(cacheHome, downloaded) {
  const images = [];
  const seen = /* @__PURE__ */ new Set();
  const addCatalog = (catalogFile, objects) => {
    let catalog;
    try {
      catalog = JSON.parse(readFileSync(catalogFile, "utf8"));
    } catch {
      return;
    }
    if (!Array.isArray(catalog.items)) return;
    for (const raw of catalog.items) {
      if (raw === null || typeof raw !== "object") continue;
      const item = raw;
      const itemId = typeof item.id === "string" && validName(item.id) ? item.id : null;
      if (itemId !== null && downloaded.has(itemId)) continue;
      const hash = item.thumb?.sha256;
      if (typeof hash !== "string" || !PREVIEW_HASH.test(hash) || seen.has(hash)) continue;
      if (typeof item.thumb?.type !== "string" || !PREVIEW_TYPES.has(item.thumb.type)) continue;
      const file = imageObject(join(objects, hash.slice(0, 2), hash));
      if (file === null) continue;
      seen.add(hash);
      images.push({
        id: `${EVERGARDEN_PREFIX}preview:${hash}`,
        album: EVERGARDEN_PREVIEW_ALBUM,
        title: catalogTitle(item, itemId ?? hash.slice(0, 8)),
        type: file.type,
        version: file.version
      });
    }
  };
  const journal = join(cacheHome, "journal");
  addCatalog(join(journal, "sources", "journal-official", "_", "catalog.json"), join(journal, "objects"));
  const extras = join(journal, "extra");
  if (directory(extras)) {
    for (const source of readdirSync(extras, { withFileTypes: true })) {
      if (!source.isDirectory() || !validName(source.name)) continue;
      const objects = join(extras, source.name, "objects");
      const catalogs = join(extras, source.name, "sources");
      if (!directory(catalogs)) continue;
      for (const catalog of readdirSync(catalogs, { withFileTypes: true })) {
        if (!catalog.isDirectory() || !validName(catalog.name)) continue;
        addCatalog(join(catalogs, catalog.name, "_", "catalog.json"), objects);
      }
    }
  }
  return images.sort((a, b) => byName.compare(a.id, b.id));
}
function findEvergardenPreview(cacheHome, hash) {
  if (!PREVIEW_HASH.test(hash)) return null;
  const journal = join(cacheHome, "journal");
  const objectPath = (objects) => join(objects, hash.slice(0, 2), hash);
  const direct = imageObject(objectPath(join(journal, "objects")));
  if (direct !== null) return direct;
  const extras = join(journal, "extra");
  if (!directory(extras)) return null;
  for (const source of readdirSync(extras, { withFileTypes: true })) {
    if (!source.isDirectory() || !validName(source.name)) continue;
    const found = imageObject(objectPath(join(extras, source.name, "objects")));
    if (found !== null) return found;
  }
  return null;
}
function findEvergarden(home, cacheHome, id, thumbnail) {
  if (thumbnail || !id.startsWith(EVERGARDEN_PREFIX)) return null;
  const key = id.slice(EVERGARDEN_PREFIX.length);
  if (key.startsWith("builtin:")) {
    const name = key.slice("builtin:".length);
    return validName(name) ? imageIn(join(home, "builtin", "items"), name) : null;
  }
  if (key.startsWith("journal:")) {
    const slug = key.slice("journal:".length);
    if (!validName(slug)) return null;
    const dir = join(home, "journal", "items", slug);
    return directory(dir) ? imageIn(dir, "preview.jpg") : null;
  }
  if (key.startsWith("preview:") && cacheHome !== null) {
    return findEvergardenPreview(cacheHome, key.slice("preview:".length));
  }
  return null;
}
function galleryRoute(ctx) {
  return {
    kind: "exact",
    path: WALLPAPER_GALLERY_PATH,
    handler(req, res, peer) {
      const params = new URL(req.url ?? "/", "http://local").searchParams;
      const id = params.get("id");
      if (methodRefused(req, res, id === null ? ["GET"] : ["GET", "HEAD"]) || fenceRefused(ctx, req, res, peer)) return;
      try {
        const root = pluginPath(ctx, "wallpapers");
        if (id === null) {
          let evergarden = [];
          const append = (load) => {
            try {
              evergarden.push(...load());
            } catch (error) {
              ctx.logger?.warn?.(`Wallpaper gallery (Evergarden): ${String(error)}`);
            }
          };
          const home = evergardenHome();
          append(() => listEvergarden(home));
          const cache = evergardenCacheHome();
          if (cache !== null) append(() => listEvergardenPreviews(cache, downloadedJournalIds(home)));
          sendJson(res, 200, [...listGallery(root), ...evergarden]);
          return;
        }
        const thumbnail = params.has("thumbnail");
        const file = id.startsWith(EVERGARDEN_PREFIX) ? findEvergarden(evergardenHome(), evergardenCacheHome(), id, thumbnail) : findImage(root, id, thumbnail);
        if (file === null) {
          res.writeHead(404, { "cache-control": "no-store" });
          res.end();
          return;
        }
        serveMedia(file, req, res, { "cache-control": "private, no-cache" });
      } catch (error) {
        ctx.logger?.warn?.(`Wallpaper gallery: ${String(error)}`);
        sendFault(res, error, () => ({ ok: false, error: "Cannot read the wallpaper gallery" }));
      }
    }
  };
}
export {
  galleryRoute
};
