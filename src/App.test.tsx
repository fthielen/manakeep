import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

describe('Stage 0 shell', () => {
  it('starts on Decks and exposes all five destinations', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Decks', level: 1 })).toBeVisible()
    expect(within(screen.getByRole('navigation')).getAllByRole('button')).toHaveLength(5)
    expect(screen.getByRole('button', { name: 'Decks' })).toHaveAttribute('aria-current', 'page')
  })
  it('switches destinations and marks only the active one', () => {
    render(<App />)
    for (const name of ['Collection', 'Lists', 'Search', 'Settings', 'Decks']) {
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name }))
      expect(screen.getByRole('heading', { name, level: 1 })).toBeVisible()
      expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    }
  })
  it('provides installation instructions and attribution in Settings', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByRole('heading', { name: 'Install ManaKeep' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Scryfall' })).toHaveAttribute('href', 'https://scryfall.com')
  })
})
it('keeps Collection and Lists as dedicated pages with navigation only in the main menu', () => {
  render(<App />)
  const nav = screen.getByRole('navigation', { name: 'Main navigation' })
  for (const name of ['Collection', 'Lists']) {
    fireEvent.click(within(nav).getByRole('button', { name }))
    expect(screen.getAllByRole('button', { name })).toHaveLength(1)
    expect(within(screen.getByRole('main')).queryByRole('button', { name: name === 'Collection' ? 'Lists' : 'Collection' })).not.toBeInTheDocument()
  }
  expect(nav.querySelectorAll('.nav-node')).toHaveLength(5)
})

it('shows a saved-data status offline and removes it when connection returns',()=>{
 const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false)
 render(<App />)
 expect(screen.getByText('Offline · using saved library and cached data')).toBeVisible()
 online.mockReturnValue(true);fireEvent(window,new Event('online'))
 expect(screen.queryByText('Offline · using saved library and cached data')).not.toBeInTheDocument()
 online.mockRestore()
})
