import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import DecksPanel from './DecksPanel'
import { addDeckLine, createDeck } from './decks'
import { emptyLibrary } from './data'
it('reviews exact available copies, edits commander role without touching ownership, and confirms deck deletion', async () => {
  const printing = { name: 'Example', set: 'ABC', collectorNumber: '1', foil: false, scryfallId: null }
  let lib = createDeck(emptyLibrary(), 'Example deck'); const id = lib.decks[0].id
  lib = addDeckLine(lib, id, printing, 2)
  lib.stock.push({ ...printing, id: 'real', quantity: 1, proxy: false, deckId: null, listId: null }, { ...printing, id: 'foil', quantity: 1, proxy: false, foil: true, deckId: null, listId: null })
  const onChange = vi.fn(async () => true)
  render(<DecksPanel library={lib} disabled={false} detailsFor={() => undefined} onChange={onChange} onFindCards={vi.fn()} onOpenStock={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: /Example deck.*2 planned/ }))
  fireEvent.click(screen.getByRole('button', { name: /2 × Example/ }))
  const modal = within(screen.getByRole('dialog'))
  const options = within(modal.getByLabelText('Available copies')).getAllByRole('option')
  expect(options).toHaveLength(2)
  expect(options[1]).toHaveValue('real')
  fireEvent.change(modal.getByLabelText('Available copies'), { target: { value: 'real' } })
  fireEvent.change(modal.getByLabelText('Copies to bind'), { target: { value: '2' } })
  expect(modal.getByRole('button', { name: 'Bind existing copies' })).toBeDisabled()
  fireEvent.click(modal.getByText('Edit deck plan'))
  fireEvent.click(modal.getByLabelText('Commander'))
  fireEvent.click(modal.getByRole('button', { name: 'Save deck entry' }))
  await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
  const result = onChange.mock.calls[0] as unknown as [typeof lib, string]
  expect(result[0].stock).toEqual(lib.stock)
  expect(result[0].decks[0].cards[0].commander).toBe(true)
  fireEvent.click(screen.getByRole('tab', {name:'ⓘ Manage'}))
  fireEvent.click(screen.getByText('Deck settings'))
  fireEvent.click(screen.getByRole('button', { name: 'Delete deck & release cards…' }))
  expect(onChange).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Keep deck' }))
  expect(screen.queryByRole('button', { name: 'Confirm delete deck & release cards' })).not.toBeInTheDocument()
})
it('puts imports, bound copies and settings before the first planned card and shares deck import controls', () => {
  const lib = createDeck(emptyLibrary(),'Example deck')
  lib.decks[0].cards.push({name:'First Planned Card',set:'ABC',collectorNumber:'1',foil:false,scryfallId:null,quantity:100,commander:false})
  const { container } = render(<DecksPanel library={lib} disabled={false} detailsFor={()=>undefined} onChange={vi.fn()} onFindCards={vi.fn()} onOpenStock={vi.fn()} />)
  expect(screen.getByText('Bracket — · incomplete data')).toBeVisible()
  fireEvent.click(screen.getByRole('button',{name:/Example deck.*100 planned/}))
  const rows = container.querySelector('.deck-lines')!
  for(const name of ['Import decklist into this deck','Bound physical copies (0)','Deck settings']) {
    expect(screen.getByText(name).compareDocumentPosition(rows) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  }
  fireEvent.click(screen.getByRole('tab', {name:'ⓘ Manage'}))
  fireEvent.click(screen.getByText('Import decklist into this deck'))
  expect(screen.getByLabelText('Choose TXT or CSV file')).toBeVisible()
  expect(screen.queryByRole('heading',{name:'Export cards'})).not.toBeInTheDocument()
})
it('searches compact grouped rows, shows quantities and keeps the selected original plan index', () => {
  const lib=createDeck(emptyLibrary(),'Example')
  lib.decks[0].cards.push({name:'Leader',set:'ABC',collectorNumber:'1',foil:false,scryfallId:null,quantity:1,commander:true},{name:'Alpha',set:'ABC',collectorNumber:'2',foil:false,scryfallId:null,quantity:2,commander:false},{name:'Beta',set:'ABC',collectorNumber:'3',foil:false,scryfallId:null,quantity:1,commander:false})
  render(<DecksPanel library={lib} disabled={false} detailsFor={()=>undefined} onChange={vi.fn()} onFindCards={vi.fn()} onOpenStock={vi.fn()}/>)
  fireEvent.click(screen.getByRole('button',{name:/Example.*4 planned/}))
  expect(screen.getByRole('tab',{name:'▰ Cards'})).toHaveAttribute('aria-selected','true')
  expect(screen.getByRole('region',{name:'Commander'})).toBeVisible()
  fireEvent.change(screen.getByLabelText('Search deck cards'),{target:{value:'Alpha'}})
  expect(screen.queryByRole('button',{name:/1 × Beta/})).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button',{name:/2 × Alpha/}))
  expect(within(screen.getByRole('dialog')).getByRole('heading',{name:'2 × Alpha'})).toBeVisible()
  expect(within(screen.getByRole('dialog')).queryByRole('button',{name:'Next card'})).not.toBeInTheDocument()
})
it('orders deck tiles by bound real value rather than unit price, leaving unpriced decks last and excluding proxies',async()=>{
 const {PriceBook}=await import('./prices')
 let lib=createDeck(createDeck(createDeck(emptyLibrary(),'Costly unit'),'Many copies'),'Unpriced')
 const p=(n:number)=>({name:`Card ${n}`,set:'ABC',collectorNumber:String(n),foil:false,scryfallId:null})
 lib.stock=[{...p(1),id:'one',quantity:1,proxy:false,deckId:lib.decks[0].id,listId:null},{...p(2),id:'two',quantity:10,proxy:false,deckId:lib.decks[1].id,listId:null},{...p(3),id:'unknown',quantity:1,proxy:false,deckId:lib.decks[2].id,listId:null},{...p(1),id:'proxy',quantity:100,proxy:true,deckId:lib.decks[0].id,listId:null}]
 const book=new PriceBook([1,2].map(n=>({...p(n),id:`00000000-0000-0000-0000-00000000000${n}`,finishes:['nonfoil'],fetchedAt:new Date().toISOString(),normal:{EUR:n===1?300:100,USD:null},foil:{EUR:null,USD:null}})),'EUR')
 const {container}=render(<DecksPanel library={lib} disabled={false} detailsFor={()=>undefined} priceBook={book} onChange={vi.fn()} onFindCards={vi.fn()} onOpenStock={vi.fn()}/>)
 fireEvent.change(screen.getByLabelText('Order decks'),{target:{value:'price'}})
 expect([...container.querySelectorAll('.deck-tile strong')].map(e=>e.textContent)).toEqual(['Many copies','Costly unit','Unpriced'])
 fireEvent.change(screen.getByLabelText('Order decks'),{target:{value:'price-asc'}})
 expect([...container.querySelectorAll('.deck-tile strong')].map(e=>e.textContent)).toEqual(['Costly unit','Many copies','Unpriced'])
})
