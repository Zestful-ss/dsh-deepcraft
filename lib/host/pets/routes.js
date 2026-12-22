// packages/contracts/src/pets.ts
var PET_MANIFEST_MAX_BYTES = 64 * 1024;
var PET_IMAGE_MAX_BYTES = 16 * 1024 * 1024;
var PET_ARCHIVE_MAX_BYTES = 20 * 1024 * 1024;
var PET_EXTRACTED_MAX_BYTES = 20 * 1024 * 1024;
var PET_ID_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
var PETDEX_ASSETS = "https://assets.petdex.dev/pets/";
var PETDEX_PRESETS = [
  { id: "crab-buddy", pageUrl: "https://petdex.dev/pets/crab-buddy", assetBase: `${PETDEX_ASSETS}crab-buddy-cc20d1c90732/` },
  { id: "claude-opus-scholar", pageUrl: "https://petdex.dev/pets/claude-opus-scholar", assetBase: `${PETDEX_ASSETS}claude-opus-scholar-88dade9b63fd/` },
  { id: "whaledou", pageUrl: "https://petdex.dev/pets/whaledou", assetBase: `${PETDEX_ASSETS}whaledou-c4cb6b24fb56/` },
  { id: "deepseek", pageUrl: "https://petdex.dev/pets/deepseek", assetBase: `${PETDEX_ASSETS}deepseek-c3fa684cfe03/` }
];
function isPetId(value) {
  return PET_ID_RE.test(value);
}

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

// packages/host/src/pets/routes.ts
import { PetRefusal } from "./errors.js";
import { ensurePreset, importFromPetdex, importZip, listPets, readPetImage } from "./library.js";
var JSON_BODY_MAX = 8 * 1024;
var ID_IN_PATH_RE = /^([a-z0-9][a-z0-9-]{0,62})$/;
async function jsonBody(req) {
  const raw = await readRequestBody(req, JSON_BODY_MAX);
  if (raw === null) throw new PetRefusal(`the request is larger than ${JSON_BODY_MAX} bytes`, 413);
  let body;
  try {
    body = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new PetRefusal("the request is not JSON", 400);
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) throw new PetRefusal("the request is not a JSON object", 400);
  return body;
}
function sendFailure(res, error, fallback) {
  if (error instanceof PetRefusal) {
    sendJson(res, error.status, { ok: false, error: error.message });
    return;
  }
  sendJson(res, 500, { ok: false, error: fallback });
}
function answer(res, promise) {
  void promise.then((payload) => {
    sendJson(res, 200, { ok: true, ...payload });
  }, (error) => {
    sendFailure(res, error, error?.message ?? String(error));
  });
}
function guarded(ctx, req, res, methods, peer) {
  return methodRefused(req, res, methods) || fenceRefused(ctx, req, res, peer);
}
function petRoutes(ctx) {
  return [{
    label: "pets library",
    route: {
      kind: "exact",
      path: PETS_PATH,
      handler: (req, res, peer) => {
        if (guarded(ctx, req, res, ["GET", "HEAD"], peer)) return;
        answer(res, listPets());
      }
    }
  }, {
    label: "pet ensure",
    route: {
      kind: "exact",
      path: PETS_ENSURE_PATH,
      handler: (req, res, peer) => {
        if (guarded(ctx, req, res, ["POST"], peer)) return;
        answer(res, jsonBody(req).then((body) => {
          if (typeof body.id !== "string" || !isPetId(body.id)) throw new PetRefusal("the request names no pet id", 400);
          return ensurePreset(body.id).then((pet) => ({ pet }));
        }));
      }
    }
  }, {
    label: "pet import",
    route: {
      kind: "exact",
      path: PETS_IMPORT_PATH,
      handler: (req, res, peer) => {
        if (guarded(ctx, req, res, ["POST"], peer)) return;
        const type = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
        if (type !== "application/zip" && type !== "application/x-zip-compressed") {
          endSocketAfterAnswer(req, res);
          sendJson(res, 415, { ok: false, error: "the import must be a ZIP archive" });
          return;
        }
        answer(res, readRequestBody(req, PET_ARCHIVE_MAX_BYTES).then((raw) => {
          if (raw === null) throw new PetRefusal(`the archive is larger than ${PET_ARCHIVE_MAX_BYTES} bytes`, 413);
          return importZip(new Uint8Array(raw)).then((pet) => ({ pet }));
        }));
      }
    }
  }, {
    label: "pet import link",
    route: {
      kind: "exact",
      path: PETS_IMPORT_URL_PATH,
      handler: (req, res, peer) => {
        if (guarded(ctx, req, res, ["POST"], peer)) return;
        answer(res, jsonBody(req).then((body) => {
          if (typeof body.url !== "string") throw new PetRefusal("the request names no Petdex link", 400);
          return importFromPetdex(body.url).then((pet) => ({ pet }));
        }));
      }
    }
  }, {
    label: "pet image",
    route: {
      kind: "prefix",
      path: PETS_IMAGE_PATH,
      handler: (req, res, peer) => {
        if (guarded(ctx, req, res, ["GET", "HEAD"], peer)) return;
        const sub = new URL(req.url ?? "/", "http://local").pathname.slice(PETS_IMAGE_PATH.length);
        const match = /^\/([^/]+)$/.exec(sub);
        let name = "";
        try {
          name = match === null ? "" : decodeURIComponent(match[1]);
        } catch {
        }
        if (!ID_IN_PATH_RE.test(name)) {
          sendJson(res, 404, { ok: false, error: "no such pet" });
          return;
        }
        void readPetImage(name).then(({ bytes, type }) => {
          res.writeHead(200, {
            "content-type": type === "png" ? "image/png" : "image/webp",
            "content-length": String(bytes.byteLength),
            // The address carries the content version, so a hit is the same bytes.
            "cache-control": "private, max-age=31536000, immutable",
            "x-content-type-options": "nosniff"
          });
          res.end(req.method === "HEAD" ? void 0 : Buffer.from(bytes));
        }, (error) => {
          sendFailure(res, error, "the image could not be read");
        });
      }
    }
  }];
}
export {
  petRoutes
};
