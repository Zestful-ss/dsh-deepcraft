// packages/contracts/src/package.ts
var PACKAGE_NAME = "dsh-deepcraft";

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

// packages/host/src/routes.ts
import { existsSync as existsSync2, readdirSync, realpathSync, rmSync, statSync as statSync2 } from "node:fs";
import { join as join3, resolve, sep } from "node:path";
import { brandRoutes } from "./brand.js";

// packages/engine/node/harness-home.ts
import { homedir } from "node:os";
import { join } from "node:path";
function harnessPath(ctx, ...segments) {
  const resolvePath = ctx.get("dshHomePath");
  if (typeof resolvePath === "function") return resolvePath(...segments);
  return join(process.env.DSH_HOME ?? join(homedir(), ".dsh"), ...segments);
}

// packages/host/src/routes.ts
import { pluginPath } from "./harness-home.js";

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
function readRequestBody(req, limit) {
  return new Promise((settle) => {
    const chunks = [];
    let size = 0;
    let over = false;
    let done = false;
    const finish = (body) => {
      if (done) return;
      done = true;
      settle(body);
    };
    req.on("data", (chunk) => {
      if (over) return;
      size += chunk.length;
      if (size > limit) {
        over = true;
        finish(null);
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    req.on("end", () => {
      if (!over) finish(Buffer.concat(chunks));
    });
    req.on("error", () => {
      if (!over) finish(null);
    });
    req.on("close", () => {
      if (!over) finish(null);
    });
  });
}

// packages/host/src/routes.ts
import { sendFault } from "./route-fault.js";

// packages/engine/node/static-files.ts
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { join as join2 } from "node:path";
import { brotliDecompressSync } from "node:zlib";
var ASSETS_MANIFEST = "manifest.json";
function createStaticFiles(ctx, packageName, assetsDir) {
  const unpressed = /* @__PURE__ */ new Map();
  const storedBytes = /* @__PURE__ */ new Map();
  const CACHED_ASSET_BYTES = 1024 * 1024;
  function sendFile(res, method, path, headers, body = null, rangeHeader) {
    if (body !== null) {
      res.writeHead(200, {
        ...headers,
        "content-length": String(body.byteLength)
      });
      res.end(method === "HEAD" ? void 0 : body);
      return;
    }
    let size;
    try {
      size = statSync(path).size;
    } catch (error) {
      if (error.code === "ENOENT") {
        res.writeHead(404);
        res.end();
        return;
      }
      throw error;
    }
    if (size <= CACHED_ASSET_BYTES) {
      let payload;
      try {
        payload = readFileSync(path);
      } catch (error) {
        if (error.code === "ENOENT") {
          res.writeHead(404);
          res.end();
          return;
        }
        throw error;
      }
      res.writeHead(200, {
        ...headers,
        "content-length": String(payload.byteLength)
      });
      res.end(method === "HEAD" ? void 0 : payload);
      return;
    }
    const range = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader ?? "");
    if (range !== null) {
      const start = Number(range[1]);
      const end = range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1);
      if (start >= size || end < start) {
        res.writeHead(416, { "content-range": `bytes */${size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        ...headers,
        "accept-ranges": "bytes",
        "content-range": `bytes ${start}-${end}/${size}`,
        "content-length": String(end - start + 1)
      });
      if (method === "HEAD") {
        res.end();
        return;
      }
      const stream2 = createReadStream(path, { start, end });
      stream2.on("error", () => res.end());
      stream2.pipe(res);
      return;
    }
    res.writeHead(200, {
      ...headers,
      "accept-ranges": "bytes",
      "content-length": String(size)
    });
    if (method === "HEAD") {
      res.end();
      return;
    }
    const stream = createReadStream(path);
    stream.on("error", () => res.end());
    stream.pipe(res);
  }
  function readManifest() {
    const path = join2(assetsDir, ASSETS_MANIFEST);
    if (!existsSync(path)) return void 0;
    try {
      return JSON.parse(readFileSync(path, "utf8")).assets;
    } catch (error) {
      ctx.logger?.warn?.(`${packageName}: lib/assets/${ASSETS_MANIFEST} is unreadable: ${error?.message ?? String(error)}`);
      return void 0;
    }
  }
  function sendAsset(req, res, name) {
    const asset = readManifest()?.[name];
    if (asset === void 0) return false;
    const stored = join2(assetsDir, asset.encoding === "br" ? `${name}.br` : name);
    const headers = {
      "content-type": asset.type,
      "cache-control": "public, max-age=31536000, immutable"
    };
    const method = req.method ?? "GET";
    const readStored = () => {
      const hit = storedBytes.get(name);
      if (hit !== void 0) return hit;
      let bytes = null;
      try {
        if (statSync(stored).size > CACHED_ASSET_BYTES) return void 0;
        bytes = readFileSync(stored);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      if (bytes !== null) storedBytes.set(name, bytes);
      return bytes;
    };
    if (asset.encoding !== "br") {
      const bytes = readStored();
      if (bytes === null) {
        res.writeHead(404);
        res.end();
        return true;
      }
      sendFile(res, method, stored, headers, bytes ?? null, req.headers.range);
      return true;
    }
    if (/\bbr\b/.test(req.headers["accept-encoding"] ?? "")) {
      const bytes = readStored();
      if (bytes === null) {
        res.writeHead(404);
        res.end();
        return true;
      }
      sendFile(res, method, stored, { ...headers, "content-encoding": "br" }, bytes ?? null);
      return true;
    }
    const cached = unpressed.get(name);
    if (cached !== void 0) {
      sendFile(res, method, stored, headers, cached);
      return true;
    }
    if (!existsSync(stored)) {
      res.writeHead(404);
      res.end();
      return true;
    }
    try {
      const body = brotliDecompressSync(readFileSync(stored));
      unpressed.set(name, body);
      sendFile(res, method, stored, headers, body);
      return true;
    } catch (error) {
      if (error.code === "ENOENT") {
        res.writeHead(404);
        res.end();
        return true;
      }
      throw error;
    }
  }
  return { sendFile, sendAsset };
}

// packages/host/src/routes.ts
import { packageRoot } from "./package-root.js";
import { petRoutes } from "./pets/routes.js";
import { petSoundRoutes } from "./pet-sound.js";
import { wallpaperRoutes } from "./wallpaper.js";
import { restartRoutes } from "./restart.js";
import { subagentModelRoutes } from "./subagent-models/route.js";
var COPY_FILE = "model-descriptions.json";
var FONT_FILES = {
  "JetBrainsMonoVariable.ttf": "font/ttf",
  "JetBrainsMonoItalicVariable.ttf": "font/ttf",
  "AnthropicSansWebText.ttf": "font/ttf",
  "AnthropicSerifWebText.ttf": "font/ttf",
  "AnthropicMonoWeb.ttf": "font/ttf",
  "InterVariable.woff2": "font/woff2",
  "NotoSerifVariable.woff2": "font/woff2",
  "GeistSansVariable.woff2": "font/woff2",
  "FixelText-Regular.woff2": "font/woff2",
  "FixelText-Medium.woff2": "font/woff2",
  "FixelText-SemiBold.woff2": "font/woff2",
  "AtkinsonHyperlegibleNextVariable.woff2": "font/woff2",
  "SourceSerif4Variable.woff2": "font/woff2",
  "SourceSerif4Variable-Italic.woff2": "font/woff2",
  "LiterataVariable.woff2": "font/woff2",
  "LiterataVariable-Italic.woff2": "font/woff2",
  "EBGaramondVariable.woff2": "font/woff2",
  "EBGaramondVariable-Italic.woff2": "font/woff2",
  "GeistMonoVariable.woff2": "font/woff2",
  "GeistMonoVariable-Italic.woff2": "font/woff2",
  "FiraCodeVariable.woff2": "font/woff2",
  "CommitMono-Regular.woff2": "font/woff2",
  "CommitMono-Italic.woff2": "font/woff2"
};
var ASSETS_PATH = `${ROUTE_PREFIX}/assets/`;
var DELETE_BODY_MAX = 4096;
function sessionDirectoryName(id) {
  if (id === ".") return "~002E";
  if (id === "..") return "~002E~002E";
  let name = "";
  for (let index = 0; index < id.length; index += 1) {
    const unit = id.charAt(index);
    name += unit !== "~" && /^[A-Za-z0-9._-]$/.test(unit) ? unit : `~${id.charCodeAt(index).toString(16).toUpperCase().padStart(4, "0")}`;
  }
  return name;
}
var SESSION_ID_RE = /^[A-Za-z0-9._\-:@]{1,200}$/;
function sessionRunning(ctx, sessionId) {
  const agents = ctx.get("agents");
  if (typeof agents?.get === "function") {
    const agent = agents.get(sessionId);
    if (agent === void 0 || agent === null) return false;
    return agent.status !== "idle";
  }
  const sessions = ctx.get("sessions");
  if (sessions === null || sessions === void 0) return true;
  if (typeof sessions.get === "function") {
    const found = sessions.get(sessionId);
    return found !== void 0 && found !== null;
  }
  if (typeof sessions.list === "function") {
    const listed = sessions.list();
    if (Array.isArray(listed)) {
      return listed.some((item) => (typeof item === "string" ? item : item?.id ?? item?.sessionId) === sessionId);
    }
  }
  return true;
}
async function flushLiveSession(ctx, sessionId) {
  const sessions = ctx.get("sessions");
  if (typeof sessions?.flush !== "function" || typeof sessions.get !== "function") return;
  const session = sessions.get(sessionId);
  if (session === void 0 || session === null) return;
  await sessions.flush(session);
}
async function unarchiveSession(ctx, sessionId) {
  const registry = ctx.get("workspaceRegistry");
  if (typeof registry?.unarchiveSession !== "function") return;
  await registry.unarchiveSession(sessionId);
}
async function unpinSession(ctx, sessionId) {
  const registry = ctx.get("workspaceRegistry");
  if (typeof registry?.unpinSession !== "function") return;
  await registry.unpinSession(sessionId);
}
async function deleteSession(ctx, req, res, peer) {
  const refused = refusalOf(ctx, req, peer);
  if (refused !== void 0) {
    sendJson(res, refused, { ok: false, error: refused === 401 ? "unauthorized" : "forbidden" });
    return;
  }
  const raw = await readRequestBody(req, DELETE_BODY_MAX);
  if (raw === null) {
    endSocketAfterAnswer(req, res);
  }
  let request = null;
  try {
    request = raw === null ? null : JSON.parse(raw.toString("utf8"));
  } catch {
    request = null;
  }
  const sessionId = request !== null && typeof request.sessionId === "string" ? request.sessionId : "";
  if (!SESSION_ID_RE.test(sessionId)) {
    sendJson(res, 400, { ok: false, error: "invalid session id" });
    return;
  }
  const storedName = sessionDirectoryName(sessionId);
  if (sessionRunning(ctx, sessionId)) {
    sendJson(res, 409, { ok: false, error: "session is running" });
    return;
  }
  await flushLiveSession(ctx, sessionId);
  if (sessionRunning(ctx, sessionId)) {
    sendJson(res, 409, { ok: false, error: "session is running" });
    return;
  }
  const root = resolve(harnessPath(ctx, "sessions"));
  let dir = null;
  for (const entry of readdirSync(root)) {
    const candidate = join3(root, entry, storedName);
    if (statSync2(candidate, { throwIfNoEntry: false })?.isDirectory() === true) {
      dir = candidate;
      break;
    }
  }
  if (dir === null) {
    await unarchiveSession(ctx, sessionId);
    await unpinSession(ctx, sessionId);
    sendJson(res, 200, { ok: true, ghost: true });
    return;
  }
  const realRoot = realpathSync(root);
  if (!realpathSync(dir).startsWith(realRoot + sep)) {
    sendJson(res, 403, { ok: false, error: "session directory outside the sessions root" });
    return;
  }
  rmSync(dir, { recursive: true, force: true });
  await unarchiveSession(ctx, sessionId);
  await unpinSession(ctx, sessionId);
  sendJson(res, 200, { ok: true, ghost: false });
}
function registerRoutes(ctx, scope, models) {
  const root = packageRoot();
  const file = join3(root, "lib", COPY_FILE);
  const fontsDir = join3(root, "lib", "fonts");
  const userFontsDir = () => pluginPath(ctx, "fonts");
  const assetsDir = join3(root, "lib", "assets");
  const { sendFile, sendAsset } = createStaticFiles(ctx, PACKAGE_NAME, assetsDir);
  scope.effect(() => {
    const disposers = [];
    const report = (message, error) => ctx.logger?.warn?.(`${PACKAGE_NAME}: ${message}: ${error?.message ?? String(error)}`);
    const server = scope.webServer;
    if (server === void 0 || server === null) {
      report("web server unavailable", new Error("the host carries no webServer service, so no route of this plugin is registered"));
      return;
    }
    const register = (label, route) => {
      try {
        const dispose = server.register(route);
        if (typeof dispose === "function") disposers.push(dispose);
      } catch (error) {
        report(`${label} route unavailable`, error);
      }
    };
    register("model copy", {
      kind: "prefix",
      path: ROUTE_PREFIX,
      handler: (req, res) => {
        if (methodRefused(req, res, ["GET", "HEAD"])) return;
        const sub = new URL(req.url ?? "/", "http://x").pathname.slice(ROUTE_PREFIX.length);
        if (sub === `/${COPY_FILE}`) {
          sendFile(res, req.method ?? "GET", file, {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-cache"
          });
          return;
        }
        const fontName = sub.startsWith("/fonts/") ? sub.slice("/fonts/".length) : "";
        const font = fontName !== "" ? FONT_FILES[fontName] ?? (/^harmonyos\/[A-Za-z0-9_-]+\.woff2$/.test(fontName) ? "font/woff2" : void 0) : void 0;
        if (font !== void 0) {
          const name = sub.slice("/fonts/".length);
          const dropped = join3(userFontsDir(), name);
          sendFile(res, req.method ?? "GET", existsSync2(dropped) ? dropped : join3(fontsDir, name), {
            "content-type": font,
            "cache-control": "public, max-age=86400"
          });
          return;
        }
        const sheet = sub.startsWith("/assets/") ? sub.slice("/assets/".length) : "";
        if (sheet !== "" && !sheet.includes("/")) {
          if (!sendAsset(req, res, sheet)) {
            res.writeHead(404);
            res.end();
          }
          return;
        }
        res.writeHead(404);
        res.end();
      }
    });
    register("session delete", {
      kind: "exact",
      path: SESSION_DELETE_PATH,
      handler: (req, res, peer) => {
        if (methodRefused(req, res, ["POST"])) return;
        void deleteSession(ctx, req, res, peer).catch((error) => sendFault(res, error, (message) => ({ ok: false, error: message })));
      }
    });
    for (const { label, route } of brandRoutes(ctx)) register(label, route);
    for (const { label, route } of wallpaperRoutes(ctx)) register(label, route);
    for (const { label, route } of petRoutes(ctx)) register(label, route);
    for (const { label, route } of petSoundRoutes(ctx)) register(label, route);
    for (const { label, route } of restartRoutes(ctx)) register(label, route);
    for (const { label, route } of subagentModelRoutes(ctx, models)) register(label, route);
    return () => {
      for (const dispose of disposers) {
        try {
          dispose();
        } catch (error) {
          report("route disposal failed", error);
        }
      }
    };
  }, `${PACKAGE_NAME}: host routes`);
}
export {
  registerRoutes
};
