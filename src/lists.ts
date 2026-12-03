import { printingKey, validateLibrary, type Library, type Printing } from './data'
function quantity(value: number, max = 100000) {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) throw Error('Choose a valid number of copies.')
}
function name(value: string) {
  if (!value.trim() || value.trim().length > 300) throw Error('Enter a list name (1–300 characters).')
  return value.trim()
}
export function createList(library: Library, title: string, kind: 'owned' | 'unowned'): Library {
  if (kind !== 'owned' && kind !== 'unowned') throw Error('Choose an owned or unowned list.')
  const next = structuredClone(library)
  next.lists.push({ id: crypto.randomUUID(), name: name(title), kind, cards: [] })
  return validateLibrary(next)
}
export function renameList(library: Library, id: string, title: string): Library {
  const next = structuredClone(library), item = next.lists.find(l => l.id === id)
  if (!item) throw Error('This list no longer exists.')
  item.name = name(title)
  return validateLibrary(next)
}
export function deleteList(library: Library, id: string): Library {
  const next = structuredClone(library)
  if (!next.lists.some(l => l.id === id)) throw Error('This list no longer exists.')
  next.lists = next.lists.filter(l => l.id !== id)
  next.stock = next.stock.map(c => c.listId === id ? { ...c, listId: null } : c)
  return validateLibrary(next)
}
export function moveCopiesToList(library: Library, stockId: string, count: number, listId: string | null): Library {
  const next = structuredClone(library), card = next.stock.find(c => c.id === stockId)
  if (!card || card.deckId !== null) throw Error('Choose available collection copies. Deck-bound copies cannot be moved here.')
  quantity(count, card.quantity)
  if (listId !== null && !next.lists.some(l => l.id === listId && l.kind === 'owned')) throw Error('Choose an owned list.')
  if (card.listId === listId) return next
  if (count === card.quantity) card.listId = listId
  else { card.quantity -= count; next.stock.push({ ...card, id: crypto.randomUUID(), quantity: count, listId }) }
  return validateLibrary(next)
}
export function addWanted(library: Library, listId: string, printing: Printing, count: number, proxy: boolean): Library {
  quantity(count)
  const next = structuredClone(library), item = next.lists.find(l => l.id === listId && l.kind === 'unowned')
  if (!item) throw Error('Choose an unowned list.')
  const existing = item.cards.find(c => c.proxy === proxy && c.foil === printing.foil && (c.scryfallId && printing.scryfallId ? c.scryfallId === printing.scryfallId : printingKey(c) === printingKey(printing)))
  if (existing) { existing.quantity += count; existing.scryfallId ||= printing.scryfallId }
  else item.cards.push({ ...printing, id: crypto.randomUUID(), quantity: count, proxy })
  return validateLibrary(next)
}
export function editWanted(library: Library, listId: string, cardId: string, count: number, proxy: boolean): Library {
  quantity(count)
  const next = structuredClone(library), card = next.lists.find(l => l.id === listId && l.kind === 'unowned')?.cards.find(c => c.id === cardId)
  if (!card) throw Error('This wanted entry no longer exists.')
  card.quantity = count; card.proxy = proxy
  return validateLibrary(next)
}
export function removeWanted(library: Library, listId: string, cardId: string, count: number): Library {
  const next = structuredClone(library), item = next.lists.find(l => l.id === listId && l.kind === 'unowned'), card = item?.cards.find(c => c.id === cardId)
  if (!card || !item) throw Error('This wanted entry no longer exists.')
  quantity(count, card.quantity)
  card.quantity -= count
  item.cards = item.cards.filter(c => c.quantity > 0)
  return validateLibrary(next)
}
export function acquireWanted(library: Library, listId: string, cardId: string, count: number): Library {
  const card = library.lists.find(l => l.id === listId && l.kind === 'unowned')?.cards.find(c => c.id === cardId)
  if (!card) throw Error('This wanted entry no longer exists.')
  const next = removeWanted(library, listId, cardId, count)
  const existing = next.stock.find(c => c.deckId === null && c.listId === null && c.proxy === card.proxy && c.foil === card.foil && (c.scryfallId && card.scryfallId ? c.scryfallId === card.scryfallId : printingKey(c) === printingKey(card)))
  if (existing) { existing.quantity += count; existing.scryfallId ||= card.scryfallId }
  else { const { id: _id, ...printing } = card; next.stock.push({ ...printing, id: crypto.randomUUID(), quantity: count, listId: null, deckId: null }) }
  return validateLibrary(next)
}
