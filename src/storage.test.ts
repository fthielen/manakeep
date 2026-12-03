import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { applyImport, emptyLibrary, parseText } from './data'
import { loadLibrary, saveLibrary } from './storage'
beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
describe('IndexedDB library transactions', () => {
  it('starts empty and persists exact copies and proxy flags', async () => {
    expect(await loadLibrary()).toEqual(emptyLibrary())
    const library = applyImport(emptyLibrary(), parseText('2 Example (ABC) 42 *F*').cards, 'collection', '')
    library.stock[0].proxy = true
    const saved = await saveLibrary(library, 0)
    expect(saved.revision).toBe(1)
    expect(await loadLibrary()).toEqual(saved)
  })
  it('rejects a stale tab atomically rather than overwriting newer data', async () => {
    const first = applyImport(emptyLibrary(), parseText('1 First (ABC) 1').cards, 'collection', '')
    const second = applyImport(emptyLibrary(), parseText('1 Second (ABC) 2').cards, 'collection', '')
    const results = await Promise.allSettled([saveLibrary(first, 0), saveLibrary(second, 0)])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter(r => r.status === 'rejected')).toHaveLength(1)
    const saved = await loadLibrary()
    expect(saved.stock).toHaveLength(1)
    expect(saved.revision).toBe(1)
  })
  it('restore uses the local revision, not the revision recorded in a backup', async () => {
    await saveLibrary(emptyLibrary(), 0)
    const backup = { ...emptyLibrary(), revision: 999 }
    expect((await saveLibrary(backup, 1)).revision).toBe(2)
  })
  it('invalid writes leave the last committed library intact', async () => {
    const saved = await saveLibrary(emptyLibrary(), 0)
    await expect(saveLibrary({ ...saved, version: 2 } as never, 1)).rejects.toThrow()
    expect(await loadLibrary()).toEqual(saved)
  })
  it('reports unavailable storage without pretending the data was saved', async () => {
    vi.stubGlobal('indexedDB', undefined)
    await expect(loadLibrary()).rejects.toThrow('unavailable')
    await expect(saveLibrary(emptyLibrary(), 0)).rejects.toThrow('unavailable')
  })
})
