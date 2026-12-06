export interface Printing {
  name: string
  set: string
  collectorNumber: string
  foil: boolean
  // Resolved against Scryfall in Stage 2; retain the exact export identity until then.
  scryfallId: string | null
}
export interface Stock extends Printing { id: string; quantity: number; proxy: boolean; deckId: string | null; listId: string | null }
export interface DeckLine extends Printing { quantity: number; commander: boolean }
export interface Deck { id: string; name: string; cards: DeckLine[] }
export interface WantedCard extends Printing { id: string; quantity: number; proxy: boolean }
export interface CardList { id: string; name: string; kind: 'owned' | 'unowned'; cards: WantedCard[] }
export interface Library { version: 2; revision: number; stock: Stock[]; decks: Deck[]; lists: CardList[]; imports: string[] }
export const emptyLibrary = (): Library => ({ version: 2, revision: 0, stock: [], decks: [], lists: [], imports: [] })
export const printingKey = (p: Printing) => JSON.stringify([p.set.toLowerCase(), p.collectorNumber, p.foil])
export type Overview = 'General collection' | 'All collection' | 'Including proxies'
export function overview(stock: Stock[], view: Overview) {
  return stock.filter(card => (view === 'Including proxies' || !card.proxy) && (view !== 'General collection' || card.deckId === null))
}
export const countCards = (cards: { quantity: number }[]) => cards.reduce((sum, card) => sum + card.quantity, 0)
// Prices are supplied by a future device-only cache, never persisted in library backups.
export function collectionValue(cards: Stock[], price: (card: Printing) => number | undefined) {
  return cards.reduce((sum, card) => {
    if (card.proxy) return sum
    const value = price(card)
    return sum + (value !== undefined && Number.isFinite(value) && value >= 0 ? value * card.quantity : 0)
  }, 0)
}
export interface ExcludedTextCard { line:number; card:DeckLine; reason:string }
export function parseText(text: string) {
  const cards: DeckLine[] = [], excluded:ExcludedTextCard[]=[]
  const errors: string[] = [], warnings:string[]=[]
  const entries = new Map<string, DeckLine>()
  let commander = false, tagged = false
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim()
    if (!line) { commander = false; return }
    if (line.startsWith('//')) {
      const heading = line.slice(2).trim().toUpperCase()
      if (!['COMMANDER', 'MAIN', 'MAINBOARD', 'DECK'].includes(heading)) errors.push(`Line ${index + 1}: unsupported section “${heading}”. Import main deck cards separately.`)
      commander = heading === 'COMMANDER'
      return
    }
    const match = /^(\d+)[xX]?\s+(.+)\s+\(([A-Za-z0-9]+)\)\s+([^\s\[\]]+?)(?:\s+(\*F\*))?(?:\s+\[([^\[\]]+)\])?$/.exec(line)
    if (!match || !Number.isSafeInteger(Number(match[1])) || Number(match[1]) < 1 || Number(match[1]) > 100000) {
      errors.push(`Line ${index + 1}: expected “quantity Name (SET) collector-number”, optionally 1x, *F* and Archidekt [categories].`)
      return
    }
    let role=commander, outside=false, noPrice=false
    const boards:string[]=[]
    if(match[6]!==undefined){
      tagged=true
      for(const category of match[6].split(',')){
        const parsed=/^([^{}]+?)((?:\s*\{[A-Za-z]+\})*)$/.exec(category.trim())
        if(!parsed){errors.push(`Line ${index+1}: malformed Archidekt category or control flag.`);return}
        const name=parsed[1].trim().toLowerCase()
        const flags=[...parsed[2].matchAll(/\{([A-Za-z]+)\}/g)].map(m=>m[1].toLowerCase())
        const unknown=flags.find(f=>!['top','nodeck','noprice'].includes(f))
        if(unknown){errors.push(`Line ${index+1}: unsupported Archidekt flag “${unknown}”.`);return}
        if(name==='commander')role=true
        if(flags.includes('nodeck')||['maybeboard','sideboard'].includes(name)){outside=true;boards.push(parsed[1].trim())}
        if(flags.includes('noprice'))noPrice=true
      }
    }
    const card: DeckLine = { quantity: Number(match[1]), name: match[2].trim(), set: match[3].toUpperCase(), collectorNumber: match[4], foil: Boolean(match[5]), scryfallId: null, commander:role }
    if(outside){excluded.push({line:index+1,card,reason:`Outside main deck: ${boards.join(', ')}`});return}
    if(noPrice){errors.push(`Line ${index+1}: a main-deck {noPrice} flag cannot be preserved. Remove it or exclude the card with {noDeck}.`);return}
    const key = JSON.stringify([printingKey(card), card.commander])
    const existing = entries.get(key)
    if (existing) existing.quantity += card.quantity
    else { cards.push(card); entries.set(key, card) }
  })
  if(tagged)warnings.push('Archidekt categories detected. Commander designation is retained; custom categories and {top} display hints are not stored.')
  if(excluded.length)warnings.push(`${countCards(excluded.map(e=>e.card))} copies across ${excluded.length} lines excluded from the main deck (Maybeboard, other outside-deck categories or {noDeck}). These copies are not imported, counted, priced or registered as owned.`)
  if (!cards.length && !errors.length) errors.push(excluded.length?'No main-deck cards found. All entries were excluded.':'No cards found.')
  if ([...cards,...excluded.map(e=>e.card)].some(c => c.quantity > 100000) || countCards(cards)+countCards(excluded.map(e=>e.card)) > 1000000) errors.push('Import exceeds the supported card quantity.')
  return { cards, errors, warnings, excluded }
}
export function importSignature(cards: DeckLine[], destination: 'collection' | 'deck', name: string) {
  return JSON.stringify([destination, destination === 'deck' ? name.trim() : '', cards.map(c => [printingKey(c), c.quantity, c.commander]).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))])
}
export function applyImport(library: Library, cards: DeckLine[], destination: 'collection' | 'deck', name: string): Library {
  const signature = importSignature(cards, destination, name)
  if (library.imports.includes(signature)) throw Error('This export has already been imported. No copies were added.')
  if (!cards.length || (destination === 'deck' && !name.trim())) throw Error('Choose a deck name and include at least one card.')
  if (destination === 'collection' && cards.some(c => c.commander)) throw Error('This looks like a deck export. Import it as a decklist to avoid adding uncertain owned copies.')
  const next = structuredClone(library)
  if (destination === 'deck') next.decks.push({ id: crypto.randomUUID(), name: name.trim(), cards: structuredClone(cards) })
  else {
    const available = new Map(next.stock.filter(c => !c.proxy && c.deckId === null && c.listId === null).map(c => [printingKey(c), c]))
    for (const { commander: _commander, ...card } of cards) {
      const existing = available.get(printingKey(card))
      if (existing) existing.quantity += card.quantity
      else {
        const entry = { ...card, id: crypto.randomUUID(), proxy: false, deckId: null, listId: null }
        next.stock.push(entry); available.set(printingKey(card), entry)
      }
    }
  }
  next.imports.push(signature)
  return validateLibrary(next)
}
export function setProxy(library: Library, id: string, quantity: number, proxy: boolean): Library {
  const next = structuredClone(library)
  const card = next.stock.find(c => c.id === id)
  if (!card || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > card.quantity) throw Error('Choose a valid number of copies.')
  if (card.proxy === proxy) return next
  if (quantity === card.quantity) card.proxy = proxy
  else { card.quantity -= quantity; next.stock.push({ ...card, id: crypto.randomUUID(), quantity, proxy }) }
  return next
}
export function validateLibrary(input: unknown): Library {
  const fail = (): never => { throw Error('Invalid or unsupported ManaKeep backup. Nothing was changed.') }
  const obj = (x: unknown): Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : fail()
  const str = (x: unknown, max = 300): string => typeof x === 'string' && x.trim().length > 0 && x.length <= max ? x : fail()
  const integer = (x: unknown, min: number, max: number): number => typeof x === 'number' && Number.isSafeInteger(x) && x >= min && x <= max ? x : fail()
  const bool = (x: unknown): boolean => typeof x === 'boolean' ? x : fail()
  const list = (x: unknown, max = 50000): unknown[] => Array.isArray(x) && x.length <= max ? x : fail()
  const printing = (x: Record<string, unknown>): Printing => ({ name: str(x.name), set: str(x.set, 30), collectorNumber: str(x.collectorNumber, 50), foil: bool(x.foil), scryfallId: x.scryfallId === null ? null : str(x.scryfallId, 100) })
  const root = obj(input)
  if (root.version !== 1 && root.version !== 2) fail()
  // Earlier stages have no list membership. Migrate in memory; save atomically on the next edit.
  const legacy = root.version === 1
  if (legacy && root.lists !== undefined) fail()
  const lists: CardList[] = (legacy ? [] : list(root.lists, 5000)).map(value => {
    const item = obj(value)
    if (item.kind !== 'owned' && item.kind !== 'unowned') fail()
    const cards: WantedCard[] = list(item.cards).map(value => {
      const c = obj(value)
      return { ...printing(c), id: str(c.id, 100), quantity: integer(c.quantity, 1, 100000), proxy: bool(c.proxy) }
    })
    if ((item.kind === 'owned' && cards.length > 0) || new Set(cards.map(c => c.id)).size !== cards.length || countCards(cards) > 1000000) fail()
    return { id: str(item.id, 100), name: str(item.name), kind: item.kind as 'owned' | 'unowned', cards }
  })
  if (new Set(lists.map(l => l.id)).size !== lists.length) fail()
  const decks: Deck[] = list(root.decks, 5000).map(value => {
    const d = obj(value)
    return { id: str(d.id, 100), name: str(d.name), cards: list(d.cards).map(value => { const c = obj(value); return { ...printing(c), quantity: integer(c.quantity, 1, 100000), commander: bool(c.commander) } }) }
  })
  const stock: Stock[] = list(root.stock).map(value => {
    const c = obj(value)
    const deckId = c.deckId === null ? null : str(c.deckId, 100)
    const listId = legacy ? null : c.listId === null ? null : str(c.listId, 100)
    if (legacy && c.listId !== undefined && c.listId !== null) fail()
    if (deckId !== null && !decks.some(d => d.id === deckId)) fail()
    if (listId !== null && (!lists.some(l => l.id === listId && l.kind === 'owned') || deckId !== null)) fail()
    return { ...printing(c), id: str(c.id, 100), quantity: integer(c.quantity, 1, 100000), proxy: bool(c.proxy), deckId, listId }
  })
  if (new Set(stock.map(c => c.id)).size !== stock.length || new Set(decks.map(d => d.id)).size !== decks.length || countCards(stock) > 1000000) fail()
  return { version: 2, lists, revision: integer(root.revision, 0, Number.MAX_SAFE_INTEGER), stock, decks, imports: list(root.imports, 10000).map(s => str(s, 10000000)) }
}
export function readBackup(text: string) {
  if (text.length > 20000000) throw Error('Backup is too large (maximum 20 MB).')
  try { return validateLibrary(JSON.parse(text)) } catch { throw Error('Invalid or unsupported ManaKeep backup. Nothing was changed.') }
}
export function writeBackup(library: Library) {
  const text = JSON.stringify(validateLibrary(library), null, 2)
  if (new TextEncoder().encode(text).byteLength > 20000000) throw Error('Library exceeds the 20 MB backup limit. No changes were saved.')
  return text
}

export function addCopies(library: Library, printing: Printing, quantity: number, proxy: boolean, listId: string | null = null): Library {
  if (listId !== null && !library.lists.some(l => l.id === listId && l.kind === 'owned')) throw Error('Choose an owned list.')
  if (!printing.scryfallId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) throw Error('Choose a printing and a valid quantity.')
  const next = structuredClone(library)
  const existing = next.stock.find(c => c.deckId === null && c.listId === listId && c.proxy === proxy && c.foil === printing.foil && (c.scryfallId ? c.scryfallId === printing.scryfallId : printingKey(c) === printingKey(printing)))
  if (existing) { existing.quantity += quantity; existing.scryfallId = printing.scryfallId }
  else next.stock.push({ ...printing, id: crypto.randomUUID(), quantity, proxy, deckId: null, listId })
  return validateLibrary(next)
}

export function removeCopies(library: Library, id: string, quantity: number): Library {
  const next = structuredClone(library), card = next.stock.find(c => c.id === id)
  if (!card || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > card.quantity) throw Error('Choose a valid number of copies to remove.')
  card.quantity -= quantity
  next.stock = next.stock.filter(c => c.quantity > 0)
  return next
}
