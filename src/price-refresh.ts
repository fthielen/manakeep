import type { Printing } from './data'
import { lookupPrices, matchesPrinting, type CardInfo } from './scryfall'
import { type PriceRecord } from './prices'
export async function refreshPrices(printings:Printing[], signal:AbortSignal, checkpoint:(rows:PriceRecord[])=>Promise<void>, progress:(done:number,total:number)=>void,onCards?:(cards:CardInfo[])=>Promise<void>){
  const unique=[...new Map(printings.map(p=>[p.scryfallId?`id:${p.scryfallId}`:JSON.stringify([p.set.toUpperCase(),p.collectorNumber,p.name]),p])).values()]
  let unresolved=0
  for(let i=0;i<unique.length;i+=75){
    signal.throwIfAborted()
    const batch=unique.slice(i,i+75),records=await lookupPrices(batch,signal,onCards)
    signal.throwIfAborted()
    const accepted=records.filter(r=>batch.some(p=>matchesPrinting(p,r)||matchesPrinting({...p,foil:!p.foil},r)))
    unresolved+=batch.filter(p=>!accepted.some(r=>matchesPrinting(p,r))).length
    if(accepted.length)await checkpoint(accepted)
    progress(Math.min(i+75,unique.length),unique.length)
  }
  return {unresolved}
}
