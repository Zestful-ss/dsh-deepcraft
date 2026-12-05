/**
 * The frame pipeline (D40): every frame callback the skin needs goes through
 * one `requestAnimationFrame`, split into a read phase and a write phase.
 * Every task's `read` runs first, then every task's `write`, so the features
 * measure the layout the frame started with and never force a layout between
 * each other's writes. A `write` may still read; it then sees the writes made
 * before it in this frame.
 *
 * A task asked for while a frame runs belongs to the next frame. A task
 * cancelled while its frame runs is not called again in that frame. A task
 * that throws is reported and the rest of the frame runs (D12).
 */
export interface FrameTask {
  read?(now: number): void
  write?(now: number): void
}

/** The tasks the next frame runs, in request order. */
let queued: FrameTask[] = []
/**
 * The generation each live request is: cancelling or finishing removes the
 * task's generation here. A task cancelled and requested again while its frame
 * runs is live under a *newer* generation: the running frame answers only the
 * generation it was handed, so the cancelled request stays cancelled and the
 * new one is the next frame's — never silently neither.
 */
const liveGenerations = new Map<FrameTask, number>()
let nextGeneration = 1
let handle = 0

function runFrame(now: number) {
  handle = 0
  const tasks = queued
  queued = []
  // The requests this frame answers, by their generation at the frame's
  // start: a task cancelled and requested again mid-frame carries a newer
  // generation, which this frame never executes — the cancelled request stays
  // cancelled, and the new one waits for its own frame.
  const running = new Map<FrameTask, number>()
  for (const task of tasks) {
    const generation = liveGenerations.get(task)
    if (generation !== undefined) running.set(task, generation)
  }
  for (const task of tasks) {
    if (task.read === undefined || liveGenerations.get(task) !== running.get(task)) continue
    try { task.read(now) } catch (error) { reportError(error) }
  }
  for (const task of tasks) {
    if (liveGenerations.get(task) !== running.get(task)) continue
    liveGenerations.delete(task)
    if (task.write === undefined) continue
    try { task.write(now) } catch (error) { reportError(error) }
  }
}

/**
 * Run a task on the next frame.
 * @returns cancel: the task does not run, or does not run its remaining phase.
 *   Cancelling only the request it was handed back for: a newer request of the
 *   same task object is a different one and survives it.
 */
export function requestFrame(task: FrameTask) {
  if (liveGenerations.has(task)) throw new Error('frame: this task is already requested')
  const generation = nextGeneration
  nextGeneration += 1
  liveGenerations.set(task, generation)
  queued.push(task)
  if (handle === 0) handle = requestAnimationFrame(runFrame)
  return () => {
    if (liveGenerations.get(task) !== generation) return
    liveGenerations.delete(task)
    const at = queued.indexOf(task)
    if (at !== -1) queued.splice(at, 1)
    if (queued.length === 0 && handle !== 0) {
      cancelAnimationFrame(handle)
      handle = 0
    }
  }
}
