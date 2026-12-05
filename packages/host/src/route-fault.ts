import type { DshResponse } from '@dsh-deepcraft/engine/node/dsh'
import { sendJson } from '@dsh-deepcraft/engine/node/http'

/**
 * One route fault's answer: the asynchronous work a route handler fires is a
 * rejection the process otherwise carries unreported, and the `.catch` that
 * ends it answers 500 with the fault's own message. An answer already on its
 * way can no longer carry one — the stream is half-written — so the socket
 * is destroyed instead. What the document carries beside `ok: false` is the
 * route's own contract, built from the fault's message by the caller.
 */
export function sendFault(res: DshResponse, error: unknown, payload: (message: string) => object): void {
  if (res.headersSent) {
    res.destroy()
    return
  }
  const message = (error as { message?: string } | null)?.message ?? String(error)
  sendJson(res, 500, payload(String(message)))
}
