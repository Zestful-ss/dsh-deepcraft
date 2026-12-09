import { installSessionBlock, sessionRows } from '../../shared/session-block'
import type { SessionBlockRow, SessionBlockServices } from '../../shared/session-block'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './recent.manifest'
import { closeDeleteConfirmation } from './confirm'
import { copy } from './copy'
import { sessionDeleteButton } from './delete-button'
import { installHostRowDelete } from './host-rows'
import { selectRecent } from './select'

/**
 * The recent conversations, at the very top of the sidebar (D86).
 *
 * A reader's working set is what they touched today: this block lists the
 * conversations whose last activity is inside the day, newest first, capped so a
 * busy day cannot push the host's own list off the screen. It sits above the
 * pinned aggregate and the host's workspace groups, draws the host's own status
 * dot and menu, and adds the delete action the host's row does not offer —
 * deleting the stored conversation, behind a confirmation
 * (features/recent/confirm.ts). The same action stands on the pinned block's
 * rows and, through host-rows.ts, on the host's own workspace rows.
 *
 * The block's mount, subscriptions and drawing are the shared one
 * (packages/client/src/shared/session-block.ts); this module picks the rows,
 * hides the ones the reader deleted, draws the delete action, and follows
 * the host's rows with it.
 */

export function install(ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  /** The conversations this page deleted: the host's list drops them once it rescans. */
  const deleted = new Set<string>()

  /** The day's rows, in the order the block draws them. */
  function gather(services: SessionBlockServices): SessionBlockRow[] | null {
    const snapshot = services.workspaces.list.getSnapshot()
    const list = services.sessions.list.getSnapshot()
    for (const id of [...deleted]) if (list.byId[id] === undefined) deleted.delete(id)
    const candidates = list.ids
      .map(id => list.byId[id])
      .filter(summary => summary !== undefined && !deleted.has(summary.id))
    const picked = selectRecent(candidates, new Set(snapshot.archivedSessionIds), Date.now())
    return sessionRows(ctx, services, picked.map(entry => entry.id))
  }

  const block = installSessionBlock(ctx, {
    kind: 'recent',
    heading: () => copy('recentHeading'),
    menuLabel: (title: string) => copy('recentMenu', { title }),
    place: 'first',
    schedule: () => ui.schedule?.(),
    gather,
    extraActions: row => sessionDeleteButton({
      title: row.title,
      sessionId: row.id,
      onDeleted() {
        deleted.add(row.id)
        ui.schedule?.()
      },
    }),
  })
  const hostRows = installHostRowDelete(ctx, {
    onDeleted(sessionId) {
      deleted.add(sessionId)
      ui.schedule?.()
    },
    isDeleted(sessionId) {
      return deleted.has(sessionId)
    },
  })
  ui.recent = {
    sync() {
      hostRows.sync()
      block.sync()
    },
    // Every source the block follows is a subscription that schedules its own
    // pass; what it reads sits in the sidebar, which a batch inside the
    // conversation column never touches (D40).
    skipOnContentOnly: true,
  }
  return () => {
    // An open confirmation is body-mounted, so the block's own teardown does
    // not reach it: a reload would leave its buttons answering a dead page.
    closeDeleteConfirmation()
    delete ui.recent
    hostRows.dispose()
    block.dispose()
  }
}
