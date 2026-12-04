import type { Printing } from './data'
import type { CardInfo } from './scryfall'
export function matchesPrinting(p: Printing, c: Pick<CardInfo, 'id' | 'name' | 'set' | 'collectorNumber' | 'finishes'>) {
  const name = (s: string) => s.split(' // ')[0].normalize('NFC').trim().toLowerCase()
  return p.set.toUpperCase() === c.set.toUpperCase() && p.collectorNumber === c.collectorNumber && (p.scryfallId ? p.scryfallId === c.id : name(p.name) === name(c.name)) && c.finishes.includes(p.foil ? 'foil' : 'nonfoil')
}
