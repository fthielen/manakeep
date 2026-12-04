import { type Library, type Printing } from './data'
import { lookupPrintings, type CardInfo } from './scryfall'
import { findCardDetails, indexCardDetails, printingLookupKey } from './card-details'

export async function resolvePrintings(
  library: Library,
  catalog: Record<string, CardInfo>,
  signal: AbortSignal,
  progress: (done: number, total: number) => void,
  onBatch?: (cards: CardInfo[]) => Promise<void>,
) {
  const all = [...library.stock, ...library.decks.flatMap(d => d.cards), ...library.lists.flatMap(l => l.cards)]
  const cached = indexCardDetails(Object.values(catalog))
  const unresolved = all.filter(p => !findCardDetails(p, cached))
  const unique = [...new Map(unresolved.map(p => [p.scryfallId ? `id:${p.scryfallId}` : printingLookupKey(p), p])).values()]
  const found: CardInfo[] = []
  for (let i = 0; i < unique.length; i += 75) {
    signal.throwIfAborted()
    const batch = await lookupPrintings(unique.slice(i, i + 75), signal)
    found.push(...batch)
    // Checkpoint metadata separately from ownership. A later error/cancel can be retried
    // from this cache without modifying quantities, proxies, or list/deck membership.
    if (batch.length) await onBatch?.(batch)
    progress(Math.min(i + 75, unique.length), unique.length)
  }
  signal.throwIfAborted()
  const choices = indexCardDetails([...Object.values(catalog), ...found])
  const missing: Printing[] = []
  const resolve = <T extends Printing>(p: T): T => {
    const match = findCardDetails(p, choices)
    if (!match) { missing.push(p); return p }
    return { ...p, scryfallId: match.id }
  }
  return { library: { ...library, stock: library.stock.map(resolve), lists: library.lists.map(l => ({ ...l, cards: l.cards.map(resolve) })), decks: library.decks.map(d => ({ ...d, cards: d.cards.map(resolve) })) }, found, missing }
}
