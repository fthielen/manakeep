import type { Printing } from './data'
import { lookupPrices, matchesPrinting, ScryfallRequestError, type CardInfo } from './scryfall'
import { PRICE_MAX_AGE, validPriceRecord, type PriceRecord } from './prices'
export interface RefreshOptions {
  cached?:PriceRecord[]; force?:boolean; now?:number
  onRetry?:(attempt:number,total:number)=>void
  wait?:(ms:number,signal:AbortSignal)=>Promise<void>
}
function pause(ms:number,signal:AbortSignal):Promise<void>{
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(signal.reason)}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms)
    signal.addEventListener('abort',abort,{once:true})
  })
}
export async function refreshPrices(printings:Printing[], signal:AbortSignal, checkpoint:(rows:PriceRecord[])=>Promise<void>, progress:(done:number,total:number)=>void,onCards?:(cards:CardInfo[])=>Promise<void>,options:RefreshOptions={}){
  const unique=[...new Map(printings.map(p=>[p.scryfallId?`id:${p.scryfallId}`:JSON.stringify([p.set.toUpperCase(),p.collectorNumber,p.name]),p])).values()]
  const now=options.now??Date.now(),ids=new Map<string,PriceRecord>(),coords=new Map<string,PriceRecord[]>()
  const key=(p:{set:string;collectorNumber:string})=>JSON.stringify([p.set.toUpperCase(),p.collectorNumber])
  for(const record of options.cached||[]){
    if(!validPriceRecord(record))continue
    ids.set(record.id,record);const bucket=coords.get(key(record))||[];bucket.push(record);coords.set(key(record),bucket)
  }
  const pending=unique.filter(p=>{
    if(options.force)return true
    const matches=(p.scryfallId?[ids.get(p.scryfallId)]:coords.get(key(p))||[]).filter((r):r is PriceRecord=>!!r&&matchesPrinting(p,r))
    if(matches.length!==1)return true
    const age=now-Date.parse(matches[0].fetchedAt)
    return age>PRICE_MAX_AGE||age< -300000
  })
  const skipped=unique.length-pending.length
  signal.throwIfAborted()
  progress(skipped,unique.length)
  let unresolved=0
  for(let i=0;i<pending.length;i+=75){
    const batch=pending.slice(i,i+75)
    let records:PriceRecord[]=[]
    for(let attempt=0;;attempt++){
      signal.throwIfAborted()
      try{records=await lookupPrices(batch,signal,onCards);break}
      catch(e){
        signal.throwIfAborted()
        if(!(e instanceof ScryfallRequestError)||!e.retryable||attempt>=2)throw e
        const delay=Math.max(attempt?2500:1000,(e.retryAt||0)-Date.now())
        // Never shorten the server's cooldown; long rate limits need a later explicit resume.
        if(delay>5000)throw e
        options.onRetry?.(attempt+2,3)
        await (options.wait||pause)(delay,signal)
      }
    }
    signal.throwIfAborted()
    const accepted=records.filter(r=>batch.some(p=>matchesPrinting(p,r)||matchesPrinting({...p,foil:!p.foil},r)))
    unresolved+=batch.filter(p=>!accepted.some(r=>matchesPrinting(p,r))).length
    if(accepted.length)await checkpoint(accepted)
    progress(skipped+Math.min(i+75,pending.length),unique.length)
  }
  return {unresolved}
}
