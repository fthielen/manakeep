import { printingKey, validateLibrary, type Library, type Printing, type DeckLine } from './data'

// A known language-specific ID must agree when both entries have one.
export function samePrinting(a: Printing, b: Printing) {
  return printingKey(a) === printingKey(b) && (!a.scryfallId || !b.scryfallId || a.scryfallId === b.scryfallId)
}
function count(n: number, max = 100000) {
  if (!Number.isSafeInteger(n) || n < 1 || n > max) throw Error('Choose a valid number of copies.')
}
function title(value: string) {
  if (!value.trim() || value.trim().length > 300) throw Error('Enter a deck name (1–300 characters).')
  return value.trim()
}
export function createDeck(lib: Library, name: string) {
  const next = structuredClone(lib)
  next.decks.push({ id: crypto.randomUUID(), name: title(name), cards: [] })
  return validateLibrary(next)
}
export function renameDeck(lib: Library, id: string, name: string) {
  const next = structuredClone(lib), deck = next.decks.find(d => d.id === id)
  if (!deck) throw Error('This deck no longer exists.')
  deck.name = title(name)
  return validateLibrary(next)
}
export function deleteDeck(lib: Library, id: string) {
  const next = structuredClone(lib)
  if (!next.decks.some(d => d.id === id)) throw Error('This deck no longer exists.')
  next.decks = next.decks.filter(d => d.id !== id)
  next.stock.forEach(c => { if (c.deckId === id) c.deckId = null })
  return validateLibrary(next)
}
export function addDeckLine(lib: Library, id: string, printing: Printing, quantity: number, commander = false) {
  count(quantity)
  const next = structuredClone(lib), deck = next.decks.find(d => d.id === id)
  if (!deck) throw Error('This deck no longer exists.')
  const line = deck.cards.find(c => samePrinting(c, printing) && c.commander === commander)
  if (line) line.quantity += quantity
  else deck.cards.push({ ...printing, quantity, commander })
  return validateLibrary(next)
}
export function editDeckLine(lib: Library, id: string, index: number, quantity: number, commander: boolean) {
  if (quantity !== 0) count(quantity)
  const next = structuredClone(lib), deck = next.decks.find(d => d.id === id)
  const line = deck?.cards[index]
  if (!deck || !line) throw Error('This deck entry no longer exists.')
  if (!quantity) deck.cards.splice(index, 1)
  else { line.quantity = quantity; line.commander = commander }
  // Plans and ownership are independent: reducing a plan never discards physical copies.
  return validateLibrary(next)
}
export function bindCopies(lib: Library, stockId: string, quantity: number, deckId: string) {
  const next = structuredClone(lib), stock = next.stock.find(c => c.id === stockId)
  if (!stock || stock.deckId !== null) throw Error('Choose available copies from General collection. Release other deck copies first.')
  count(quantity, stock.quantity)
  const deck = next.decks.find(d => d.id === deckId)
  if (!deck) throw Error('Choose an existing deck.')
  if (stock.quantity === quantity) { stock.deckId = deckId; stock.listId = null }
  else { stock.quantity -= quantity; next.stock.push({ ...stock, id: crypto.randomUUID(), quantity, deckId, listId: null }) }
  // Binding beyond the current plan grows its main-board requirement, without counting ownership twice.
  const required = deck.cards.filter(c => samePrinting(c, stock)).reduce((n, c) => n + c.quantity, 0)
  const bound = next.stock.filter(c => c.deckId === deckId && samePrinting(c, stock)).reduce((n, c) => n + c.quantity, 0)
  if (bound > required) {
    const line = deck.cards.find(c => samePrinting(c, stock) && !c.commander)
    if (line) line.quantity += bound - required
    else { const { name, set, collectorNumber, foil, scryfallId } = stock; deck.cards.push({ name, set, collectorNumber, foil, scryfallId, quantity: bound - required, commander: false }) }
  }
  return validateLibrary(next)
}
export function releaseCopies(lib: Library, stockId: string, quantity: number) {
  const next = structuredClone(lib), stock = next.stock.find(c => c.id === stockId)
  if (!stock || stock.deckId === null) throw Error('Choose deck-bound copies.')
  count(quantity, stock.quantity)
  if (quantity === stock.quantity) stock.deckId = null
  else { stock.quantity -= quantity; next.stock.push({ ...stock, id: crypto.randomUUID(), quantity, deckId: null, listId: null }) }
  return validateLibrary(next)
}
export function deckCoverage(lib: Library, id: string) {
  const deck = lib.decks.find(d => d.id === id)
  if (!deck) throw Error('This deck no longer exists.')
  // Consume each physical stack once, even when commander/main lines share a printing.
  const remaining = lib.stock.filter(c => c.deckId === id).map(c => ({ ...c }))
  return deck.cards.map((line: DeckLine) => {
    let need = line.quantity, real = 0, proxy = 0
    for (const isProxy of [false, true]) for (const stock of remaining) {
      if (stock.proxy !== isProxy || !samePrinting(stock, line)) continue
      const used = Math.min(need, stock.quantity)
      stock.quantity -= used; need -= used
      if (isProxy) proxy += used; else real += used
    }
    return { real, proxy, missing: need }
  })
}
