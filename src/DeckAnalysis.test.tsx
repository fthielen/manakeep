import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import DeckAnalysis from './DeckAnalysis'
it('keeps unresolved checks incomplete, offers refresh, and requires manual bracket answers', () => {
  const onRefresh = vi.fn()
  render(<DeckAnalysis deck={{ id: 'a', name: 'Example', cards: [{ name: 'Unknown', set: 'ABC', collectorNumber: '1', foil: false, scryfallId: null, quantity: 100, commander: false }] }} detailsFor={() => undefined} disabled={false} onRefresh={onRefresh} />)
  fireEvent.click(screen.getByText('Deck stats & checks'))
  const panel = within(screen.getByRole('region', { name: 'Deck analysis' }))
  expect(panel.getByText('Issues found')).toBeVisible()
  expect(panel.getByText(/100 planned copies lack rules data/)).toBeVisible()
  expect(panel.getByText('Bracket review incomplete')).toBeVisible()
  fireEvent.click(panel.getByRole('button', { name: 'Refresh deck data' }))
  expect(onRefresh).toHaveBeenCalledOnce()
  fireEvent.change(panel.getByLabelText('Target bracket'), { target: { value: '4' } })
  fireEvent.change(panel.getByLabelText('Earliest usual winning turn'), { target: { value: '6' } })
  fireEvent.change(panel.getByLabelText('Does the intent above match your deck?'), { target: { value: 'yes' } })
  expect(panel.getByText('Consistent with your answers')).toBeVisible()
  expect(panel.getByText('Issues found')).toBeVisible()
  fireEvent.change(panel.getByLabelText('Check format'), { target: { value: 'modern' } })
  expect(panel.queryByText('Commander bracket guide')).not.toBeInTheDocument()
  expect(panel.getByText('Incomplete check')).toBeVisible()
})
