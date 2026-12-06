import { describe, expect, it } from 'vitest'
import { applyImport, collectionValue, countCards, emptyLibrary, overview, parseText, readBackup, setProxy, validateLibrary, writeBackup } from './data'
// Synthetic examples only; personal collection exports must never become fixtures.
const text = '2 Example Card (ABC) 12\n1 Example Card (ABC) 12\n1 Example Card (ABC) 12 *F*\n1 Front // Back (PABC) OLD-42★ *F*'
const parsed = () => parseText(text).cards
const owned = () => applyImport(emptyLibrary(), parsed(), 'collection', '')
describe('TXT parsing and import', () => {
  it('combines duplicate printings while keeping foil and collector identities', () => {
    const result = parseText('\uFEFF' + text.replaceAll('\n', '\r\n'))
    expect(result.errors).toEqual([])
    expect(result.cards).toHaveLength(3)
    expect(result.cards[0].quantity).toBe(3)
    expect(result.cards[1].foil).toBe(true)
    expect(result.cards[2]).toMatchObject({ name: 'Front // Back', collectorNumber: 'OLD-42★', foil: true, scryfallId: null })
  })
  it('preserves commander sections, names with parentheses, accents and promo suffixes', () => {
    const result = parseText('// COMMANDER\n1 Éxample (Alternate) (PABC) 24p\n\n1 Second Card (10E) 2026-6 *F*')
    expect(result.errors).toEqual([])
    expect(result.cards[0]).toMatchObject({ name: 'Éxample (Alternate)', commander: true, collectorNumber: '24p' })
    expect(result.cards[1].commander).toBe(false)
  })
  it.each(['0 Bad (ABC) 1', '-1 Bad (ABC) 1', '1.5 Bad (ABC) 1', '1 Card', '1 Card (ABC) 1 *X*', '100001 Bad (ABC) 1'])('reports invalid lines without silently dropping them: %s', line => {
    expect(parseText('1 Good (ABC) 1\n' + line).errors[0]).toContain('Line 2:')
  })
  it('rejects unknown sections and empty imports', () => {
    expect(parseText('// SIDEBOARD\n1 Card (ABC) 1').errors).not.toEqual([])
    expect(parseText(' \n').errors).not.toEqual([])
  })
  it('adds real owned copies, blocks repeated imports regardless of line order', () => {
    const library = owned()
    expect(countCards(library.stock)).toBe(5)
    expect(library.stock.every(c => !c.proxy && c.deckId === null)).toBe(true)
    expect(() => applyImport(library, parseText(text.split('\n').reverse().join('\n')).cards, 'collection', '')).toThrow('already been imported')
  })
  it('decklists preserve commander without changing ownership or existing copies', () => {
    const library = owned()
    const cards = parseText('// COMMANDER\n1 Example Card (ABC) 12').cards
    expect(() => applyImport(library, cards, 'collection', '')).toThrow('deck export')
    const next = applyImport(library, cards, 'deck', 'Example deck')
    expect(next.stock).toEqual(library.stock)
    expect(next.decks[0]).toMatchObject({ name: 'Example deck', cards: [{ commander: true }] })
    expect(() => applyImport(library, cards, 'deck', ' ')).toThrow()
  })
})
describe('proxy copies and collection views', () => {
  it('splits a stack, preserves total ownership, and filters proxy copies from real views', () => {
    const library = owned()
    const next = setProxy(library, library.stock[0].id, 1, true)
    expect(countCards(next.stock)).toBe(5)
    expect(countCards(overview(next.stock, 'General collection'))).toBe(4)
    expect(countCards(overview(next.stock, 'All collection'))).toBe(4)
    expect(countCards(overview(next.stock, 'Including proxies'))).toBe(5)
    expect(countCards(library.stock)).toBe(5)
    const proxy = next.stock.find(c => c.proxy)!
    expect(countCards(overview(setProxy(next, proxy.id, 1, false).stock, 'All collection'))).toBe(5)
  })
  it('rejects invalid quantities and unknown entries', () => {
    const library = owned()
    for (const q of [0, -1, 0.5, 100, NaN]) expect(() => setProxy(library, library.stock[0].id, q, true)).toThrow()
    expect(() => setProxy(library, 'unknown', 1, true)).toThrow()
  })
  it('includes assigned real copies exactly once in All collection and zero proxies in value', () => {
    const library = owned()
    library.stock[0].deckId = 'deck'
    library.stock[1].proxy = true
    expect(countCards(overview(library.stock, 'General collection'))).toBe(1)
    expect(countCards(overview(library.stock, 'All collection'))).toBe(4)
    expect(countCards(overview(library.stock, 'Including proxies'))).toBe(5)
    let lookedUpProxy = false
    const value = collectionValue(library.stock, c => { if (c === library.stock[1]) lookedUpProxy = true; return 10 })
    expect(value).toBe(40)
    expect(lookedUpProxy).toBe(false)
    expect(collectionValue(library.stock, () => NaN)).toBe(0)
  })
})
describe('backups', () => {
  it('round-trips proxies, exact printings and decks without price or credential fields', () => {
    let library = owned()
    library = setProxy(library, library.stock[0].id, 1, true)
    library = applyImport(library, parsed(), 'deck', 'Example')
    const backup = writeBackup({ ...library, token: 'secret', prices: { example: 100 } } as typeof library)
    expect(backup).not.toContain('secret')
    expect(backup).not.toContain('prices')
    expect(readBackup(backup)).toEqual(library)
  })
  it('rejects wrong schema, missing fields, malformed JSON, duplicate IDs and invalid locations', () => {
    expect(() => readBackup('{')).toThrow()
    const repeated = owned().stock[0]
    for (const change of [{ version: 3 }, { stock: [{ ...owned().stock[0], quantity: -1 }] }, { stock: [repeated, repeated] }, { stock: [{ ...owned().stock[0], proxy: 'yes' }] }, { stock: [{ ...owned().stock[0], deckId: 'missing' }] }, { revision: NaN }]) {
      expect(() => validateLibrary({ ...owned(), ...change })).toThrow()
    }
    expect(() => readBackup('{}')).toThrow()
  })
})

