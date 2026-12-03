import type { CardInfo } from './scryfall'
// A disposable metadata cache, separate from the user's versioned library and backups.
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('manakeep-card-cache', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('cards', { keyPath: 'id' })
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result) }
    request.onerror = () => reject(Error('Card details could not be cached.'))
    request.onblocked = () => reject(Error('Close other ManaKeep tabs to open the card cache.'))
  })
}
export async function loadCatalog(): Promise<Record<string, CardInfo>> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cards', 'readonly'), request = tx.objectStore('cards').getAll()
    tx.oncomplete = () => { db.close(); resolve(Object.fromEntries(request.result.map((c: CardInfo) => [c.id, c]))) }
    tx.onabort = tx.onerror = () => { db.close(); reject(Error('Cached card details could not be read.')) }
  })
}
export async function saveCatalog(cards: CardInfo[]): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cards', 'readwrite')
    for (const card of cards) tx.objectStore('cards').put(card)
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onabort = tx.onerror = () => { db.close(); reject(Error('Card details could not be cached. Your collection is safe.')) }
  })
}
