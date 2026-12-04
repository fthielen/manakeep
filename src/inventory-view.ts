import type { Printing } from './data'
import type { CardInfo } from './scryfall'
import type { PriceBook } from './prices'
import { cardSection } from './deck-view'
export const sortLabels = { import:'Import order',name:'Name',price:'Price',quantity:'Quantity',mana:'Mana value',set:'Set',number:'Collector number' } as const
export const groupLabels = { none:'No group',set:'Set',type:'Card type',color:'Color identity',finish:'Finish',location:'Location' } as const
export type InventorySort = keyof typeof sortLabels
export type InventoryGroup = keyof typeof groupLabels
export interface ViewOptions { sort:InventorySort; direction:'asc'|'desc'; group:InventoryGroup }
export const defaultView:ViewOptions={sort:'import',direction:'asc',group:'none'}
export type InventoryEntry=Printing&{id:string;quantity:number;proxy:boolean}
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})
const text=(a:string,b:string)=>collator.compare(a,b)
export function inventoryView<T extends InventoryEntry>(cards:T[],options:ViewOptions,details:(p:Printing)=>CardInfo|undefined,book?:PriceBook,location:(c:T)=>string=()=> 'General collection'){
 const entries=cards.map((card,index)=>({card,index,info:details(card)}))
 const value=(e:typeof entries[number]):number|string|null=>{
   switch(options.sort){
    case 'import':return e.index
    case 'name':return e.card.name
    case 'price':return e.card.proxy?0:book?.quote(e.card).cents??null
    case 'quantity':return e.card.quantity
    case 'mana':return e.info?.rules?.manaValue??null
    case 'set':return e.card.set
    case 'number':return e.card.collectorNumber
   }
 }
 // Compute quote values once per entry, rather than inside the sort comparator.
 const keyed=entries.map(e=>({...e,value:value(e)}))
 keyed.sort((a,b)=>{
   if(a.value===null||b.value===null)return a.value===b.value?a.index-b.index:a.value===null?1:-1
   const diff=typeof a.value==='number'&&typeof b.value==='number'?a.value-b.value:text(String(a.value),String(b.value))
   return diff*(options.direction==='asc'?1:-1)||text(a.card.name,b.card.name)||text(a.card.set,b.card.set)||text(a.card.collectorNumber,b.card.collectorNumber)||a.index-b.index
 })
 const groups=new Map<string,T[]>()
 for(const {card,info}of keyed){
   let label=''
   switch(options.group){
    case 'set':label=card.set.toUpperCase();break
    case 'type':label=cardSection({...card,commander:false},info);break
    case 'color':label=info?.rules?.colorIdentity ? info.rules.colorIdentity.length?['W','U','B','R','G'].filter(c=>info.rules!.colorIdentity!.includes(c)).join(' / '):'Colorless' : 'Unresolved';break
    case 'finish':label=card.foil?'Foil':'Nonfoil';break
    case 'location':label=location(card);break
   }
   const bucket=groups.get(label)||[];bucket.push(card);groups.set(label,bucket)
 }
 const result=[...groups].map(([label,rows])=>({label,cards:rows,quantity:rows.reduce((n,c)=>n+c.quantity,0)}))
 // Group order is stable and independent from the direction used within each group.
 if(options.group!=='none')result.sort((a,b)=>a.label==='Unresolved'?1:b.label==='Unresolved'?-1:text(a.label,b.label))
 return result
}
