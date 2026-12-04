import { expect, it } from 'vitest'
import { findCardDetails, indexCardDetails } from './card-details'
import type { CardInfo } from './scryfall'
const printing = { name: 'Example', set: 'abc', collectorNumber: '24★', foil: false, scryfallId: null }
const info: CardInfo = { id: '00000000-0000-0000-0000-000000000001', name: 'Example', set: 'ABC', collectorNumber: '24★', finishes: ['nonfoil', 'foil'], setName: 'Example', type: 'Artifact', text: '', mana: '', faces: [], url: 'https://scryfall.com' }
it('shows exact checkpointed artwork before the final Scryfall IDs are saved', () => {
  const index = indexCardDetails([info])
  expect(findCardDetails(printing, index)).toBe(info)
  expect(printing.scryfallId).toBeNull()
  expect(findCardDetails({ ...printing, collectorNumber: '24' }, index)).toBeUndefined()
  expect(findCardDetails({ ...printing, scryfallId: 'different-id' }, index)).toBeUndefined()
  expect(findCardDetails({ ...printing, name: 'Different name' }, index)).toBeUndefined()
})
