import type { HostWorkspaceListSnapshot } from '@dsh-deepcraft/contracts/services'

/**
 * Session titles by workspace, read from the host's workspace list service:
 * the surfaces that list recent conversations file each session under the
 * workspace title this mapping carries.
 */

/** Workspace title by session id, from the workspace list's own accounting. */
export function workspaceTitles(snapshot: HostWorkspaceListSnapshot) {
  const titles: Record<string, string> = {}
  for (let i = 0; i < snapshot.items.length; i++) {
    const workspace = snapshot.items[i]
    for (let s = 0; s < workspace.sessionIds.length; s++) {
      if (titles[workspace.sessionIds[s]] === undefined) titles[workspace.sessionIds[s]] = workspace.title
    }
  }
  return titles
}
