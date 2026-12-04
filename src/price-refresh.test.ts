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
it('resumes a large refresh after a checkpointed failure without downloading completed batches again',async()=>{
 const count=2669,all=Array.from({length:count},(_,n)=>p(n+1)),saved:PriceRecord[]=[]
 vi.mocked(lookupPrices).mockReset().mockImplementation(async batch=>{
   if(Number(batch[0].collectorNumber)>2025)throw Error('offline')
   return batch.map(c=>r(Number(c.collectorNumber)))
 })
 await expect(refreshPrices(all,new AbortController().signal,async rows=>{saved.push(...rows)},vi.fn())).rejects.toThrow('offline')
 expect(saved).toHaveLength(2025)
 const progress=vi.fn()
 vi.mocked(lookupPrices).mockReset().mockImplementation(async batch=>batch.map(c=>r(Number(c.collectorNumber))))
 await refreshPrices(all,new AbortController().signal,async rows=>{saved.push(...rows)},progress,undefined,{cached:[...saved]})
 expect(lookupPrices).toHaveBeenCalledTimes(9)
 expect(vi.mocked(lookupPrices).mock.calls[0][0][0].collectorNumber).toBe('2026')
 expect(progress).toHaveBeenCalledWith(2025,2669);expect(progress).toHaveBeenLastCalledWith(2669,2669)
 expect(new Set(saved.map(c=>c.id)).size).toBe(2669)
})
it('retries temporary connection failures with backoff, but not cache-write failures or long rate limits',async()=>{
 const {ScryfallRequestError}=await import('./scryfall'),wait=vi.fn(async(_ms:number,_signal:AbortSignal)=>{}),onRetry=vi.fn()
 vi.mocked(lookupPrices).mockReset().mockRejectedValueOnce(new ScryfallRequestError('temporary',true)).mockRejectedValueOnce(new ScryfallRequestError('temporary',true)).mockResolvedValueOnce([r(1)])
 const checkpoint=vi.fn(async()=>{})
 await refreshPrices([p(1)],new AbortController().signal,checkpoint,vi.fn(),undefined,{wait,onRetry})
 expect(wait.mock.calls.map(c=>c[0])).toEqual([1000,2500]);expect(onRetry).toHaveBeenLastCalledWith(3,3);expect(checkpoint).toHaveBeenCalledOnce()
 vi.mocked(lookupPrices).mockReset().mockResolvedValue([r(1)])
 await expect(refreshPrices([p(1)],new AbortController().signal,async()=>{throw Error('disk full')},vi.fn(),undefined,{wait})).rejects.toThrow('disk full')
 expect(lookupPrices).toHaveBeenCalledTimes(1)
 vi.mocked(lookupPrices).mockReset().mockRejectedValue(new ScryfallRequestError('rate limit',true,Date.now()+60000));wait.mockClear()
 await expect(refreshPrices([p(1)],new AbortController().signal,checkpoint,vi.fn(),undefined,{wait})).rejects.toThrow('rate limit')
 expect(wait).not.toHaveBeenCalled();expect(lookupPrices).toHaveBeenCalledTimes(1)
})
it('skips fresh checked-unavailable quotes but refreshes stale quotes and supports an explicit full refresh',async()=>{
 const now=Date.now(),fresh={...r(1),normal:{EUR:null,USD:null}},old={...r(2),fetchedAt:new Date(now-2*86400000).toISOString()}
 vi.mocked(lookupPrices).mockReset().mockImplementation(async batch=>batch.map(c=>r(Number(c.collectorNumber))))
 await refreshPrices([p(1),p(2)],new AbortController().signal,async()=>{},vi.fn(),undefined,{cached:[fresh,old],now})
 expect(vi.mocked(lookupPrices).mock.calls[0][0]).toEqual([p(2)])
 vi.mocked(lookupPrices).mockClear()
 await refreshPrices([p(1),p(2)],new AbortController().signal,async()=>{},vi.fn(),undefined,{cached:[fresh,old],force:true,now})
 expect(vi.mocked(lookupPrices).mock.calls[0][0]).toEqual([p(1),p(2)])
})
it('cancels during retry backoff without another request or cache write',async()=>{
 const {ScryfallRequestError}=await import('./scryfall'),controller=new AbortController(),checkpoint=vi.fn(async()=>{})
 vi.mocked(lookupPrices).mockReset().mockRejectedValue(new ScryfallRequestError('temporary',true))
 await expect(refreshPrices([p(1)],controller.signal,checkpoint,vi.fn(),undefined,{wait:async()=>{controller.abort()}})).rejects.toThrow()
 expect(lookupPrices).toHaveBeenCalledTimes(1);expect(checkpoint).not.toHaveBeenCalled()
})
