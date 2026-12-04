import type { DeckLine, Printing } from './data'
import type { CardInfo } from './scryfall'
export const deckSections = ['Commander', 'Creatures', 'Sorceries', 'Instants', 'Artifacts', 'Enchantments', 'Planeswalkers', 'Battles', 'Lands', 'Other', 'Unresolved'] as const
export type DeckSection = typeof deckSections[number]
export type DeckSort = 'mana' | 'name' | 'import' | 'price' | 'price-asc'
export function cardSection(line: DeckLine, card?: CardInfo): DeckSection {
  if (line.commander) return 'Commander'
  const type = card?.rules?.frontType || card?.type?.split(' // ')[0]
  if (!type) return 'Unresolved'
  // One row per planned entry; land/creature types take priority for multi-type cards.
  for (const [word, section] of [['Land','Lands'],['Creature','Creatures'],['Sorcery','Sorceries'],['Instant','Instants'],['Artifact','Artifacts'],['Enchantment','Enchantments'],['Planeswalker','Planeswalkers'],['Battle','Battles']] as const) if (new RegExp(`\\b${word}\\b`).test(type)) return section
  return 'Other'
}
export function groupedDeck(cards: DeckLine[], details: (p: Printing) => CardInfo | undefined, query: string, sort: DeckSort, price:(line:DeckLine,index:number)=>number|null=()=>null) {
  const needle = query.trim().toLocaleLowerCase()
  const entries = cards.map((line, index) => ({ line, index, card: details(line), price:sort.startsWith('price')?price(line,index):null }))
  return deckSections.map(name => {
    const all = entries.filter(e => cardSection(e.line, e.card) === name)
    const visible = all.filter(({ line, card }) => `${line.name} ${line.set} ${line.collectorNumber} ${card?.type || ''}`.toLocaleLowerCase().includes(needle))
    visible.sort((a,b) => {
      if(sort==='price'||sort==='price-asc'){
        if(a.price===null||b.price===null)return a.price===b.price?a.index-b.index:a.price===null?1:-1
        return (a.price-b.price)*(sort==='price'?-1:1)||a.line.name.localeCompare(b.line.name)||a.index-b.index
      }
      return sort === 'import' ? a.index-b.index : sort === 'name' ? a.line.name.localeCompare(b.line.name) || a.index-b.index : (a.card?.rules?.manaValue ?? Infinity) - (b.card?.rules?.manaValue ?? Infinity) || a.line.name.localeCompare(b.line.name) || a.index-b.index
    })
    return { name, entries: visible, quantity: visible.reduce((n,e)=>n+e.line.quantity,0), total: all.reduce((n,e)=>n+e.line.quantity,0) }
  }).filter(group => group.entries.length)
}
