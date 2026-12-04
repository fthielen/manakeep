import { expect, it } from 'vitest'
import { countCards, emptyLibrary, overview, readBackup, setProxy, writeBackup, type Library, type Printing } from './data'
import { addDeckLine, bindCopies, createDeck, deckCoverage, deleteDeck, editDeckLine, releaseCopies, renameDeck } from './decks'
const printing: Printing = { name: 'Example', set: 'ABC', collectorNumber: '12★', foil: false, scryfallId: null }
function fixture(): Library {
  const lib = createDeck(createDeck(emptyLibrary(), 'First'), 'Second')
  lib.lists.push({ id: 'list', name: 'Binder', kind: 'owned', cards: [] })
  lib.stock.push({ ...printing, id: 'stock', quantity: 4, proxy: false, deckId: null, listId: 'list' })
  return lib
}
it('partially binds binder copies, conserves ownership, and never reuses another deck’s copies', () => {
  const lib = fixture(), id = lib.decks[0].id
  const bound = bindCopies(lib, 'stock', 2, id)
  expect(lib.stock[0].quantity).toBe(4)
  expect(countCards(bound.stock)).toBe(4)
  expect(countCards(overview(bound.stock, 'General collection'))).toBe(2)
  expect(countCards(overview(bound.stock, 'All collection'))).toBe(4)
  expect(bound.stock[0]).toMatchObject({ quantity: 2, listId: 'list', deckId: null })
  const assigned = bound.stock.find(c => c.deckId === id)!
  expect(assigned).toMatchObject({ quantity: 2, listId: null })
  expect(bound.decks[0].cards[0].quantity).toBe(2)
  expect(() => bindCopies(bound, assigned.id, 1, lib.decks[1].id)).toThrow('available copies')
  const released = releaseCopies(bound, assigned.id, 1)
  expect(countCards(released.stock)).toBe(4)
  expect(countCards(overview(released.stock, 'General collection'))).toBe(3)
  expect(deckCoverage(released, id)).toEqual([{ real: 1, proxy: 0, missing: 1 }])
})
it('reports exact real/proxy coverage without allocating the same stack twice to commander/main', () => {
  let lib = fixture(); const id = lib.decks[0].id
  lib = addDeckLine(addDeckLine(lib, id, printing, 2, true), id, printing, 2)
  lib = bindCopies(lib, 'stock', 3, id)
  const assigned = lib.stock.find(c => c.deckId === id)!
  lib = setProxy(lib, assigned.id, 1, true)
  expect(deckCoverage(lib, id)).toEqual([{ real: 2, proxy: 0, missing: 0 }, { real: 0, proxy: 1, missing: 1 }])
  expect(countCards(overview(lib.stock, 'All collection'))).toBe(3)
  expect(countCards(overview(lib.stock, 'Including proxies'))).toBe(4)
})
it('keeps edition, finish and known language IDs separate and counts unavailable slots', () => {
  let lib = fixture(); const id = lib.decks[0].id
  lib = addDeckLine(lib, id, { ...printing, foil: true }, 1)
  lib = addDeckLine(lib, id, { ...printing, set: 'XYZ' }, 1)
  lib = bindCopies(lib, 'stock', 1, id)
  expect(deckCoverage(lib, id)).toEqual([{ real: 0, proxy: 0, missing: 1 }, { real: 0, proxy: 0, missing: 1 }, { real: 1, proxy: 0, missing: 0 }])
  lib.stock.find(c => c.deckId === id)!.scryfallId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  lib.decks[0].cards[2].scryfallId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  expect(deckCoverage(lib, id)[2].missing).toBe(1)
})
it('editing/removing the plan or deleting a deck never deletes physical copies', () => {
  let lib = fixture(); const id = lib.decks[0].id
  lib = bindCopies(lib, 'stock', 4, id)
  lib = editDeckLine(lib, id, 0, 1, true)
  expect(lib.decks[0].cards[0]).toMatchObject({ quantity: 1, commander: true })
  expect(countCards(lib.stock)).toBe(4)
  lib = editDeckLine(lib, id, 0, 0, false)
  expect(lib.decks[0].cards).toEqual([])
  expect(countCards(lib.stock)).toBe(4)
  lib = deleteDeck(lib, id)
  expect(countCards(overview(lib.stock, 'General collection'))).toBe(4)
  expect(lib.stock.every(c => c.deckId === null && c.listId === null)).toBe(true)
  expect(readBackup(writeBackup(lib))).toEqual(lib)
})
it('rejects invalid quantities, missing destinations and empty names atomically', () => {
  const lib = fixture(), before = writeBackup(lib)
  for (const n of [0, -1, 1.5, 5, NaN]) expect(() => bindCopies(lib, 'stock', n, lib.decks[0].id)).toThrow()
  expect(() => bindCopies(lib, 'stock', 1, 'missing')).toThrow()
  expect(() => createDeck(lib, ' ')).toThrow()
  expect(renameDeck(lib, lib.decks[0].id, ' Renamed ').decks[0].name).toBe('Renamed')
  expect(writeBackup(lib)).toBe(before)
})
it('disassembles a deck into the pool preserving proxies, foil, quantities, IDs, surplus, and other decks',()=>{
 let lib=fixture();const first=lib.decks[0].id,second=lib.decks[1].id
 lib=bindCopies(lib,'stock',3,first)
 const assigned=lib.stock.find(c=>c.deckId===first)!
 lib=setProxy(lib,assigned.id,1,true)
 lib=bindCopies(lib,'stock',1,second)
 const proxy=lib.stock.find(c=>c.deckId===first&&c.proxy)!
 proxy.foil=true
 const before=structuredClone(lib.stock)
 const result=deleteDeck(lib,first)
 expect(result.decks.map(d=>d.id)).toEqual([second])
 expect(result.stock).toEqual(before.map(c=>c.deckId===first?{...c,deckId:null}:c))
 expect(countCards(result.stock)).toBe(4)
 expect(countCards(overview(result.stock,'General collection'))).toBe(2)
 expect(countCards(overview(result.stock,'All collection'))).toBe(3)
 expect(countCards(overview(result.stock,'Including proxies'))).toBe(4)
 expect(lib.stock).toEqual(before)
})
