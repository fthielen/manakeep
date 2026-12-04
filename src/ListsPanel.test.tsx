import { useState } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ListsPanel from './ListsPanel'
import { addCopies, countCards, emptyLibrary, type Library, type Stock } from './data'
import { addWanted, createList, moveCopiesToList } from './lists'
const printing = { name: 'Example Card', set: 'ABC', collectorNumber: '1', foil: false, scryfallId: '00000000-0000-0000-0000-000000000001' }
function Harness({ initial, onOpenStock = vi.fn(), onFindCards = vi.fn() }: { initial: Library; onOpenStock?: (card: Stock, opener: HTMLElement) => void; onFindCards?: (listId: string) => void }) {
  const [library, setLibrary] = useState(initial)
  return <><output aria-label="Owned total">{countCards(library.stock)}</output><ListsPanel library={library} catalog={{}} disabled={false} onChange={async next => { setLibrary(next); return true }} onFindCards={onFindCards} onOpenStock={onOpenStock} /></>
}
it('creates, renames and confirms list deletion without deleting owned copies', async () => {
  render(<Harness initial={addCopies(emptyLibrary(), printing, 2, false)} />)
  expect(screen.getByRole('button', { name: 'Create list' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('List name'), { target: { value: 'Binder' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create list' }))
  await screen.findByRole('heading', { name: 'Binder' })
  fireEvent.change(screen.getByLabelText('Rename list'), { target: { value: 'Trade binder' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save list name' }))
  await screen.findByRole('heading', { name: 'Trade binder' })
  fireEvent.click(screen.getByRole('button', { name: 'Delete list…' }))
  fireEvent.click(screen.getByRole('button', { name: 'Keep list' }))
  expect(screen.queryByRole('button', { name: 'Confirm list deletion' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Delete list…' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm list deletion' }))
  await screen.findByRole('heading', { name: 'No lists yet' })
  expect(screen.getByLabelText('Owned total')).toHaveTextContent('2')
})
it('opens owned entries with proxy filtering and routes Find cards to the selected list', async () => {
  let library = createList(addCopies(emptyLibrary(), printing, 2, true), 'Binder', 'owned')
  library = moveCopiesToList(library, library.stock[0].id, 2, library.lists[0].id)
  const onOpenStock = vi.fn(), onFindCards = vi.fn()
  render(<Harness initial={library} onOpenStock={onOpenStock} onFindCards={onFindCards} />)
  fireEvent.click(screen.getByRole('button', { name: /Binder/ }))
  expect(screen.queryByRole('button', { name: /2 × Example Card/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Including proxies' }))
  fireEvent.click(screen.getByRole('button', { name: /2 × Example Card/ }))
  expect(onOpenStock).toHaveBeenCalledWith(expect.objectContaining({ proxy: true, listId: library.lists[0].id }), expect.any(HTMLElement), expect.any(Array))
  fireEvent.click(screen.getByRole('button', { name: 'Find cards for this list' }))
  expect(onFindCards).toHaveBeenCalledWith(library.lists[0].id)
})
it('requires explicit acquisition and preserves ownership when editing a wanted entry', async () => {
  let library = createList(addCopies(emptyLibrary(), printing, 2, false), 'Wishes', 'unowned')
  library = addWanted(library, library.lists[0].id, printing, 3, false)
  render(<Harness initial={library} />)
  fireEvent.click(screen.getByRole('button', { name: /Wishes/ }))
  fireEvent.click(screen.getByRole('button', { name: /3 × Example Card/ }))
  let detail = within(screen.getByRole('dialog'))
  fireEvent.change(detail.getByLabelText('Wanted quantity'), { target: { value: '1' } })
  fireEvent.click(detail.getByRole('button', { name: 'Mark copies acquired…' }))
  expect(screen.getByLabelText('Owned total')).toHaveTextContent('2')
  fireEvent.click(detail.getByRole('button', { name: 'Cancel' }))
  expect(detail.queryByRole('button', { name: 'Confirm acquired copies' })).not.toBeInTheDocument()
  fireEvent.click(detail.getByRole('button', { name: 'Mark copies acquired…' }))
  fireEvent.click(detail.getByRole('button', { name: 'Confirm acquired copies' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByLabelText('Owned total')).toHaveTextContent('3')
  fireEvent.click(screen.getByRole('button', { name: /2 × Example Card/ }))
  detail = within(screen.getByRole('dialog'))
  fireEvent.click(detail.getByRole('switch', { name: 'Proxy' }))
  fireEvent.change(detail.getByLabelText('Wanted quantity'), { target: { value: '4' } })
  fireEvent.click(detail.getByRole('button', { name: 'Save wanted entry' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByLabelText('Owned total')).toHaveTextContent('3')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Including proxies' }))
  expect(screen.getByRole('button', { name: /4 × Example Card/ })).toHaveTextContent('Proxy')
})
