import { describe, expect, it } from 'vitest'
import { addCopies, applyImport, collectionValue, countCards, emptyLibrary, overview, parseText, readBackup, setProxy, validateLibrary, writeBackup } from './data'
import { acquireWanted, addWanted, createList, deleteList, editWanted, moveCopiesToList, removeWanted, renameList } from './lists'
const printing = { name: 'Example Card', set: 'ABC', collectorNumber: '1', foil: false, scryfallId: '00000000-0000-0000-0000-000000000001' }
function fixture() {
  let library = addCopies(emptyLibrary(), printing, 5, false)
  library = createList(library, 'Binder', 'owned')
  library = createList(library, 'Trades', 'owned')
  return createList(library, 'Wishlist', 'unowned')
}
describe('owned and unowned lists', () => {
  it('creates and renames stable list IDs without altering ownership', () => {
    const library = fixture(), id = library.lists[0].id
    const next = renameList(library, id, '  New binder  ')
    expect(next.lists[0]).toMatchObject({ id, name: 'New binder', kind: 'owned' })
    expect(next.stock).toEqual(library.stock)
    expect(library.lists[0].name).toBe('Binder')
    expect(() => createList(library, ' ', 'owned')).toThrow()
    expect(() => renameList(library, 'missing', 'Example')).toThrow()
  })
  it('splits owned stacks and moves between exclusive locations while conserving totals and identity', () => {
    let library = fixture()
    library = moveCopiesToList(library, library.stock[0].id, 2, library.lists[0].id)
    expect(countCards(library.stock)).toBe(5)
    expect(countCards(overview(library.stock, 'General collection'))).toBe(5)
    expect(countCards(overview(library.stock, 'All collection'))).toBe(5)
    const bound = library.stock.find(c => c.listId !== null)!
    library = moveCopiesToList(library, bound.id, 1, library.lists[1].id)
    expect(library.stock.filter(c => c.listId !== null).map(c => c.quantity)).toEqual([1, 1])
    expect(library.stock.every(c => c.scryfallId === printing.scryfallId && !c.proxy && !c.foil)).toBe(true)
    library = moveCopiesToList(library, bound.id, 1, null)
    expect(countCards(library.stock)).toBe(5)
    expect(library.stock.find(c => c.id === bound.id)?.listId).toBeNull()
  })
  it.each([0, -1, 1.5, 6, NaN])('rejects invalid move quantities (%s) without mutation', count => {
    const library = fixture(), original = structuredClone(library)
    expect(() => moveCopiesToList(library, library.stock[0].id, count, library.lists[0].id)).toThrow()
    expect(library).toEqual(original)
  })
  it('does not move into unowned, unknown, or deck-bound locations', () => {
    const library = fixture()
    expect(() => moveCopiesToList(library, library.stock[0].id, 1, library.lists[2].id)).toThrow()
    expect(() => moveCopiesToList(library, library.stock[0].id, 1, 'missing')).toThrow()
    library.stock[0].deckId = 'deck'
    expect(() => moveCopiesToList(library, library.stock[0].id, 1, null)).toThrow()
  })
  it('keeps new additions and TXT imports separate from copies already in a binder', () => {
    let library = fixture()
    library = moveCopiesToList(library, library.stock[0].id, 5, library.lists[0].id)
    library = addCopies(library, printing, 1, false)
    library = applyImport(library, parseText('2 Example Card (ABC) 1').cards, 'collection', '')
    expect(library.stock.find(c => c.listId === library.lists[0].id)?.quantity).toBe(5)
    expect(library.stock.find(c => c.listId === null)?.quantity).toBe(3)
    library = addCopies(library, printing, 1, false, library.lists[0].id)
    expect(library.stock.find(c => c.listId === library.lists[0].id)?.quantity).toBe(6)
  })
  it('preserves proxy flags through moves and releases all copies when an owned list is deleted', () => {
    let library = fixture()
    library = moveCopiesToList(library, library.stock[0].id, 5, library.lists[0].id)
    library = setProxy(library, library.stock[0].id, 2, true)
    expect(library.stock.every(c => c.listId === library.lists[0].id)).toBe(true)
    const next = deleteList(library, library.lists[0].id)
    expect(countCards(next.stock)).toBe(5)
    expect(next.stock.every(c => c.listId === null)).toBe(true)
    expect(countCards(overview(next.stock, 'All collection'))).toBe(3)
    expect(collectionValue(next.stock, () => 10)).toBe(30)
  })
  it('adds and edits wanted copies without increasing collection totals or mixing proxy/foil/edition', () => {
    let library = fixture(), id = library.lists[2].id
    library = addWanted(library, id, printing, 2, false)
    library = addWanted(library, id, printing, 1, false)
    library = addWanted(library, id, printing, 1, true)
    library = addWanted(library, id, { ...printing, foil: true }, 1, false)
    library = addWanted(library, id, { ...printing, scryfallId: 'other', collectorNumber: '2' }, 1, false)
    expect(library.lists[2].cards).toHaveLength(4)
    expect(library.lists[2].cards[0].quantity).toBe(3)
    expect(countCards(library.stock)).toBe(5)
    library = editWanted(library, id, library.lists[2].cards[0].id, 4, true)
    expect(library.lists[2].cards[0]).toMatchObject({ quantity: 4, proxy: true })
    expect(collectionValue(library.stock, () => 10)).toBe(50)
    expect(() => addWanted(library, library.lists[0].id, printing, 1, false)).toThrow()
  })
  it('records only the acquired quantity as owned while preserving real/proxy/foil identity', () => {
    let library = fixture(), id = library.lists[2].id
    library = addWanted(library, id, printing, 3, true)
    const cardId = library.lists[2].cards[0].id
    const next = acquireWanted(library, id, cardId, 2)
    expect(next.lists[2].cards[0].quantity).toBe(1)
    expect(countCards(next.stock)).toBe(7)
    expect(countCards(overview(next.stock, 'All collection'))).toBe(5)
    expect(next.stock.find(c => c.proxy)).toMatchObject({ quantity: 2, listId: null, foil: false, scryfallId: printing.scryfallId })
    expect(() => acquireWanted(next, id, cardId, 2)).toThrow()
    const final = acquireWanted(next, id, cardId, 1)
    expect(final.lists[2].cards).toEqual([])
    expect(final.stock.find(c => c.proxy)?.quantity).toBe(3)
  })
  it('removes wanted entries and deletes wishlists without touching owned copies', () => {
    let library = fixture(), id = library.lists[2].id
    library = addWanted(library, id, printing, 2, false)
    const next = removeWanted(library, id, library.lists[2].cards[0].id, 1)
    expect(next.lists[2].cards[0].quantity).toBe(1)
    expect(next.stock).toEqual(library.stock)
    expect(deleteList(next, id).stock).toEqual(library.stock)
    expect(() => removeWanted(library, id, library.lists[2].cards[0].id, 3)).toThrow()
  })
})
describe('list schema and migration', () => {
  it('migrates Stage 1/2 backups without losing quantities, IDs, proxies, decklists or import history', () => {
    const library = applyImport(fixture(), parseText('// COMMANDER\n1 Example Card (ABC) 1').cards, 'deck', 'Example deck')
    const { lists: _lists, ...base } = library
    const old = { ...base, version: 1, stock: library.stock.map(({ listId: _listId, ...card }) => ({ ...card, proxy: true })) }
    const migrated = readBackup(JSON.stringify(old))
    expect(migrated.version).toBe(2)
    expect(migrated.lists).toEqual([])
    expect(migrated.stock[0]).toEqual({ ...old.stock[0], listId: null })
    expect(migrated.imports).toHaveLength(1)
    expect(migrated.decks).toHaveLength(1)
    expect(migrated.imports).toEqual(old.imports)
    expect(migrated.decks).toEqual(old.decks)
  })
  it('round-trips lists, wanted entries and owned membership alongside proxies', () => {
    let library = fixture()
    library = moveCopiesToList(library, library.stock[0].id, 2, library.lists[0].id)
    library = addWanted(library, library.lists[2].id, printing, 3, true)
    expect(readBackup(writeBackup(library))).toEqual(library)
  })
  it('rejects dangling/wrong-kind membership, duplicate IDs, unknown kinds and owned lists with duplicate ownership records', () => {
    const library = fixture()
    for (const change of [
      { stock: [{ ...library.stock[0], listId: 'missing' }] },
      { stock: [{ ...library.stock[0], listId: library.lists[2].id }] },
      { lists: [library.lists[0], library.lists[0]] },
      { lists: [{ ...library.lists[0], kind: 'unknown' }] },
      { lists: [{ ...library.lists[0], cards: [{ ...printing, id: 'wanted', quantity: 1, proxy: false }] }] },
      { lists: [{ ...library.lists[2], cards: [{ ...printing, id: 'wanted', quantity: -1, proxy: false }] }] },
    ]) expect(() => validateLibrary({ ...library, ...change })).toThrow()
  })
})
