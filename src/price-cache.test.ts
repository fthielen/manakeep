import { beforeEach, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { loadPrices, savePrices, clearPrices, saveCurrency } from './price-cache'
import type { PriceRecord } from './prices'
const r:PriceRecord={id:'00000000-0000-0000-0000-000000000001',name:'Example',set:'ABC',collectorNumber:'1',finishes:['nonfoil'],fetchedAt:new Date().toISOString(),normal:{EUR:0,USD:null},foil:{EUR:null,USD:null}}
beforeEach(()=>vi.stubGlobal('indexedDB',new IDBFactory()))
it('persists validated prices/currency separately and clears only downloaded quotes',async()=>{
 expect(await loadPrices()).toEqual({records:[],currency:'EUR'})
 await savePrices([r]);await saveCurrency('USD')
 expect(await loadPrices()).toEqual({records:[r],currency:'USD'})
 await clearPrices();expect(await loadPrices()).toEqual({records:[],currency:'USD'})
})
it('rejects invalid writes atomically while retaining previous data',async()=>{
 await savePrices([r]);await expect(savePrices([{...r,normal:{EUR:NaN,USD:null}}])).rejects.toThrow('Invalid')
 expect((await loadPrices()).records).toEqual([r])
})
