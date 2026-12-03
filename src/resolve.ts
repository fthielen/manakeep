import { type Library, type Printing } from './data'
import { lookupPrintings, matchesPrinting, type CardInfo } from './scryfall'
export async function resolvePrintings(library: Library, catalog: Record<string, CardInfo>, signal: AbortSignal, progress: (done: number, total: number) => void) {
  const all = [...library.stock, ...library.decks.flatMap(d => d.cards), ...library.lists.flatMap(l => l.cards)]
  const candidates = Object.values(catalog)
  const unresolved = all.filter(p => !candidates.some(c => matchesPrinting(p, c)))
  const unique = [...new Map(unresolved.map(p => [JSON.stringify([p.set.toUpperCase(), p.collectorNumber]), p])).values()]
  const found: CardInfo[] = []
  for (let i = 0; i < unique.length; i += 75) {
    signal.throwIfAborted()
    found.push(...await lookupPrintings(unique.slice(i, i + 75), signal))
    progress(Math.min(i + 75, unique.length), unique.length)
  }
  signal.throwIfAborted()
  const choices = [...candidates, ...found]
  const missing: Printing[] = []
  const resolve = <T extends Printing>(p: T): T => {
    const match = choices.find(c => matchesPrinting(p, c))
    if (!match) { missing.push(p); return p }
    return { ...p, scryfallId: match.id }
  }
  return { library: { ...library, stock: library.stock.map(resolve), lists: library.lists.map(l => ({ ...l, cards: l.cards.map(resolve) })), decks: library.decks.map(d => ({ ...d, cards: d.cards.map(resolve) })) }, found, missing }
}
