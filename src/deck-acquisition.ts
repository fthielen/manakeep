import { countCards, validateLibrary, type Library } from './data'
export const deckOwnershipMarker=(id:string)=>`deck-ownership:${id}`
export const deckIsRegistered=(lib:Library,id:string)=>lib.imports.includes(deckOwnershipMarker(id))
// A purchase adds new physical copies. It never silently consumes available collection stock.
export function registerDeckAsOwned(lib:Library,id:string,bind=false):Library{
 if(typeof bind!=='boolean')throw Error('Choose the destination for these copies.')
 const deck=lib.decks.find(d=>d.id===id)
 if(!deck)throw Error('This deck no longer exists.')
 if(deckIsRegistered(lib,id))throw Error('Owned copies have already been registered for this deck.')
 if(!deck.cards.length)throw Error('Add or import a decklist before registering owned copies.')
 const total=countCards(deck.cards)
 if(total+countCards(lib.stock)>1000000)throw Error('Registering this deck would exceed the one-million-copy library limit.')
 const next=structuredClone(lib)
 for(const c of deck.cards){
  next.stock.push({id:crypto.randomUUID(),name:c.name,set:c.set,collectorNumber:c.collectorNumber,foil:c.foil,scryfallId:c.scryfallId,quantity:c.quantity,proxy:false,deckId:bind?id:null,listId:null})
 }
 next.imports.push(deckOwnershipMarker(id))
 return validateLibrary(next)
}
