import { useState } from 'react'
import type { Library, Printing, Stock } from './data'
import { countCards } from './data'
import { bindCopies, deckCoverage, deleteDeck, editDeckLine, renameDeck, samePrinting } from './decks'
import type { CardInfo } from './scryfall'
import CardImage from './CardImage'
import CardPreview from './CardPreview'
import DeckAnalysis from './DeckAnalysis'
import ImportExportPanel from './ImportExportPanel'
import { estimateBracket } from './deck-analysis'

export default function DecksPanel({ library, disabled, detailsFor, onChange, onFindCards, onOpenStock, onRefresh }: {
  library: Library; disabled: boolean; detailsFor: (p: Printing) => CardInfo | undefined
  onChange: (lib: Library, message: string) => Promise<boolean>; onFindCards: (id: string) => void
  onRefresh?: (id: string) => void
  onOpenStock: (stock: Stock, ids: string[]) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  const [rename, setRename] = useState(''), [query, setQuery] = useState('')
  const [error, setError] = useState(''), [confirmDelete, setConfirmDelete] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(1), [commander, setCommander] = useState(false)
  const [source, setSource] = useState(''), [bindQuantity, setBindQuantity] = useState(1)
  const deck = library.decks.find(d => d.id === open)
  const line = selected === null ? undefined : deck?.cards[selected]
  const coverage = deck ? deckCoverage(library, deck.id) : []
  const bound = library.stock.filter(c => c.deckId === open)
  const candidates = library.stock.filter(c => c.deckId === null && line && samePrinting(c, line))
  const sourceCard = candidates.find(c => c.id === source)
  async function change(action: () => Library, message: string) {
    try { setError(''); return await onChange(action(), message) } catch (e) { setError((e as Error).message); return false }
  }
  function select(index: number) {
    const card = deck?.cards[index]; if (!card) return
    setSelected(index); setQuantity(card.quantity); setCommander(card.commander); setSource(''); setBindQuantity(1); setError('')
  }
  return <section className="decks-panel">
    {error && <p className="error-message" role="alert">{error}</p>}
    {!deck ? <><details className="new-deck" open={library.decks.length === 0}><summary>Create or import deck</summary><ImportExportPanel library={library} disabled={disabled} onChange={onChange} deckOnly onDeckSaved={id => { setOpen(id); setRename(''); setConfirmDelete(false) }} /></details>
      <label>Search decks<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <p className="helper">Bracket ranges use cached Game Changers. Combos, speed and intent may raise the minimum; open Deck stats &amp; checks to review.</p>
      <div className="deck-grid">{library.decks.filter(d => d.name.toLowerCase().includes(query.toLowerCase())).map((d, i) => <button key={d.id} className={`deck-tile tile-${i % 6}`} onClick={() => { setOpen(d.id); setRename(d.name); setConfirmDelete(false) }}><CardImage card={d.cards.length ? detailsFor(d.cards.find(c => c.commander) || d.cards[0]) : undefined} name={d.name} art /><div className="deck-caption"><strong>{d.name}</strong><span className="deck-bracket">{estimateBracket(d, detailsFor).label}</span><span>{countCards(d.cards)} planned · {countCards(library.stock.filter(c => c.deckId === d.id))} bound</span></div></button>)}</div>
      {!library.decks.length && <div className="empty-state"><h2>No decks yet</h2><p>Create a deck or import a decklist above. Plans never create ownership.</p></div>}
    </> : <><button className="secondary" onClick={() => { setOpen(null); setSelected(null) }}>← All decks</button><h2>{deck.name}</h2>
      <p>{countCards(deck.cards)} planned · {coverage.reduce((n, c) => n + c.real, 0)} real bound · {coverage.reduce((n, c) => n + c.proxy, 0)} proxy bound · {coverage.reduce((n, c) => n + c.missing, 0)} unfilled</p>
      <p className="helper">Tap a planned card to bind exact copies, change quantity or mark Commander.</p>
      <button className="primary" disabled={disabled} onClick={() => onFindCards(deck.id)}>Find cards for this deck</button>
      <DeckAnalysis key={deck.id} deck={deck} detailsFor={detailsFor} disabled={disabled} onRefresh={() => onRefresh?.(deck.id)} />
      <details className="deck-import"><summary>Import decklist into this deck</summary><ImportExportPanel key={deck.id} library={library} disabled={disabled} onChange={onChange} deckOnly initialDeckId={deck.id} /></details>
      <details><summary>Bound physical copies ({countCards(bound)})</summary><p className="helper">Includes surplus copies if you reduced the plan. Open a stack to release copies or change Proxy. Releasing returns copies to General collection, without an owned-list location.</p><div className="card-grid">{bound.map(c => <button className="mini-card" key={c.id} onClick={() => onOpenStock(c, bound.map(b => b.id))}><div className="card-thumbnail"><CardImage card={detailsFor(c)} name={c.name} />{c.proxy && <b className="proxy-badge">Proxy</b>}</div><strong>{c.quantity} × {c.name}</strong><small>{c.set} #{c.collectorNumber}{c.foil ? ' · Foil' : ''}</small></button>)}</div></details>
      <details><summary>Deck settings</summary><form onSubmit={async e => { e.preventDefault(); await change(() => renameDeck(library, deck.id, rename || deck.name), 'Deck renamed.') }}><label>Deck name<input value={rename || deck.name} maxLength={300} onChange={e => setRename(e.target.value)} /></label><button className="secondary" disabled={disabled || !rename.trim()}>Rename deck</button></form><button className="secondary" disabled={disabled} onClick={() => setConfirmDelete(true)}>Delete deck…</button>{confirmDelete && <div className="remove-review"><p>Delete this deck and its plan? All {countCards(bound)} bound copies will return to General collection. No owned copies will be deleted.</p><button className="primary" disabled={disabled} onClick={async () => { if (await change(() => deleteDeck(library, deck.id), 'Deck deleted; bound copies returned to General collection.')) setOpen(null) }}>Confirm delete deck</button><button className="secondary" onClick={() => setConfirmDelete(false)}>Keep deck</button></div>}</details>
      <ul className="deck-lines">{deck.cards.map((card, i) => <li key={i}><button className="deck-line-button" onClick={() => select(i)}><div className="deck-line-image"><CardImage card={detailsFor(card)} name={card.name} /></div><div><strong>{card.quantity} × {card.name}</strong><span>{card.set} #{card.collectorNumber}{card.foil ? ' · Foil' : ''}{card.commander ? ' · Commander' : ''}</span><small>{coverage[i].real} real · {coverage[i].proxy} proxy · {coverage[i].missing} unfilled</small></div></button></li>)}</ul>
      <CardPreview items={deck.cards.map((c, i) => ({ key: String(i), name: c.name, card: detailsFor(c) }))} selectedKey={line ? String(selected) : null} onSelect={key => select(Number(key))} onClose={() => setSelected(null)} busy={disabled}>
        {line && <><h2>{line.quantity} × {line.name}</h2><p>{line.set} #{line.collectorNumber}{line.foil ? ' · Foil' : ''}</p><p>{coverage[selected!].real} real bound · {coverage[selected!].proxy} proxy bound · {coverage[selected!].missing} unfilled</p>
          {error && <p role="alert" className="error-message">{error}</p>}
          <label>Available copies<select value={source} onChange={e => setSource(e.target.value)}><option value="">Choose copies to bind</option>{candidates.map(c => <option value={c.id} key={c.id}>{c.quantity} × {c.proxy ? 'Proxy' : 'Real'} · {library.lists.find(l => l.id === c.listId)?.name || 'General collection'}</option>)}</select></label>
          <div className="preview-inline"><label>Copies to bind<input type="number" min="1" max={sourceCard?.quantity || 1} value={bindQuantity} onChange={e => setBindQuantity(Number(e.target.value))} /></label><button className="primary" disabled={disabled || !sourceCard || !Number.isSafeInteger(bindQuantity) || bindQuantity < 1 || bindQuantity > sourceCard.quantity} onClick={async () => { if (await change(() => bindCopies(library, source, bindQuantity, deck.id), 'Existing copies bound to deck. Total ownership is unchanged.')) { setSource(''); setBindQuantity(1) } }}>Bind existing copies</button></div>
          {!candidates.length && <p className="helper">No available copies of this exact printing. Other editions and copies bound to other decks are not substituted.</p>}
          <details><summary>Edit deck plan</summary><label>Planned quantity<input type="number" min="1" max="100000" value={quantity} onChange={e => setQuantity(Number(e.target.value))} /></label><label className="proxy-toggle"><input type="checkbox" checked={commander} onChange={e => setCommander(e.target.checked)} />Commander</label><p className="helper">Changing or removing a plan never removes bound copies. Surplus copies remain under Bound physical copies until released.</p><button className="primary" disabled={disabled || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000} onClick={async () => { if (await change(() => editDeckLine(library, deck.id, selected!, quantity, commander), 'Deck plan updated.')) setSelected(null) }}>Save deck entry</button><button className="secondary" disabled={disabled} onClick={async () => { if (await change(() => editDeckLine(library, deck.id, selected!, 0, commander), 'Planned entry removed; bound copies are unchanged.')) setSelected(null) }}>Remove from plan</button></details>
        </>}
      </CardPreview>
    </>}
  </section>
}
