import { expect,it } from 'vitest'
import { createDeck,addDeckLine } from './decks'
import { countCards,emptyLibrary,overview,readBackup,writeBackup } from './data'
import { deckIsRegistered,registerDeckAsOwned } from './deck-acquisition'
const printing={name:'Example',set:'ABC',collectorNumber:'12★',foil:false,scryfallId:null}
function plan(){let lib=createDeck(emptyLibrary(),'Example precon');lib=addDeckLine(lib,lib.decks[0].id,printing,1,true);lib=addDeckLine(lib,lib.decks[0].id,{...printing,foil:true},2);return lib}
it('registers a whole plan in the general pool, preserving exact finish/quantities and existing copies',()=>{
 const lib=plan(),id=lib.decks[0].id
 lib.stock.push({...printing,id:'proxy',quantity:4,proxy:true,deckId:null,listId:null})
 const before=structuredClone(lib),next=registerDeckAsOwned(lib,id)
 expect(next.stock[0]).toEqual(before.stock[0])
 expect(next.stock.slice(1)).toEqual([expect.objectContaining({...printing,quantity:1,proxy:false,deckId:null,listId:null}),expect.objectContaining({...printing,foil:true,quantity:2,proxy:false,deckId:null,listId:null})])
 expect(countCards(overview(next.stock,'General collection'))).toBe(3)
 expect(countCards(overview(next.stock,'All collection'))).toBe(3)
 expect(countCards(overview(next.stock,'Including proxies'))).toBe(7)
 expect(next.decks).toEqual(before.decks);expect(lib).toEqual(before)
})
it('can register directly bound, without a second General pool count, and never registers twice even after edits/restore',()=>{
 const lib=plan(),id=lib.decks[0].id,next=registerDeckAsOwned(lib,id,true)
 expect(countCards(overview(next.stock,'General collection'))).toBe(0)
 expect(countCards(overview(next.stock,'All collection'))).toBe(3)
 expect(next.stock.every(c=>c.deckId===id&&!c.proxy)).toBe(true)
 const restored=readBackup(writeBackup(next));expect(deckIsRegistered(restored,id)).toBe(true)
 restored.decks[0].name='Renamed';restored.decks[0].cards[0].quantity=5
 expect(()=>registerDeckAsOwned(restored,id)).toThrow('already been registered')
})
it('rejects missing/empty decks and capacity overflow without partial ownership',()=>{
 const lib=createDeck(emptyLibrary(),'Empty'),before=writeBackup(lib)
 expect(()=>registerDeckAsOwned(lib,'missing')).toThrow('no longer exists')
 expect(()=>registerDeckAsOwned(lib,lib.decks[0].id)).toThrow('decklist')
 expect(writeBackup(lib)).toBe(before)
 const full=plan();full.stock=Array.from({length:10},(_,i)=>({...printing,id:String(i),quantity:100000,proxy:false,deckId:null,listId:null}))
 expect(()=>registerDeckAsOwned(full,full.decks[0].id)).toThrow('limit')
 expect(countCards(full.stock)).toBe(1000000)
})
