import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import SearchPanel from './SearchPanel'
import { searchCards, type CardInfo } from './scryfall'
vi.mock('./scryfall', async importOriginal => ({ ...await importOriginal<typeof import('./scryfall')>(), searchCards: vi.fn() }))
const card: CardInfo = { id: '00000000-0000-0000-0000-000000000001', name: 'Example', set: 'ABC', collectorNumber: '1', setName: 'Example Set', finishes: ['nonfoil', 'foil'], type: 'Artifact', text: 'Example text', mana: '{1}', faces: [{ name: 'Front', image: null, art: null }, { name: 'Back', image: null, art: null }], url: 'https://scryfall.com' }
beforeEach(() => vi.mocked(searchCards).mockReset())
function search(value: string) {
  fireEvent.change(screen.getByLabelText('Search cards'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Search cards' }))
}
it('adds explicitly chosen quantity, foil and proxy status, and supports other faces', async () => {
  vi.mocked(searchCards).mockResolvedValue({ cards: [card], total: 1, next: null })
  const onAdd = vi.fn().mockResolvedValue(true)
  render(<SearchPanel disabled={false} onCards={vi.fn()} onAdd={onAdd} />)
  search('Example')
  fireEvent.click(await screen.findByRole('button', { name: /Example · ABC #1/ }))
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.click(dialog.getByRole('button', { name: 'Show other face' }))
  expect(dialog.getByText('Back')).toBeVisible()
  fireEvent.change(dialog.getByLabelText('Quantity'), { target: { value: '3' } })
  fireEvent.change(dialog.getByLabelText('Finish'), { target: { value: 'foil' } })
  fireEvent.click(dialog.getByRole('switch', { name: 'Proxy' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Add to collection' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(onAdd).toHaveBeenCalledWith(card, 3, true, true)
})
it('appends paginated printings once and preserves the submitted query when typing a draft', async () => {
  vi.mocked(searchCards).mockResolvedValueOnce({ cards: [card], total: 2, next: 'https://api.scryfall.com/cards/search?page=2' }).mockResolvedValueOnce({ cards: [card, { ...card, id: 'second', collectorNumber: '2' }], total: 2, next: null })
  render(<SearchPanel disabled={false} onCards={vi.fn()} onAdd={vi.fn()} />)
  search('Example')
  await screen.findByRole('button', { name: /Example · ABC #1/ })
  fireEvent.change(screen.getByLabelText('Search cards'), { target: { value: 'Draft query' } })
  fireEvent.click(screen.getByRole('button', { name: 'Load more printings' }))
  await screen.findByText('2 of 2 printings')
  expect(vi.mocked(searchCards).mock.calls[1][0]).toBe('Example')
  expect(screen.getAllByRole('button', { name: /Example · ABC/ })).toHaveLength(2)
})
it('ignores stale search responses even if a transport ignores cancellation', async () => {
  let first!: (value: { cards: CardInfo[]; total: number; next: null }) => void
  vi.mocked(searchCards).mockReturnValueOnce(new Promise(resolve => { first = resolve })).mockResolvedValueOnce({ cards: [{ ...card, name: 'Latest' }], total: 1, next: null })
  render(<SearchPanel disabled={false} onCards={vi.fn()} onAdd={vi.fn()} />)
  search('Old'); search('Latest')
  await screen.findByRole('button', { name: /Latest · ABC/ })
  await act(async () => { first({ cards: [card], total: 1, next: null }) })
  expect(screen.queryByRole('button', { name: /Example · ABC/ })).not.toBeInTheDocument()
})
it('handles no matches and recoverable search errors', async () => {
  vi.mocked(searchCards).mockRejectedValueOnce(Error('Connection failed')).mockResolvedValueOnce({ cards: [], total: 0, next: null })
  render(<SearchPanel disabled={false} onCards={vi.fn()} onAdd={vi.fn()} />)
  search('Example'); await screen.findByRole('alert')
  expect(screen.getByRole('alert')).toHaveTextContent('Connection failed')
  search('Nothing'); await screen.findByText(/No cards found/)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
it('does not silently treat an etched-only printing as regular foil', async () => {
  vi.mocked(searchCards).mockResolvedValue({ cards: [{ ...card, finishes: ['etched'] }], total: 1, next: null })
  render(<SearchPanel disabled={false} onCards={vi.fn()} onAdd={vi.fn()} />)
  search('Example'); fireEvent.click(await screen.findByRole('button', { name: /Example · ABC/ }))
  expect(screen.getByRole('button', { name: 'Add to collection' })).toBeDisabled()
  expect(screen.getByText(/Etched copies are not supported/)).toBeVisible()
})
it('selects an unowned destination without presenting it as an owned collection addition', async () => {
  vi.mocked(searchCards).mockResolvedValue({ cards: [card], total: 1, next: null })
  const onAdd = vi.fn().mockResolvedValue(true)
  render(<SearchPanel disabled={false} onCards={vi.fn()} onAdd={onAdd} lists={[{ id: 'wishlist', name: 'Wishes', kind: 'unowned', cards: [] }]} preferredListId="wishlist" />)
  search('Example')
  fireEvent.click(await screen.findByRole('button', { name: /Example · ABC/ }))
  const detail = within(screen.getByRole('dialog'))
  expect(detail.getByLabelText('Add to')).toHaveValue('wishlist')
  expect(detail.getByText(/Records wanted copies only/)).toBeVisible()
  fireEvent.click(detail.getByRole('button', { name: 'Add to list' }))
  await waitFor(() => expect(onAdd).toHaveBeenCalledWith(card, 1, false, false, 'wishlist'))
})
