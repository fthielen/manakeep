import { expect,it,vi } from 'vitest'
import { defaultView,inventoryView } from './inventory-view'
import type { Stock } from './data'
import { PriceBook,type PriceRecord } from './prices'
const now=Date.now()
const cards:Stock[]=['Gamma','Alpha','Beta','Proxy'].map((name,i)=>({id:String(i),name,set:i===2?'XYZ':'ABC',collectorNumber:String(i+1),foil:i===1,scryfallId:null,quantity:i+1,proxy:i===3,deckId:null,listId:null}))
const records:PriceRecord[]=cards.slice(0,2).map((p,i)=>({...p,id:`00000000-0000-0000-0000-00000000000${i+1}`,finishes:['nonfoil','foil'],fetchedAt:new Date(now).toISOString(),normal:{EUR:i===0?100:500,USD:null},foil:{EUR:700,USD:null}}))
const book=new PriceBook(records,'EUR',now)
it('sorts exact unit prices in both directions, excludes proxy quote lookup and keeps missing prices last',()=>{
 const quote=vi.spyOn(book,'quote')
 expect(inventoryView(cards,{...defaultView,sort:'price',direction:'desc'},()=>undefined,book).flatMap(g=>g.cards.map(c=>c.name))).toEqual(['Alpha','Gamma','Proxy','Beta'])
 expect(quote).toHaveBeenCalledTimes(3)
 expect(inventoryView(cards,{...defaultView,sort:'price',direction:'asc'},()=>undefined,book).flatMap(g=>g.cards.map(c=>c.name))).toEqual(['Proxy','Gamma','Alpha','Beta'])
 expect(inventoryView(cards,{...defaultView,sort:'price'},()=>undefined,new PriceBook(records,'USD',now)).flatMap(g=>g.cards.map(c=>c.name))).toEqual(['Proxy','Gamma','Alpha','Beta'])
})
it('groups without changing stock quantities or identity and preserves sorted order inside each group',()=>{
 const before=structuredClone(cards)
 const groups=inventoryView(cards,{sort:'quantity',direction:'desc',group:'set'},()=>undefined)
 expect(groups.map(g=>g.label)).toEqual(['ABC','XYZ'])
 expect(groups[0].cards.map(c=>c.id)).toEqual(['3','1','0'])
 expect(groups.reduce((n,g)=>n+g.quantity,0)).toBe(10)
 expect(cards).toEqual(before)
 const flattened=groups.flatMap(g=>g.cards);expect(new Set(flattened.map(c=>c.id)).size).toBe(4)
})
it('compares collector numbers naturally, keeps unresolved metadata last, and preserves import order by default',()=>{
 const rows=[{...cards[0],collectorNumber:'10'},{...cards[1],collectorNumber:'2'}]
 expect(inventoryView(rows,{...defaultView,sort:'number'},()=>undefined)[0].cards.map(c=>c.collectorNumber)).toEqual(['2','10'])
 expect(inventoryView(cards,defaultView,()=>undefined)[0].cards.map(c=>c.id)).toEqual(['0','1','2','3'])
 const info=(p:{name:string})=>p.name==='Alpha'?{rules:{manaValue:2,frontType:'Artifact Creature',colorIdentity:['G']}} as never:undefined
 const grouped=inventoryView(cards,{sort:'mana',direction:'desc',group:'type'},info)
 expect(grouped.map(g=>g.label)).toEqual(['Creatures','Unresolved'])
 expect(inventoryView(cards,{...defaultView,group:'finish'},info).map(g=>g.label)).toEqual(['Foil','Nonfoil'])
})
