import type { Printing } from './data'
import { PriceBook, money, valueLabel, valueCaption, combineValues, type ValueSummary } from './prices'
export function UnitPrice({printing,book,proxy=false}:{printing:Printing;book?:PriceBook;proxy?:boolean}){
  if(!book)return null
  if(proxy)return <span className="unit-price">Proxy · excluded</span>
  const quote=book.quote(printing)
  return <span className={`unit-price${quote.stale?' stale':''}`} title={quote.fetchedAt?`Scryfall · ${new Date(quote.fetchedAt).toLocaleString()}`:'Refresh prices for this exact printing'}>{quote.cents===null?'Price unavailable':`${money(quote.cents,book.currency)} unit${quote.stale?' · stale':''}`}</span>
}
export function ValueDisplay({value,book,label}:{value:ValueSummary;book:PriceBook;label:string}){
  return <div className="valuation"><strong>{label}: {valueLabel(value,book)}{value.missingCopies>0&&value.pricedCopies>0?' subtotal':''}</strong><small>{value.pricedCopies} / {value.realCopies} real copies priced{value.missingCopies?` · ${value.missingCopies} unavailable`:''}{value.proxyCopies?` · ${value.proxyCopies} proxies excluded`:''}{value.staleCopies?` · ${value.staleCopies} stale`:''}</small>{value.oldest&&<small>Oldest quote: {new Date(value.oldest).toLocaleString()}</small>}</div>
}
export function SectionPrice({values,book}:{values:ValueSummary[];book?:PriceBook}){
  if(!book)return null
  const v=combineValues(values)
  return v.realCopies?<span className="section-value">{valueCaption(v,book)} real bound · </span>:null
}
