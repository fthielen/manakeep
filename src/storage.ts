import { emptyLibrary, validateLibrary, writeBackup, type Library } from './data'
const DB = 'manakeep-library'
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(Error('Local storage is unavailable in this browser.')); return }
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('library')
    request.onerror = () => reject(Error('Could not open local storage.'))
    request.onblocked = () => reject(Error('Close other ManaKeep tabs and reload to update storage.'))
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result) }
  })
}
export async function loadLibrary(): Promise<Library> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('library', 'readonly')
    const request = tx.objectStore('library').get('current')
    let result: Library
    request.onsuccess = () => { try { result = request.result ? validateLibrary(request.result) : emptyLibrary() } catch { tx.abort() } }
    tx.oncomplete = () => { db.close(); resolve(result) }
    tx.onabort = tx.onerror = () => { db.close(); reject(Error('Could not read your library. Existing data was not replaced.')) }
  })
}
export async function saveLibrary(next: Library, expectedRevision: number): Promise<Library> {
  const clean = validateLibrary(next)
  writeBackup(clean)
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('library', 'readwrite')
    const store = tx.objectStore('library')
    let conflict = false
    const request = store.get('current')
    request.onsuccess = () => {
      if ((request.result?.revision ?? 0) !== expectedRevision) { conflict = true; tx.abort(); return }
      clean.revision = expectedRevision + 1
      store.put(clean, 'current')
    }
    tx.oncomplete = () => { db.close(); resolve(clean) }
    tx.onabort = tx.onerror = () => { db.close(); reject(Error(conflict ? 'Your library changed in another tab. Reload before trying again.' : 'Could not save your library. Storage may be full or unavailable. Nothing was changed.')) }
  })
}
