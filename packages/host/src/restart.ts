/**
 * Restarting the desktop application from inside its own host process (D75).
 *
 * The shell restarts itself through its application menu (`app.relaunch()`),
 * which nothing in the harness can reach, and the harness offers no relaunch
 * of its own: a host process that simply exits leaves the shell's backend in
 * its error state. What a plugin can do is what the reader does by hand —
 * end the application and start it again — so this route arms a detached
 * helper for exactly that sequence:
 *
 *   1. the helper confirms the pid it was given still runs the executable it
 *      was given, so a reused pid can never take an unrelated process down;
 *   2. it force-ends the shell's whole process tree, which includes this host
 *      process — the reason the helper must sit outside that tree;
 *   3. it starts the executable again and exits.
 *
 * On Windows a child process belongs to its parent's tree however it is
 * spawned, so `taskkill /T` would end the helper mid-work. The escape is a
 * wscript launcher: it exits at once, the helper's recorded parent id then
 * names a dead process, and the tree walk cannot reach it (both facts
 * verified against live processes during development). The helper runs in
 * the shell executable itself with ELECTRON_RUN_AS_NODE, because the install
 * is not guaranteed to carry a standalone Node.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { RESTART_PATH } from '@dsh-deepcraft/contracts/routes'
import { PACKAGE_NAME } from '@dsh-deepcraft/contracts/package'
import type { DshContext, DshRoute } from '@dsh-deepcraft/engine/node/dsh'
import { endSocketAfterAnswer, methodRefused, refusalOf, sendJson } from '@dsh-deepcraft/engine/node/http'
import { createCacheFiles } from '@dsh-deepcraft/engine/node/cache-file'

/** The helper's file inside the plugin's cache directory; overwritten on every restart. */
const HELPER_FILE = 'restart-helper.cjs'

/** The identity checker's file beside the helper, read by powershell -File so no quoting crosses a command line. */
const CHECKER_FILE = 'restart-check.ps1'

/** How long the helper waits before ending the tree, so this route's answer reaches the page first. */
const HELPER_SETTLE_MS = 1500

/**
 * The pid-identity check, parameterized on argv: exit 0 only while the pid
 * still runs the executable it is about to end. PowerShell's `-eq` is
 * case-insensitive, which is what a Windows path comparison needs.
 */
export function checkerScript(): string {
  return [
    '$pidTarget = [int]$args[0]',
    '$exe = $args[1]',
    '$p = Get-CimInstance Win32_Process -Filter "ProcessId=$pidTarget" -ErrorAction SilentlyContinue',
    'if ($null -eq $p -or $null -eq $p.ExecutablePath -or $p.ExecutablePath -ne $exe) { exit 3 }',
    'exit 0',
    '',
  ].join('\r\n')
}

/**
 * The helper's script. It is plain CommonJS because it runs in the shell
 * executable as plain Node: no plugin import may reach it, and everything it
 * needs arrives on argv — the pid to end, the executable to start again, and
 * the identity checker's path.
 */
export function helperScript(): string {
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
  // taskkill answers once termination is issued, not once the tree has\n  // fully unwound; the single-instance lock must be released before the\n  // new process asks for it, or it forwards to a dying shell and exits.\n  setTimeout(relaunch, 2500)
}

