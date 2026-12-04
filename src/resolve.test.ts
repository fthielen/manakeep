import { expect, it, vi } from 'vitest'
import { applyImport, emptyLibrary, parseText } from './data'
import { resolvePrintings } from './resolve'
import { lookupPrintings, type CardInfo } from './scryfall'
vi.mock('./scryfall', async importOriginal => ({ ...await importOriginal<typeof import('./scryfall')>(), lookupPrintings: vi.fn() }))
const info: CardInfo = { id: '00000000-0000-0000-0000-000000000001', name: 'Example', set: 'ABC', collectorNumber: '1', finishes: ['nonfoil', 'foil'], setName: 'Example', type: 'Artifact', text: '', mana: '', faces: [], url: 'https://scryfall.com' }
it('resolves exact identities across stock and decks without changing quantities, proxy flags or locations', async () => {
  let library = applyImport(emptyLibrary(), parseText('2 Example (ABC) 1\n1 Missing (ABC) 2').cards, 'collection', '')
  library = applyImport(library, parseText('// COMMANDER\n1 Example (ABC) 1').cards, 'deck', 'Example deck')
  library.stock[0].proxy = true
  vi.mocked(lookupPrintings).mockResolvedValue([info])
  const result = await resolvePrintings(library, {}, new AbortController().signal, vi.fn())
  expect(lookupPrintings).toHaveBeenLastCalledWith(expect.arrayContaining([expect.objectContaining({ name: 'Example' }), expect.objectContaining({ name: 'Missing' })]), expect.any(AbortSignal))
  expect(result.library.stock[0]).toEqual({ ...library.stock[0], scryfallId: info.id })
  expect(result.library.stock[1]).toEqual(library.stock[1])
  expect(result.library.decks[0].cards[0].scryfallId).toBe(info.id)
  expect(result.missing.map(p => p.name)).toEqual(['Missing'])
  expect(library.stock[0].scryfallId).toBeNull()
})
it('uses cached exact metadata and does not substitute other printings or finishes', async () => {
  vi.mocked(lookupPrintings).mockReset().mockResolvedValue([])
  const library = applyImport(emptyLibrary(), parseText('1 Example (ABC) 1\n1 Example (ABC) 2 *F*').cards, 'collection', '')
  const result = await resolvePrintings(library, { [info.id]: info }, new AbortController().signal, vi.fn())
  expect(result.library.stock[0].scryfallId).toBe(info.id)
  expect(result.library.stock[1].scryfallId).toBeNull()
  expect(vi.mocked(lookupPrintings).mock.calls[0][0]).toHaveLength(1)
})
it('cancellation never produces a replacement library', async () => {
  const controller = new AbortController(); controller.abort()
  await expect(resolvePrintings(emptyLibrary(), {}, controller.signal, vi.fn())).rejects.toThrow()
})
it('batches at 75 identifiers and reports progress', async () => {
  vi.mocked(lookupPrintings).mockReset().mockResolvedValue([])
  const library = applyImport(emptyLibrary(), parseText(Array.from({ length: 76 }, (_, i) => `1 Example ${i} (ABC) ${i}`).join('\n')).cards, 'collection', '')
  const progress = vi.fn()
  const result = await resolvePrintings(library, {}, new AbortController().signal, progress)
  expect(vi.mocked(lookupPrintings).mock.calls.map(call => call[0].length)).toEqual([75, 1])
  expect(progress).toHaveBeenLastCalledWith(76, 76)
  expect(result.missing).toHaveLength(76)
})
it('resolves wanted printings without creating owned copies or changing wanted quantities/proxies', async () => {
  const { createList, addWanted } = await import('./lists')
  let library = createList(emptyLibrary(), 'Wishes', 'unowned')
  library = addWanted(library, library.lists[0].id, { name: info.name, set: info.set, collectorNumber: info.collectorNumber, foil: false, scryfallId: null }, 2, true)
  const result = await resolvePrintings(library, { [info.id]: info }, new AbortController().signal, vi.fn())
  expect(result.library.stock).toEqual([])
  expect(result.library.lists[0].cards[0]).toMatchObject({ scryfallId: info.id, quantity: 2, proxy: true })
  expect(library.lists[0].cards[0].scryfallId).toBeNull()
})
it('checkpoints 1500 successful printings and resumes after a later network failure without redownloading them', async () => {
  vi.mocked(lookupPrintings).mockReset()
  const library = applyImport(emptyLibrary(), parseText(Array.from({ length: 1601 }, (_, i) => `1 Example ${i} (ABC) ${i}`).join('\n')).cards, 'collection', '')
  const original = structuredClone(library), cached: Record<string, CardInfo> = {}
  let batches = 0
  vi.mocked(lookupPrintings).mockImplementation(async printings => {
    if (++batches === 21) throw Error('Temporary network failure')
    return printings.map(p => ({ ...info, id: `00000000-0000-0000-0000-${p.collectorNumber.padStart(12, '0')}`, name: p.name, collectorNumber: p.collectorNumber }))
  })
  const checkpoint = vi.fn(async (cards: CardInfo[]) => { for (const card of cards) cached[card.id] = card })
  await expect(resolvePrintings(library, {}, new AbortController().signal, vi.fn(), checkpoint)).rejects.toThrow('Temporary network failure')
  expect(Object.keys(cached)).toHaveLength(1500)
  expect(checkpoint).toHaveBeenCalledTimes(20)
  expect(library).toEqual(original)
  vi.mocked(lookupPrintings).mockClear()
  const resumed = await resolvePrintings(library, cached, new AbortController().signal, vi.fn(), checkpoint)
  expect(vi.mocked(lookupPrintings).mock.calls.map(call => call[0].length)).toEqual([75, 26])
  expect(vi.mocked(lookupPrintings).mock.calls[0][0][0].collectorNumber).toBe('1500')
  expect(resumed.library.stock.every(card => card.scryfallId)).toBe(true)
  expect(resumed.missing).toEqual([])
  expect(library).toEqual(original)
})
it('keeps checkpointed metadata after cancellation without changing ownership', async () => {
  vi.mocked(lookupPrintings).mockReset().mockResolvedValue([info])
  const library = applyImport(emptyLibrary(), parseText('1 Example (ABC) 1').cards, 'collection', '')
  const original = structuredClone(library), controller = new AbortController(), cached: CardInfo[] = []
  await expect(resolvePrintings(library, {}, controller.signal, vi.fn(), async cards => { cached.push(...cards); controller.abort() })).rejects.toThrow()
  expect(cached).toEqual([info])
  expect(library).toEqual(original)
})
it('does not collapse known IDs for different language printings with the same set and collector number', async () => {
  vi.mocked(lookupPrintings).mockReset().mockResolvedValue([])
  let library=emptyLibrary()
  const cards=[{...info,scryfallId:info.id},{...info,id:'00000000-0000-0000-0000-000000000002',scryfallId:'00000000-0000-0000-0000-000000000002'}]
  const {addCopies}=await import('./data')
  for(const c of cards)library=addCopies(library,{name:c.name,set:c.set,collectorNumber:c.collectorNumber,foil:false,scryfallId:c.id},1,false)
  await resolvePrintings(library,{},new AbortController().signal,vi.fn())
  expect(vi.mocked(lookupPrintings).mock.calls[0][0]).toHaveLength(2)
})
