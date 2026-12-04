import type { Printing } from './data'
import { matchesPrinting, type CardInfo } from './scryfall'
export const printingLookupKey = (p: { set: string; collectorNumber: string }) => JSON.stringify([p.set.toUpperCase(), p.collectorNumber])
export function indexCardDetails(cards: CardInfo[]) {
  const index = new Map<string, CardInfo[]>()
  for (const card of cards) {
    const key = printingLookupKey(card)
    const bucket = index.get(key) || []
    bucket.push(card); index.set(key, bucket)
  }
  return index
}
export function findCardDetails(printing: Printing, index: Map<string, CardInfo[]>) {
  return index.get(printingLookupKey(printing))?.find(card => matchesPrinting(printing, card))
}