it('adds searched printings without mixing foil, proxies, or editions and removes only selected copies', async () => {
  const { addCopies, removeCopies } = await import('./data')
  const p = { name: 'Example', set: 'ABC', collectorNumber: '1', foil: false, scryfallId: '00000000-0000-0000-0000-000000000001' }
  let library = addCopies(emptyLibrary(), p, 2, false)
  library = addCopies(library, p, 1, false)
  library = addCopies(library, p, 1, true)
  library = addCopies(library, { ...p, foil: true }, 1, false)
  library = addCopies(library, { ...p, scryfallId: '00000000-0000-0000-0000-000000000002', collectorNumber: '2' }, 1, false)
  expect(library.stock).toHaveLength(4)
  expect(library.stock[0].quantity).toBe(3)
  const next = removeCopies(library, library.stock[0].id, 2)
  expect(next.stock[0].quantity).toBe(1)
  expect(removeCopies(next, next.stock[0].id, 1).stock).toHaveLength(3)
  expect(() => removeCopies(library, library.stock[0].id, 4)).toThrow()
  expect(() => addCopies(library, p, 0, false)).toThrow()
  expect(() => addCopies(library, { ...p, scryfallId: null }, 1, false)).toThrow()
})
it('reads Archidekt quantities, commander markers, tags, foil and exact collector identifiers',()=>{
 const parsed=parseText('1x Example Captain // Armored Captain (abc) 80 [Commander{top}]\n9x Example Island (abc) 289 [Land]\n1x Example Engine (plst) OLD-206 *F* [Finisher]\n1x Example Surge (pabc) 2026-6 *F* [Removal]\n1x Example Artisan (abc) 82 [Tokens]')
 expect(parsed.errors).toEqual([])
 expect(countCards(parsed.cards)).toBe(13)
 expect(parsed.cards[0]).toMatchObject({name:'Example Captain // Armored Captain',set:'ABC',collectorNumber:'80',commander:true})
 expect(parsed.cards[1]).toMatchObject({quantity:9,commander:false})
 expect(parsed.cards[2]).toMatchObject({foil:true,collectorNumber:'OLD-206'})
 expect(parsed.cards[3]).toMatchObject({foil:true,collectorNumber:'2026-6'})
 expect(parsed.cards[4].name).toBe('Example Artisan')
 expect(parsed.warnings.join(' ')).toContain('custom categories')
})
it('excludes Maybeboard/noDeck entries but keeps them in an explicit review, separate from the plan',()=>{
 const parsed=parseText('1x Example (ABC) 1 [Draw]\n2x Maybe // Back (ABC) 2 [Maybeboard{noDeck}{noPrice},Land]\n1x Outside (ABC) 3 [Ideas{noDeck},Ramp]\n1x Side (ABC) 4 [Sideboard]')
 expect(parsed.errors).toEqual([])
 expect(parsed.cards).toHaveLength(1)
 expect(parsed.excluded.map(e=>e.line)).toEqual([2,3,4])
 expect(countCards(parsed.excluded.map(e=>e.card))).toBe(4)
 expect(parsed.warnings.join(' ')).toContain('4 copies')
 expect(parseText('1x Maybe (ABC) 1 [Maybeboard{noDeck}{noPrice}]').errors.join()).toContain('No main-deck cards')
})
it.each(['1x Example (ABC) 1 [Draw{mystery}]','1x Example (ABC) 1 [Draw{noPrice}]','1x Example (ABC) 1 [Draw{noDeck]','0x Example (ABC) 1 [Maybeboard{noDeck}]','1x Example (ABC) 1 [Draw,,Ramp]','1x Example (ABC) 1 [Draw] trailing'])('blocks malformed or unsupported Archidekt controls without partial import: %s',text=>{
 expect(parseText(text).errors).not.toEqual([])
})
