import { useState } from 'react'
import { fireEvent,render,screen,waitFor } from '@testing-library/react'
import { expect,it } from 'vitest'
import DeckAcquisition from './DeckAcquisition'
import { emptyLibrary,countCards,type Library } from './data'
import { createDeck,addDeckLine } from './decks'
function initial(){const lib=createDeck(emptyLibrary(),'Example precon');return addDeckLine(lib,lib.decks[0].id,{name:'Example',set:'ABC',collectorNumber:'1',foil:true,scryfallId:null},3,true)}
function Harness(){const [lib,setLib]=useState<Library>(initial);return <><output aria-label="Owned count">{countCards(lib.stock)}</output><output aria-label="Bound count">{countCards(lib.stock.filter(c=>c.deckId))}</output><DeckAcquisition library={lib} deck={lib.decks[0]} disabled={false} onChange={async next=>{setLib(next);return true}}/></>}
it('requires review and physical ownership confirmation, registers in the pool by default, then blocks duplicates',async()=>{
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Register deck as owned…'}))
 expect(screen.getByRole('button',{name:'Confirm register 3 real copies'})).toBeDisabled()
 expect(screen.getByLabelText('Bind the new copies directly to this deck')).not.toBeChecked()
 fireEvent.click(screen.getByRole('button',{name:'Cancel registration'}))
 expect(screen.getByLabelText('Owned count')).toHaveTextContent('0')
 fireEvent.click(screen.getByRole('button',{name:'Register deck as owned…'}))
 fireEvent.click(screen.getByLabelText('I physically own these additional copies'))
 fireEvent.click(screen.getByRole('button',{name:'Confirm register 3 real copies'}))
 await waitFor(()=>expect(screen.getByLabelText('Owned count')).toHaveTextContent('3'))
 expect(screen.getByLabelText('Bound count')).toHaveTextContent('0')
 expect(screen.getByText(/Owned copies already registered/)).toBeVisible()
 expect(screen.queryByRole('button',{name:'Register deck as owned…'})).not.toBeInTheDocument()
})
it('can register purchased copies directly bound to the deck',async()=>{
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Register deck as owned…'}))
 fireEvent.click(screen.getByLabelText('Bind the new copies directly to this deck'))
 fireEvent.click(screen.getByLabelText('I physically own these additional copies'))
 fireEvent.click(screen.getByRole('button',{name:'Confirm register 3 real copies'}))
 await waitFor(()=>expect(screen.getByLabelText('Bound count')).toHaveTextContent('3'))
 expect(screen.getByLabelText('Owned count')).toHaveTextContent('3')
})
