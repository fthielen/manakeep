import { useState } from 'react'
import { countCards, type Deck, type Library } from './data'
import { deckIsRegistered, registerDeckAsOwned } from './deck-acquisition'
export default function DeckAcquisition({library,deck,disabled,onChange}:{library:Library;deck:Deck;disabled:boolean;onChange:(next:Library,message:string)=>Promise<boolean>}){
 const [review,setReview]=useState(false),[bind,setBind]=useState(false),[confirmed,setConfirmed]=useState(false),[error,setError]=useState('')
 const registered=deckIsRegistered(library,deck.id),total=countCards(deck.cards)
 const bound=countCards(library.stock.filter(c=>c.deckId===deck.id))
 return <section className="deck-acquisition"><h3>Register deck as owned</h3>
  <p className="helper">{total?'Bought this pre-con or already own all the cards in this plan? Register its copies together, without adding each card individually.':'Import a decklist first, then register its physical copies here.'}</p>
  {registered?<p role="status">Owned copies already registered for this deck. Later plan edits do not register additional cards automatically.</p>:<button className="secondary" disabled={disabled||!total} onClick={()=>{setReview(true);setError('');setConfirmed(false);setBind(false)}}>Register deck as owned…</button>}
  {review&&!registered&&<section className="import-review" aria-label="Owned deck registration review"><h4>Record {total} additional real copies?</h4>
   <p>These are new owned copies from “{deck.name}”, in the plan’s exact printings, finishes and quantities, including commanders. Existing owned copies are kept. No stock is taken from another deck or list.</p>
   {bound>0&&<p className="error-message">This deck already has {bound} bound copies. Registering adds the entire plan again as additional ownership. Use Bind or Release for copies already recorded.</p>}
   <ul className="review-lines">{deck.cards.map((c,i)=><li key={i}>{c.quantity} × {c.name} ({c.set}) {c.collectorNumber}{c.foil?' · Foil':''}{c.commander?' · Commander':''}</li>)}</ul>
   <label className="proxy-toggle"><input type="checkbox" checked={bind} disabled={disabled} onChange={e=>setBind(e.target.checked)}/>Bind the new copies directly to this deck</label>
   <p className="helper">{bind?'New copies will be deck-bound: included in All collection and hidden from the unassigned General pool.':'New copies will be real, unassigned cards in the General collection pool. The deck stays a plan until you bind copies.'}</p>
   <label className="proxy-toggle"><input type="checkbox" checked={confirmed} disabled={disabled} onChange={e=>setConfirmed(e.target.checked)}/>I physically own these additional copies</label>
   <p className="helper">One registration per deck. Proxies already recorded elsewhere stay unchanged. JSON backups retain the registration guard.</p>
   {error&&<p role="alert" className="error-message">{error}</p>}
   <button className="primary" disabled={disabled||!confirmed} onClick={async()=>{try{if(await onChange(registerDeckAsOwned(library,deck.id,bind),`Registered ${total} real copies ${bind?'bound to this deck':'in the General collection pool'}.`)){setReview(false);setConfirmed(false)}else setError('Could not register copies. Check the library message and reload if another tab changed it.')}catch(e){setError((e as Error).message)}}}>Confirm register {total} real copies</button><button className="secondary" disabled={disabled} onClick={()=>setReview(false)}>Cancel registration</button>
  </section>}
 </section>
}