setTimeout(endTreeThenRelaunch, ${HELPER_SETTLE_MS})
`
}

/**
 * The executable and the shell process this generation could restart, or null
 * when this host process is not the desktop shell's host child: the shell
 * spawns that child in its own executable with ELECTRON_RUN_AS_NODE, running
 * the desktop-host entry, so all three facts must hold together — anything
 * less means `dsh web` or a development harness, where ending the parent
 * process ends nothing the reader expects.
 */
export function desktopShellTarget(): { exe: string, shellPid: number } | null {
  if (process.platform !== 'win32' && process.platform !== 'darwin' && process.platform !== 'linux') return null
  const entry = (process.argv[1] ?? '').replace(/\\/g, '/')
  if (!entry.includes('@deepseek-ai/dsh-desktop-host/')) return null
  const exe = process.execPath
  if (/node(\.exe)?$/i.test(exe)) return null
  if (!existsSync(exe)) return null
  const shellPid = process.ppid
  if (typeof shellPid !== 'number' || shellPid <= 0) return null
  return { exe, shellPid }
}

/**
 * The VBScript one-liner that re-executes its own arguments. A launcher is
 * the only quoting-safe chain breaker Windows offers: `cmd /c start` cannot
 * take a spaced path through Node's spawn quoting, and PowerShell 5.1's
 * Start-Process mangles embedded quotes in -ArgumentList. `sh.Run` receives
 * one command string, so this script does the quoting itself; wscript exits
 * at once, and the helper's recorded parent id then names a dead process,
 * which is what keeps it out of the tree taskkill enumerates (both facts
 * verified against live processes during development).
 */
export function launcherScript(): string {
  return [
    'Set sh = CreateObject("WScript.Shell")',
    'Dim exe, rest, i',
    'exe = WScript.Arguments(0)',
    'rest = ""',
    'For i = 1 To WScript.Arguments.Count - 1',
    '  rest = rest & " """ & WScript.Arguments(i) & """"',
    'Next',
    'sh.Run """" & exe & """" & rest, 0, False',
    '',
  ].join('\r\n')
}

/** The launcher's file beside the helper. */
const LAUNCHER_FILE = 'restart-launch.vbs'

/**
 * Write the helper and launch it outside the process tree it will end. On
 * Windows the wscript detour is the whole point (see the module header); on
 * POSIX a plain detached spawn already survives its parent.
 */
function armRestart(ctx: DshContext, target: { exe: string, shellPid: number }): void {
  const files = createCacheFiles(PACKAGE_NAME)
  const dir = files.cachePath(ctx)
  mkdirSync(dir, { recursive: true })
  const helper = join(dir, HELPER_FILE)
  writeFileSync(helper, helperScript(), 'utf8')
  writeFileSync(join(dir, CHECKER_FILE), checkerScript(), 'utf8')
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
  if (process.platform === 'win32') {
    writeFileSync(join(dir, LAUNCHER_FILE), launcherScript(), 'utf8')
    const launcher = spawn('wscript.exe', [join(dir, LAUNCHER_FILE), target.exe, helper, String(target.shellPid), target.exe, join(dir, CHECKER_FILE)], {
      detached: true,
      stdio: 'ignore',
      // ELECTRON_RUN_AS_NODE must reach the helper, or the shell executable
      // boots as the application instead of running the script as plain Node.
      env,
    })
    launcher.unref()
    return
  }
  const child = spawn(target.exe, [helper, String(target.shellPid), target.exe], {
    detached: true,
    stdio: 'ignore',
    env,
  })
  child.unref()
}

/**
 * The restart route, for the caller to register: `GET` answers whether this
 * generation can perform a restart, `POST` arms it. The fence is the one every
 * route touching the user's machine runs (engine/node/http.ts).
 */
export function restartRoutes(ctx: DshContext): { label: string, route: DshRoute }[] {
  return [{
    label: 'restart',
    route: {
      kind: 'exact',
      path: RESTART_PATH,
      handler: (req, res, peer?: unknown) => {
        const refused = refusalOf(ctx, req, peer)
        if (refused !== undefined) {
          endSocketAfterAnswer(req, res)
          sendJson(res, refused, { ok: false, error: refused === 401 ? 'unauthorized' : 'forbidden' })
          return
        }
        const target = desktopShellTarget()
        if (req.method === 'GET' || req.method === 'HEAD') {
          sendJson(res, 200, { ok: true, restart: target === null ? null : { exe: target.exe } })
          return
        }
        if (methodRefused(req, res, ['POST'])) return
        if (target === null) {
          sendJson(res, 409, { ok: false, error: 'not the desktop application' })
          return
        }
        try {
          armRestart(ctx, target)
        } catch (error) {
          sendJson(res, 500, { ok: false, error: (error as { message?: string } | null)?.message ?? String(error) })
          return
        }
        sendJson(res, 200, { ok: true })
      },
    },
  }]
}
