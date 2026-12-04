import { expect, it } from 'vitest'
import { groupedDeck } from './deck-view'
import type { DeckLine } from './data'
import type { CardInfo } from './scryfall'
const line = (name:string, quantity=1, commander=false):DeckLine => ({name,quantity,commander,set:'ABC',collectorNumber:name,foil:false,scryfallId:null})
const cards = [line('Last',2),line('Leader',1,true),line('First'),line('Land',4),line('Missing')]
const details=(p:{name:string}) => p.name === 'Missing' ? undefined : ({name:p.name,type:p.name === 'Land' ? 'Artifact Land' : 'Artifact Creature',rules:{frontType:p.name === 'Land'?'Artifact Land':'Artifact Creature',manaValue:p.name==='First'?1:3}} as CardInfo)
it('groups Commander first, assigns multitypes once, preserves quantity and leaves unresolved cards visible',()=>{
 const groups = groupedDeck(cards,details,'','mana')
 expect(groups.map(g=>g.name)).toEqual(['Commander','Creatures','Lands','Unresolved'])
 expect(groups.flatMap(g=>g.entries).map(e=>e.index)).toEqual([1,2,0,3,4])
 expect(groups.reduce((n,g)=>n+g.quantity,0)).toBe(9)
 expect(groups.find(g=>g.name==='Creatures')!.quantity).toBe(3)
})
it('searches and sorts without changing original indexes used by editing and preview',()=>{
 expect(groupedDeck(cards,details,'ABC','import').flatMap(g=>g.entries).map(e=>e.index)).toEqual([1,0,2,3,4])
 const filtered=groupedDeck(cards,details,'First','name')
 expect(filtered).toHaveLength(1)
 expect(filtered[0]).toMatchObject({name:'Creatures',quantity:1,total:3})
 expect(filtered[0].entries[0].index).toBe(2)
 expect(groupedDeck(cards,details,'nothing','mana')).toEqual([])
})
