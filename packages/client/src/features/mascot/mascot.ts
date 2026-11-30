import { MASCOT_OFF, MASCOT_PETDEX, MASCOT_SCOPE_ALL } from '../../constants'
import { readPrefs, resolveMascot } from '../../core/prefs'
import { createPetdexMascot } from './petdex'
import { createCompanions } from './companions'
import { createIslandMascot, isIslandPet } from './island'
import { decodePet, ensurePet, loadPetLibrary } from '../../shared/petdex'
import { loadPetSounds, resetPetSounds } from '../../shared/pet-sound'
import type { PetDescriptor } from '@dsh-deepcraft/contracts/pets'
import type { HostContext } from '@dsh-deepcraft/engine/host'
import type { FeatureUi } from '../../core/feature'
import type manifest from './mascot.manifest'

/**
 * The companion on the composer: the reader's Petdex package, the shipped
 * island character, or none (D80).
 *
 * `brand` means the reader's current pet choice (`chatPet`): an island id
 * draws the packaged still sprite, every other id a Petdex package drawn from
 * its own atlas; `off` retires the composer guest. `companions` adds a second
 * island pet beside it with the corner ornaments, and `ornaments` keeps the
 * furniture alone. `mascotScope` decides whether the guest also stands in the
 * conversation. One chat instance is on the page at a time. A package that
 * cannot be fetched or decoded leaves the previous instance in place instead
 * of blanking the corner.
 */
export function install(ctx: HostContext, ui: FeatureUi<typeof manifest>) {
  const companions = createCompanions(ctx, ui)
  let petdex: { id: string, player: ReturnType<typeof createPetdexMascot> } | null = null
  /** The package the current request is for, so a pass does not start it twice. */
  let requested: string | null = null
  /** Bumped by every request and teardown; a late answer for an older one is dropped. */
  let generation = 0
  /** The package that failed last, and when: a broken package is retried after a pause, not every pass. */
  let failedId: string | null = null
  let failedAt = 0

  function releaseChat() {
    if (petdex !== null) {
      petdex.player.dispose()
      petdex = null
    }
    requested = null
    failedId = null
    generation += 1
  }

  async function openPetdex(id: string, conversation: boolean) {
    if (requested === id) return
    if (failedId === id && Date.now() - failedAt < 10000) return
    requested = id
    const token = ++generation
    // An installed package wins over a shipped island id it collides with:
    // the reader's own package is what they picked. The library read fails
    // open: a host that cannot list its packages keeps the island answer.
    const installed = isIslandPet(id)
      ? await loadPetLibrary(true).then(lib => lib.pets.find(pet => pet.id === id) !== undefined, () => true)
      : false
    if (token !== generation) return
    if (isIslandPet(id) && !installed) {
      try {
        const next = createIslandMascot(ctx, ui, id)
        next.sync(conversation)
        if (petdex !== null) petdex.player.dispose()
        petdex = { id, player: next }
      } catch (error) {
        // A broken island package names the pet it could not stand up; the
        // previous guest keeps playing, and this id gets its own cooldown
        // rather than rethrowing every pass.
        console.warn(`[dsh-deepcraft] the chat pet "${id}" could not be shown:`, error)
        failedId = id
        failedAt = Date.now()
        requested = null
      }
      return
    }
    let pet: PetDescriptor
    try {
      pet = await ensurePet(id)
      await decodePet(pet)
    } catch (error) {
      // The previous guest keeps playing; the settings page names the reason
      // for an import it performed itself. A broken package is not fetched
      // again on the next pass.
      console.warn(`[dsh-deepcraft] the chat pet "${id}" could not be loaded:`, error)
      if (token === generation) {
        failedId = id
        failedAt = Date.now()
        requested = null
      }
      return
    }
    if (token !== generation) return
    const prefs = readPrefs()
    if (resolveMascot(prefs) !== MASCOT_PETDEX || prefs.chatPet !== id) return
    failedId = null
    try {
      const next = createPetdexMascot(ctx, ui, pet)
      // The scope was read before the fetch; the page the mascot lands on is
      // the one the reader sees now. The guest is only seated once it plays.
      next.sync(prefs.mascotScope === MASCOT_SCOPE_ALL)
      if (petdex !== null) petdex.player.dispose()
      petdex = { id, player: next }
    } catch (error) {
      // A malformed package can stand down the whole player: keep the guest
      // that was playing and leave the pick free for another try (D12).
      console.warn(`[dsh-deepcraft] the chat pet "${id}" could not be shown:`, error)
      requested = null
    }
  }

  function sync() {
    const prefs = readPrefs()
    const mascot = resolveMascot(prefs)
    const conversation = prefs.mascotScope === MASCOT_SCOPE_ALL
    if (mascot === MASCOT_PETDEX) {
      // The companion goes first: rebuilding or retiring it rewrites the anchor
      // mark the chat pet shares, and the chat pet's own sync writes it last.
      companions.sync(conversation, prefs)
      if (petdex !== null) petdex.player.sync(conversation)
      void openPetdex(prefs.chatPet, conversation)
    } else if (mascot === MASCOT_OFF) {
      releaseChat()
    }
  }

  function onActivity() {
    petdex?.player.onActivity()
    companions.onActivity()
  }

  ui.mascot = { sync, onActivity }
  loadPetSounds()

  return () => {
    releaseChat()
    companions.dispose()
    resetPetSounds()
    delete ui.mascot
  }
}
