// packages/host/src/restart.ts
import { existsSync as existsSync2, mkdirSync as mkdirSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { spawn } from "node:child_process";
import { join as join3 } from "node:path";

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

// packages/contracts/src/package.ts
var PACKAGE_NAME = "dsh-deepcraft";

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

// packages/engine/node/cache-file.ts
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join as join2 } from "node:path";

// packages/engine/node/harness-home.ts
import { homedir } from "node:os";
import { join } from "node:path";
function harnessPath(ctx, ...segments) {
  const resolvePath = ctx.get("dshHomePath");
  if (typeof resolvePath === "function") return resolvePath(...segments);
  return join(process.env.DSH_HOME ?? join(homedir(), ".dsh"), ...segments);
}

// packages/engine/node/cache-file.ts
function createCacheFiles(packageName) {
  return {
    /** One path inside this plugin's cache directory in the harness home. */
    cachePath(ctx, ...segments) {
      return join2(harnessPath(ctx, "cache", packageName), ...segments);
    },
    /**
     * One JSON document from disk.
     *
     * @param ctx - host plugin context, for the warning a failure leaves.
     * @param path - the file to read.
     * @param label - what the file is, for the warning.
     * @returns the parsed document, or undefined when it is absent or unreadable.
     */
    readJsonDocument(ctx, path, label) {
      if (!existsSync(path)) return void 0;
      try {
        return JSON.parse(readFileSync(path, "utf8"));
      } catch (error) {
        ctx.logger?.warn?.(`${packageName}: ${label} unreadable (${error.message})`);
        return void 0;
      }
    },
    /**
     * Replace one cache file through a temporary file.
     *
     * @param ctx - host plugin context, for the warning a failure leaves.
     * @param path - the file to write.
     * @param label - what the file is, for the warning.
     * @param document - the value to store.
     * @returns whether the file now holds the document.
     */
    writeJsonDocument(ctx, path, label, document) {
      const temporary = `${path}.${process.pid}.tmp`;
      try {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(temporary, JSON.stringify(document), "utf8");
        renameSync(temporary, path);
        return true;
      } catch (error) {
        ctx.logger?.warn?.(`${packageName}: ${label} not written: ${error.message}`);
        return false;
      }
    }
  };
}

// packages/host/src/restart.ts
var HELPER_FILE = "restart-helper.cjs";
var CHECKER_FILE = "restart-check.ps1";
var HELPER_SETTLE_MS = 1500;
function checkerScript() {
  return [
    "$pidTarget = [int]$args[0]",
    "$exe = $args[1]",
    '$p = Get-CimInstance Win32_Process -Filter "ProcessId=$pidTarget" -ErrorAction SilentlyContinue',
    "if ($null -eq $p -or $null -eq $p.ExecutablePath -or $p.ExecutablePath -ne $exe) { exit 3 }",
    "exit 0",
    ""
  ].join("\r\n");
}
function helperScript() {
  return `'use strict'
// Written by packages/host/src/restart.ts before every restart; see that
// module for why this process must sit outside the tree it ends.
const { spawn, spawnSync } = require('node:child_process')
const [pidText, exe, checker] = process.argv.slice(2)
const pid = Number(pidText)

function relaunch() {
  // The helper itself only runs because ELECTRON_RUN_AS_NODE was set for it;
  // inherited further, the variable turns the relaunched executable back into
  // bare Node, where it exits before opening any window.
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const child = spawn(exe, [], { detached: true, stdio: 'ignore', env })
  child.unref()
}

function endTreeThenRelaunch() {
  if (process.platform === 'win32') {
    const check = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', checker, String(pid), exe], { stdio: 'ignore' })
    if (check.status !== 0) process.exit(3)
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    try { process.kill(pid, 'SIGKILL') } catch { process.exit(3) }
  }
  // taskkill answers once termination is issued, not once the tree has
  // fully unwound; the single-instance lock must be released before the
  // new process asks for it, or it forwards to a dying shell and exits.
  setTimeout(relaunch, 2500)
}

setTimeout(endTreeThenRelaunch, ${HELPER_SETTLE_MS})
`;
}
function desktopShellTarget() {
  if (process.platform !== "win32" && process.platform !== "darwin" && process.platform !== "linux") return null;
  const entry = (process.argv[1] ?? "").replace(/\\/g, "/");
  if (!entry.includes("@deepseek-ai/dsh-desktop-host/")) return null;
  const exe = process.execPath;
  if (/node(\.exe)?$/i.test(exe)) return null;
  if (!existsSync2(exe)) return null;
  const shellPid = process.ppid;
  if (typeof shellPid !== "number" || shellPid <= 0) return null;
  return { exe, shellPid };
}
function launcherScript() {
  return [
    'Set sh = CreateObject("WScript.Shell")',
    "Dim exe, rest, i",
    "exe = WScript.Arguments(0)",
    'rest = ""',
    "For i = 1 To WScript.Arguments.Count - 1",
    '  rest = rest & " """ & WScript.Arguments(i) & """"',
    "Next",
    'sh.Run """" & exe & """" & rest, 0, False',
    ""
  ].join("\r\n");
}
var LAUNCHER_FILE = "restart-launch.vbs";
function armRestart(ctx, target) {
  const files = createCacheFiles(PACKAGE_NAME);
  const dir = files.cachePath(ctx);
  mkdirSync2(dir, { recursive: true });
  const helper = join3(dir, HELPER_FILE);
  writeFileSync2(helper, helperScript(), "utf8");
  writeFileSync2(join3(dir, CHECKER_FILE), checkerScript(), "utf8");
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: "1" };
  if (process.platform === "win32") {
    writeFileSync2(join3(dir, LAUNCHER_FILE), launcherScript(), "utf8");
    const launcher = spawn("wscript.exe", [join3(dir, LAUNCHER_FILE), target.exe, helper, String(target.shellPid), target.exe, join3(dir, CHECKER_FILE)], {
      detached: true,
      stdio: "ignore",
      // ELECTRON_RUN_AS_NODE must reach the helper, or the shell executable
      // boots as the application instead of running the script as plain Node.
      env
    });
    launcher.unref();
    return;
  }
  const child = spawn(target.exe, [helper, String(target.shellPid), target.exe], {
    detached: true,
    stdio: "ignore",
    env
  });
  child.unref();
}
function restartRoutes(ctx) {
  return [{
    label: "restart",
    route: {
      kind: "exact",
      path: RESTART_PATH,
      handler: (req, res, peer) => {
        const refused = refusalOf(ctx, req, peer);
        if (refused !== void 0) {
          endSocketAfterAnswer(req, res);
          sendJson(res, refused, { ok: false, error: refused === 401 ? "unauthorized" : "forbidden" });
          return;
        }
        const target = desktopShellTarget();
        if (req.method === "GET" || req.method === "HEAD") {
          sendJson(res, 200, { ok: true, restart: target === null ? null : { exe: target.exe } });
          return;
        }
        if (methodRefused(req, res, ["POST"])) return;
        if (target === null) {
          sendJson(res, 409, { ok: false, error: "not the desktop application" });
          return;
        }
        try {
          armRestart(ctx, target);
        } catch (error) {
          sendJson(res, 500, { ok: false, error: error?.message ?? String(error) });
          return;
        }
        sendJson(res, 200, { ok: true });
      }
    }
  }];
}
export {
  checkerScript,
  desktopShellTarget,
  helperScript,
  launcherScript,
  restartRoutes
};
