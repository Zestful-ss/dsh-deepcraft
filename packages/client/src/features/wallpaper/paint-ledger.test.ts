import { describe, expect, it } from 'vitest'
import { createPaintLedger } from './paint-ledger'

describe('the wallpaper paint ledger', () => {
  it('answers a paint that is still the standing one', () => {
    const ledger = createPaintLedger()
    const first = ledger.begin('a')
    expect(ledger.standing()).toBe('a')
    expect(ledger.owns(first)).toBe(true)
  })

  it('retires the first paint of a filter walked A → B → A, however that key stands again', () => {
    const ledger = createPaintLedger()
    const firstA = ledger.begin('a')
    ledger.begin('b')
    const secondA = ledger.begin('a')
    // The key of the first paint stands again — its sequence does not.
    expect(ledger.standing()).toBe('a')
    expect(ledger.owns(firstA)).toBe(false)
    expect(ledger.owns(secondA)).toBe(true)
  })

  it('retires every paint in flight when the surfaces are taken down for another source', () => {
    const ledger = createPaintLedger()
    const builtin = ledger.begin('builtin-image')
    ledger.retire()
    const custom = ledger.begin('custom-image')
    expect(ledger.owns(builtin)).toBe(false)
    expect(ledger.owns(custom)).toBe(true)
  })

  it('leaves the standing key to the paint that lands after a failure retires its own', () => {
    const ledger = createPaintLedger()
    const first = ledger.begin('a')
    expect(ledger.owns(first)).toBe(true)
    ledger.retire()
    expect(ledger.standing()).toBe(null)
    const second = ledger.begin('a')
    expect(ledger.owns(second)).toBe(true)
    expect(ledger.owns(first)).toBe(false)
  })
})
