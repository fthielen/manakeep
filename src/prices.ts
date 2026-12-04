import type { DeckLine, Library, Printing, Stock } from './data'
import { matchesPrinting } from './printing-match'
import { samePrinting } from './decks'
export type Currency = 'EUR' | 'USD'
export interface PriceRecord { id: string; name: string; set: string; collectorNumber: string; finishes: string[]; fetchedAt: string; normal: Record<Currency,number|null>; foil: Record<Currency,number|null> }
export const PRICE_MAX_AGE = 86400000
const maxCents = 1000000000
export function cents(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) return null
  const [whole,fraction=''] = value.split('.')
  const n = Number(whole)*100 + Number(fraction.padEnd(2,'0'))
  return Number.isSafeInteger(n) && n <= maxCents ? n : null
}
export function validPriceRecord(value: unknown): value is PriceRecord {
  if (!value || typeof value !== 'object') return false
  const r=value as PriceRecord
  const amounts=(part: Record<Currency,number|null>) => part && ['EUR','USD'].every(c => part[c as Currency] === null || (Number.isSafeInteger(part[c as Currency]) && part[c as Currency]! >= 0 && part[c as Currency]! <= maxCents))
  return typeof r.id==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.id) && typeof r.name==='string' && !!r.name && typeof r.set==='string' && !!r.set && typeof r.collectorNumber==='string' && !!r.collectorNumber && Array.isArray(r.finishes) && r.finishes.every(f=>typeof f==='string') && typeof r.fetchedAt==='string' && Number.isFinite(Date.parse(r.fetchedAt)) && !!amounts(r.normal) && !!amounts(r.foil)
}
const formatters = { EUR:new Intl.NumberFormat(undefined,{style:'currency',currency:'EUR'}), USD:new Intl.NumberFormat(undefined,{style:'currency',currency:'USD'}) }
export const money=(value:number,currency:Currency) => formatters[currency].format(value/100)
export class PriceBook {
  private ids = new Map<string,PriceRecord>()
  private coords = new Map<string,PriceRecord[]>()
  constructor(records: PriceRecord[], readonly currency: Currency, readonly now = Date.now()) {
    for (const r of records) {
      if (!validPriceRecord(r)) continue
      this.ids.set(r.id,r)
      const key=this.key(r),bucket=this.coords.get(key)||[];bucket.push(r);this.coords.set(key,bucket)
    }
  }
  private key(p:{set:string;collectorNumber:string}) { return JSON.stringify([p.set.toUpperCase(),p.collectorNumber]) }
  quote(p:Printing) {
    const choices=p.scryfallId ? [this.ids.get(p.scryfallId)] : this.coords.get(this.key(p)) || []
    const matches=choices.filter((r):r is PriceRecord=>!!r&&matchesPrinting(p,r))
    const record=matches.length===1?matches[0]:undefined
    if (!record) return { cents:null, stale:false, fetchedAt:null }
    const age=this.now-Date.parse(record.fetchedAt)
    return { cents:(p.foil?record.foil:record.normal)[this.currency], stale:age>PRICE_MAX_AGE || age< -300000, fetchedAt:record.fetchedAt }
  }
}
export interface ValueSummary { totalCents:number; realCopies:number; proxyCopies:number; pricedCopies:number; missingCopies:number; staleCopies:number; oldest:string|null }
export function stockValue(stock: Pick<Stock,keyof Printing|'quantity'|'proxy'>[], book: PriceBook):ValueSummary {
  const result:ValueSummary={totalCents:0,realCopies:0,proxyCopies:0,pricedCopies:0,missingCopies:0,staleCopies:0,oldest:null}
  for(const card of stock) {
    if(card.proxy){result.proxyCopies+=card.quantity;continue}
    result.realCopies+=card.quantity
    const q=book.quote(card)
    if(q.cents===null){result.missingCopies+=card.quantity;continue}
    result.totalCents+=q.cents*card.quantity;result.pricedCopies+=card.quantity
    if(q.stale)result.staleCopies+=card.quantity
    if(q.fetchedAt&&(!result.oldest||q.fetchedAt<result.oldest))result.oldest=q.fetchedAt
  }
  return result
}
export const valueLabel=(value:ValueSummary,book:PriceBook) => value.realCopies>0&&!value.pricedCopies?'—':money(value.totalCents,book.currency)
export function deckLineValues(library: Library, deckId:string, lines:DeckLine[],book:PriceBook) {
  const remaining=library.stock.filter(c=>c.deckId===deckId).map(c=>({...c}))
  return lines.map(line=>{
    const copies:Stock[]=[];let need=line.quantity
    for(const proxy of [false,true])for(const stock of remaining){
      if(stock.proxy!==proxy||!samePrinting(stock,line))continue
      const used=Math.min(need,stock.quantity)
      if(used){copies.push({...stock,quantity:used});stock.quantity-=used;need-=used}
    }
    return stockValue(copies,book)
  })
}

export const shortValueLabel=(value:ValueSummary,book:PriceBook) => value.realCopies>0&&!value.pricedCopies?'—':new Intl.NumberFormat(undefined,{style:'currency',currency:book.currency,notation:value.totalCents>=100000?'compact':'standard',maximumFractionDigits:2}).format(value.totalCents/100)
export function combineValues(values:ValueSummary[]):ValueSummary {
  return values.reduce((a,b)=>({totalCents:a.totalCents+b.totalCents,realCopies:a.realCopies+b.realCopies,proxyCopies:a.proxyCopies+b.proxyCopies,pricedCopies:a.pricedCopies+b.pricedCopies,missingCopies:a.missingCopies+b.missingCopies,staleCopies:a.staleCopies+b.staleCopies,oldest:a.oldest&&b.oldest?(a.oldest<b.oldest?a.oldest:b.oldest):a.oldest||b.oldest}),{totalCents:0,realCopies:0,proxyCopies:0,pricedCopies:0,missingCopies:0,staleCopies:0,oldest:null})
}
export const valueCaption=(value:ValueSummary,book:PriceBook) => `${valueLabel(value,book)}${value.missingCopies&&value.pricedCopies?' subtotal':''}${value.staleCopies?' · stale':''}`
