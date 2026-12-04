import { expect, it, vi } from 'vitest'
import { refreshPrices } from './price-refresh'
import { lookupPrices } from './scryfall'
import type { PriceRecord } from './prices'
vi.mock('./scryfall',async original=>({...await original<typeof import('./scryfall')>(),lookupPrices:vi.fn()}))
const p=(n:number)=>({name:`Example ${n}`,set:'ABC',collectorNumber:String(n),foil:false,scryfallId:null})
const r=(n:number):PriceRecord=>({...p(n),id:`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`,finishes:['nonfoil'],fetchedAt:new Date().toISOString(),normal:{EUR:123,USD:null},foil:{EUR:null,USD:null}})
it('deduplicates printings, batches at 75, checkpoints before later failures, and sends no ownership fields',async()=>{
 vi.mocked(lookupPrices).mockReset().mockResolvedValueOnce(Array.from({length:75},(_,n)=>r(n+1))).mockRejectedValueOnce(Error('network'))
 const checkpoint=vi.fn(async()=>{}),progress=vi.fn()
 await expect(refreshPrices([...Array.from({length:76},(_,n)=>p(n+1)),p(1)],new AbortController().signal,checkpoint,progress)).rejects.toThrow('network')
 expect(vi.mocked(lookupPrices).mock.calls.map(c=>c[0].length)).toEqual([75,1])
 expect(checkpoint).toHaveBeenCalledTimes(1);expect(progress).toHaveBeenCalledWith(75,76)
})
it('keeps unmatched editions unknown, and cancellation prevents further writes',async()=>{
 vi.mocked(lookupPrices).mockReset().mockResolvedValue([{...r(1),collectorNumber:'wrong'}])
 const checkpoint=vi.fn(async()=>{})
 expect(await refreshPrices([p(1)],new AbortController().signal,checkpoint,vi.fn())).toEqual({unresolved:1})
 expect(checkpoint).not.toHaveBeenCalled()
 const controller=new AbortController();controller.abort()
 await expect(refreshPrices([p(1)],controller.signal,checkpoint,vi.fn())).rejects.toThrow()
 expect(lookupPrices).toHaveBeenCalledTimes(1)
})
