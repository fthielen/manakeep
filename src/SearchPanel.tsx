import { useEffect, useRef, useState } from 'react'
import { searchCards, type CardInfo } from './scryfall'
import CardImage from './CardImage'
import type { CardList } from './data'

export default function SearchPanel({ disabled, onCards, onAdd, lists = [], preferredListId }: {
  disabled: boolean; onCards: (cards: CardInfo[]) => void
  lists?: CardList[]; preferredListId?: string
  onAdd: (card: CardInfo, quantity: number, foil: boolean, proxy: boolean, listId?: string) => Promise<boolean>
}) {
  const [destination, setDestination] = useState(lists.some(l => l.id === preferredListId) ? preferredListId! : '')
  const targetList = lists.find(l => l.id === destination)
  const [query, setQuery] = useState('')
  const [cards, setCards] = useState<CardInfo[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<CardInfo | null>(null)
  const [face, setFace] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [finish, setFinish] = useState('nonfoil')
  const [proxy, setProxy] = useState(false)
  const [adding, setAdding] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const controller = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  const submittedQuery = useRef('')
  const opener = useRef<HTMLElement | null>(null)
  const addLock = useRef(false)
  useEffect(() => () => { controller.current?.abort(); sequence.current++ }, [])
  useEffect(() => {
    if (selected) dialog.current?.showModal()
    else { if (dialog.current?.open) dialog.current.close(); opener.current?.focus() }
  }, [selected])
  async function search(more = false) {
    if (!more && !query.trim()) return
    controller.current?.abort()
    const current = ++sequence.current
    controller.current = new AbortController()
    setLoading(true); setError(''); setSearched(true)
    if (!more) { submittedQuery.current = query; setCards([]); setNext(null) }
    try {
      const page = await searchCards(submittedQuery.current, more ? next : null, controller.current.signal)
      if (current !== sequence.current) return
      setCards(previous => [...new Map((more ? [...previous, ...page.cards] : page.cards).map(c => [c.id, c])).values()])
      setNext(page.next); setTotal(page.total); onCards(page.cards)
    } catch (e) { if (current === sequence.current && !controller.current?.signal.aborted) setError(e instanceof Error ? e.message : 'Search failed.') }
    finally { if (current === sequence.current) setLoading(false) }
  }
  return <section className="search-panel">
    <form className="live-search" onSubmit={e => { e.preventDefault(); void search() }}><label className="sr-only" htmlFor="card-query">Search cards</label><input id="card-query" value={query} maxLength={1000} placeholder="Search cards" onChange={e => setQuery(e.target.value)} /><button className="primary" disabled={!query.trim()} type="submit">Search cards</button></form>
    <p className="helper">Find English printings by name or Scryfall syntax, for example <code>t:creature c:green</code>. Choose a set and collector number before adding copies.</p>
    {error && <p role="alert" className="error-message">{error}</p>}
    {loading && <p role="status">Searching Scryfall…</p>}
    {!searched && <div className="empty-state"><h2>Find your next card</h2><p>Search Scryfall, open a printing, then add real or proxy copies to your collection.</p></div>}
    {searched && !loading && !error && !cards.length && <p role="status">No cards found. Try another name or query.</p>}
    {cards.length > 0 && <><p className="helper">{cards.length} of {total} printings</p><div className="card-grid">{cards.map(card => <button className="mini-card" aria-label={`${card.name} · ${card.set} #${card.collectorNumber}`} key={card.id} onClick={e => { opener.current = e.currentTarget; setSelected(card); setFace(0); setQuantity(1); setProxy(false); setFinish(card.finishes.includes('nonfoil') ? 'nonfoil' : 'foil'); setError(''); setDestination(lists.some(l => l.id === preferredListId) ? preferredListId! : '') }}><div className="card-thumbnail"><CardImage card={card} name={card.name} /></div><strong>{card.name}</strong><small>{card.set} #{card.collectorNumber}</small><small>{card.setName}</small></button>)}</div></>}
    {next && <button className="secondary" disabled={loading} onClick={() => void search(true)}>Load more printings</button>}
    <p className="helper">Card data and images from <a href="https://scryfall.com">Scryfall</a>. Search requires a connection. Your collection remains available offline.</p>
    <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!adding) setSelected(null) }} aria-labelledby="search-card-title">{selected && <>
      <h2 id="search-card-title">{selected.name}</h2><div className="detail-image"><CardImage card={selected} name={selected.faces[face]?.name || selected.name} face={face} /></div>
      {selected.faces.length > 1 && <button className="secondary" onClick={() => setFace((face + 1) % selected.faces.length)}>Show other face</button>}
      <p>{selected.setName} · {selected.set} #{selected.collectorNumber}</p><p>{selected.mana} · {selected.type}</p><p className="oracle-text">{selected.text}</p><a href={selected.url} target="_blank" rel="noreferrer">View on Scryfall</a>
      <label>Add to<select aria-label="Add to" value={destination} disabled={adding} onChange={e => setDestination(e.target.value)}><option value="">General collection — owned copies</option>{lists.map(l => <option value={l.id} key={l.id}>{l.name} — {l.kind === 'owned' ? 'owned copies' : 'wanted copies'}</option>)}</select></label>
      <label>Quantity<input type="number" min="1" max="100000" value={quantity} disabled={adding} onChange={e => setQuantity(Number(e.target.value))} /></label>
      <label>Finish<select aria-label="Finish" value={finish} disabled={adding} onChange={e => setFinish(e.target.value)}>{['nonfoil', 'foil'].filter(f => selected.finishes.includes(f)).map(f => <option value={f} key={f}>{f === 'foil' ? 'Foil' : 'Nonfoil'}</option>)}</select></label>
      {!selected.finishes.some(f => f === 'foil' || f === 'nonfoil') && <p>This printing has an unsupported finish. Etched copies are not supported yet.</p>}
      <label className="proxy-toggle"><input type="checkbox" role="switch" checked={proxy} disabled={adding} onChange={e => setProxy(e.target.checked)} />Proxy</label><p className="helper">{targetList?.kind === 'unowned' ? 'Records wanted copies only; your owned collection is unchanged.' : targetList ? 'Adds additional owned copies to this list. Move existing copies from Collection instead.' : 'Adds unassigned owned copies to General collection.'} Proxies never contribute to value.</p>
      {error && <p role="alert" className="error-message">{error}</p>}
      <button className="primary" disabled={disabled || adding || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000 || !selected.finishes.includes(finish)} onClick={async () => {
        if (addLock.current) return
        addLock.current = true; setAdding(true)
        try { if (await (destination ? onAdd(selected, quantity, finish === 'foil', proxy, destination) : onAdd(selected, quantity, finish === 'foil', proxy))) setSelected(null); else setError('Could not save copies. Check the library message and try again.') }
        finally { addLock.current = false; setAdding(false) }
      }}>{targetList ? 'Add to list' : 'Add to collection'}</button><button className="secondary" disabled={adding} onClick={() => setSelected(null)}>Close</button>
    </>}</dialog>
  </section>
}
