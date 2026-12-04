import { useMemo, useState } from 'react'
import type { Library, Printing, Stock } from './data'
import { countCards } from './data'
import { bindCopies, deckCoverage, deleteDeck, editDeckLine, renameDeck, samePrinting } from './decks'
import type { CardInfo } from './scryfall'
import CardImage from './CardImage'
import CardPreview from './CardPreview'
import DeckAnalysis from './DeckAnalysis'
import DeckAcquisition from './DeckAcquisition'
import ImportExportPanel from './ImportExportPanel'
import { estimateBracket } from './deck-analysis'
import { groupedDeck, type DeckSort } from './deck-view'
import { PriceBook, stockValue, deckLineValues, valueCaption } from './prices'
import { UnitPrice, ValueDisplay, SectionPrice } from './PriceDisplay'
import ManaCost from './ManaCost'

export default function DecksPanel({ library, disabled, detailsFor, onChange, onFindCards, onOpenStock, onRefresh, priceBook, onRefreshPrices }: {
  priceBook?: PriceBook; onRefreshPrices?: (id:string)=>void
  library: Library; disabled: boolean; detailsFor: (p: Printing) => CardInfo | undefined
  onChange: (lib: Library, message: string) => Promise<boolean>; onFindCards: (id: string) => void
  onRefresh?: (id: string) => void
  onOpenStock: (stock: Stock, ids: string[]) => void
}) {
  const [tab, setTab] = useState<'cards' | 'stats' | 'manage'>('cards')
  const [cardQuery, setCardQuery] = useState('')
  const [deckOrder,setDeckOrder]=useState<'import'|'name'|'price'|'price-asc'>('import')
  const [sort, setSort] = useState<DeckSort>('mana')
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
  const lineValues = deck && priceBook ? deckLineValues(library,deck.id,deck.cards,priceBook) : []
  const candidates = library.stock.filter(c => c.deckId === null && line && samePrinting(c, line))
  const sections = deck ? groupedDeck(deck.cards, detailsFor, cardQuery, sort,(line,i)=>coverage[i].proxy>0&&coverage[i].real===0&&coverage[i].missing===0?0:priceBook?.quote(line).cents??null) : []
  const visibleEntries = sections.flatMap(g => g.entries)
  const identity = [...new Set(deck?.cards.filter(c => c.commander).flatMap(c => detailsFor(c)?.rules?.colorIdentity || []) || [])]
  const sourceCard = candidates.find(c => c.id === source)
  const tiles=useMemo(()=>library.decks.map((deck,index)=>{
    const stock=library.stock.filter(c=>c.deckId===deck.id),value=priceBook?stockValue(stock,priceBook):null
    const price=value?value.realCopies>0&&!value.pricedCopies?null:value.totalCents:stock.some(c=>!c.proxy)?null:0
    return {deck,index,value,price}
  }).filter(e=>e.deck.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>{
    if(deckOrder==='import')return a.index-b.index
    if(deckOrder==='name')return a.deck.name.localeCompare(b.deck.name)||a.index-b.index
    if(a.price===null||b.price===null)return a.price===b.price?a.index-b.index:a.price===null?1:-1
    return (a.price-b.price)*(deckOrder==='price'?-1:1)||a.index-b.index
  }),[library.decks,library.stock,priceBook,query,deckOrder])
  async function change(action: () => Library, message: string) {
    try { setError(''); return await onChange(action(), message) } catch (e) { setError((e as Error).message); return false }
  }
  function select(index: number) {
    const card = deck?.cards[index]; if (!card) return
    setSelected(index); setQuantity(card.quantity); setCommander(card.commander); setSource(''); setBindQuantity(1); setError('')
  }
  return <section className="decks-panel">
    {error && <p className="error-message" role="alert">{error}</p>}
    {!deck ? <><details className="new-deck" open={library.decks.length === 0}><summary>Create or import deck</summary><ImportExportPanel library={library} disabled={disabled} onChange={onChange} deckOnly onDeckSaved={id => { setOpen(id); setTab('manage'); setCardQuery(''); setRename(''); setConfirmDelete(false) }} /></details>
      <label>Search decks<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>Order decks<select aria-label="Order decks" value={deckOrder} onChange={e=>setDeckOrder(e.target.value as typeof deckOrder)}><option value="import">Import order</option><option value="name">Name</option><option value="price">Bound price: high to low</option><option value="price-asc">Bound price: low to high</option></select></label>
      {deckOrder.startsWith('price')&&<p className="helper">Orders by the known cached value of bound real copies, including surplus. Partial values remain labeled subtotal; wholly unpriced decks stay last. Proxies contribute zero.</p>}
      <p className="helper">Bracket ranges use cached Game Changers. Combos, speed and intent may raise the minimum; open Deck stats &amp; checks to review.</p>
      <div className="deck-grid">{tiles.map(({deck:d,index:i,value}) => <button key={d.id} className={`deck-tile tile-${i % 6}`} onClick={() => { setOpen(d.id); setTab('cards'); setCardQuery(''); setRename(d.name); setConfirmDelete(false) }}><CardImage card={d.cards.length ? detailsFor(d.cards.find(c => c.commander) || d.cards[0]) : undefined} name={d.name} art /><div className="deck-caption"><strong>{d.name}</strong><span className="deck-bracket">{estimateBracket(d, detailsFor).label}</span><span>{priceBook && value && `Bound real: ${valueCaption(value,priceBook)} · `}{countCards(d.cards)} planned · {countCards(library.stock.filter(c => c.deckId === d.id))} bound</span></div></button>)}</div>
      {!library.decks.length && <div className="empty-state"><h2>No decks yet</h2><p>Create a deck or import a decklist above. Plans never create ownership.</p></div>}
    </> : <><header className="deck-detail-header"><button className="secondary deck-back" aria-label="All decks" onClick={() => { setOpen(null); setSelected(null) }}>‹</button><div><h2>{deck.name}</h2><p>{deck.cards.some(c => c.commander) ? 'Commander' : 'Deck'} · {countCards(deck.cards)} cards {identity.length > 0 && <ManaCost cost={identity.map(c => `{${c}}`).join('')} />}</p></div><button className="secondary deck-more" aria-label="Manage deck" onClick={() => setTab('manage')}>•••</button></header>
      <div className="deck-view-tabs" role="tablist" aria-label="Deck views" onKeyDown={e => {
        const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]'))
        const current = tabs.indexOf(document.activeElement as HTMLButtonElement)
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? 2 : e.key === 'ArrowRight' ? (current + 1) % 3 : e.key === 'ArrowLeft' ? (current + 2) % 3 : -1
        if (next >= 0) { e.preventDefault(); tabs[next].focus(); tabs[next].click() }
      }}>{(['cards','stats','manage'] as const).map(name => <button key={name} id={`deck-tab-${name}`} role="tab" tabIndex={tab === name ? 0 : -1} aria-selected={tab === name} aria-controls={`deck-pane-${name}`} onClick={() => setTab(name)}>{name === 'cards' ? '▰ Cards' : name === 'stats' ? '▥ Stats' : 'ⓘ Manage'}</button>)}</div>
      <div role="tabpanel" id="deck-pane-stats" aria-labelledby="deck-tab-stats" hidden={tab !== 'stats'}><DeckAnalysis key={deck.id} deck={deck} detailsFor={detailsFor} disabled={disabled} onRefresh={() => onRefresh?.(deck.id)} embedded /></div>
      <div role="tabpanel" id="deck-pane-manage" aria-labelledby="deck-tab-manage" hidden={tab !== 'manage'}>
      <p>{countCards(deck.cards)} planned · {coverage.reduce((n, c) => n + c.real, 0)} real bound · {coverage.reduce((n, c) => n + c.proxy, 0)} proxy bound · {coverage.reduce((n, c) => n + c.missing, 0)} unfilled</p>
      {priceBook && <><ValueDisplay label="Bound real value (including surplus)" value={stockValue(bound,priceBook)} book={priceBook} /><button className="secondary" disabled={disabled} onClick={()=>onRefreshPrices?.(deck.id)}>Refresh deck prices</button></>}
      <button className="primary" disabled={disabled} onClick={() => onFindCards(deck.id)}>Find cards for this deck</button>
      <DeckAcquisition key={deck.id} library={library} deck={deck} disabled={disabled} onChange={onChange} />
      <details className="deck-import"><summary>Import decklist into this deck</summary><ImportExportPanel key={deck.id} library={library} disabled={disabled} onChange={onChange} deckOnly initialDeckId={deck.id} /></details>
      <details><summary>Bound physical copies ({countCards(bound)})</summary><p className="helper">Includes surplus copies if you reduced the plan. Open a stack to release copies or change Proxy. Releasing returns copies to General collection, without an owned-list location.</p><div className="card-grid">{bound.map(c => <button className="mini-card" key={c.id} onClick={() => onOpenStock(c, bound.map(b => b.id))}><div className="card-thumbnail"><CardImage card={detailsFor(c)} name={c.name} />{c.proxy && <b className="proxy-badge">Proxy</b>}</div><strong>{c.quantity} × {c.name}</strong><small>{c.set} #{c.collectorNumber}{c.foil ? ' · Foil' : ''}</small></button>)}</div></details>
      <details><summary>Deck settings</summary><form onSubmit={async e => { e.preventDefault(); await change(() => renameDeck(library, deck.id, rename || deck.name), 'Deck renamed.') }}><label>Deck name<input value={rename || deck.name} maxLength={300} onChange={e => setRename(e.target.value)} /></label><button className="secondary" disabled={disabled || !rename.trim()}>Rename deck</button></form></details>
      <section className="deck-delete-action"><button className="secondary" disabled={disabled} onClick={() => setConfirmDelete(true)}>Delete deck & release cards…</button>{confirmDelete && <div className="remove-review"><p>Delete “{deck.name}” and its plan? Release all {countCards(bound)} bound copies to the general collection pool: {countCards(bound.filter(c=>!c.proxy))} real and {countCards(bound.filter(c=>c.proxy))} proxy copies. Quantities, printings, foil and Proxy flags are preserved. No owned copies are deleted; proxies remain visible under Including proxies.</p><button className="primary" disabled={disabled} onClick={async () => { if (await change(() => deleteDeck(library, deck.id), 'Deck deleted; bound copies returned to General collection.')) { setOpen(null); setSelected(null) } }}>Confirm delete deck & release cards</button><button className="secondary" disabled={disabled} onClick={() => setConfirmDelete(false)}>Keep deck</button></div>}</section>
      </div>
      <div role="tabpanel" id="deck-pane-cards" aria-labelledby="deck-tab-cards" hidden={tab !== 'cards'}>
        <div className="deck-card-toolbar"><label className="deck-card-search"><span className="sr-only">Search deck cards</span><input type="search" value={cardQuery} onChange={e => setCardQuery(e.target.value)} placeholder="Search cards" /></label><label className="deck-card-sort"><span className="sr-only">Sort deck cards</span><select aria-label="Sort deck cards" value={sort} onChange={e => setSort(e.target.value as DeckSort)}><option value="mana">Mana value</option><option value="name">Name</option><option value="import">Import order</option><option value="price">Price: high to low</option><option value="price-asc">Price: low to high</option></select></label></div>
        {sort.startsWith('price')&&<p className="helper">Cached unit prices in {priceBook?.currency||'your selected currency'}, within each type. Fully proxy-filled entries use zero; unavailable quotes stay last. Refresh prices in Manage.</p>}
        {cardQuery.trim() && <p className="helper">Showing {visibleEntries.reduce((n,e)=>n+e.line.quantity,0)} of {countCards(deck.cards)} planned cards</p>}
        <div className="deck-lines grouped-deck">{sections.map(group => <section key={group.name} className="deck-card-section" aria-label={group.name}><h3><span>{group.name}</span><small><SectionPrice values={group.entries.map(e=>lineValues[e.index]).filter(v=>!!v)} book={priceBook} />{group.quantity}{group.quantity !== group.total ? ` / ${group.total}` : ''} {group.quantity === 1 ? 'card' : 'cards'}</small></h3><ul className="deck-card-rows">{group.entries.map(({ line: card, index: i, card: info }) => <li key={i}><button className="deck-line-button deck-card-row" aria-label={`${card.quantity} × ${card.name} · ${card.set} #${card.collectorNumber}${card.foil ? ' · Foil' : ''}`} onClick={() => select(i)}><div className="deck-row-art"><CardImage card={info} name={card.name} art={!!info?.faces[0]?.art} /><UnitPrice printing={card} book={priceBook} proxy={coverage[i].proxy>0 && coverage[i].real===0 && coverage[i].missing===0} /></div><div className="deck-row-info"><strong>{card.name}{card.foil && <b className="deck-finish">F</b>}</strong><div className="deck-row-mana">{info ? <ManaCost cost={info.mana} /> : <small>Details not loaded</small>}<small className="deck-row-printing">{card.set} #{card.collectorNumber}</small></div></div><div className="deck-row-count"><b>{card.quantity}</b><small aria-label={`${coverage[i].real} real bound, ${coverage[i].proxy} proxy bound, ${coverage[i].missing} unfilled`}>{coverage[i].missing > 0 ? `${coverage[i].missing} missing` : coverage[i].proxy ? `${coverage[i].proxy} proxy` : 'Bound'}</small></div></button></li>)}</ul></section>)}</div>
        {!visibleEntries.length && <p className="helper">{deck.cards.length ? 'No matching cards. Clear the search to see this deck.' : 'This deck is empty. Open Manage to import a decklist or find cards.'}</p>}
        {sections.some(g => g.name === 'Unresolved') && <p className="helper">Open Stats → Refresh deck data to load artwork, mana costs and card types. Unresolved entries stay visible.</p>}
      </div>
      <CardPreview items={visibleEntries.map(e => ({ key: String(e.index), name: e.line.name, card: e.card }))} selectedKey={line ? String(selected) : null} onSelect={key => select(Number(key))} onClose={() => setSelected(null)} busy={disabled}>
        {line && <><h2>{line.quantity} × {line.name}</h2><UnitPrice printing={line} book={priceBook} proxy={coverage[selected!].proxy>0 && coverage[selected!].real===0 && coverage[selected!].missing===0} />{priceBook && <ValueDisplay label="Bound real value for this entry" value={lineValues[selected!]} book={priceBook} />}<p>{line.set} #{line.collectorNumber}{line.foil ? ' · Foil' : ''}</p><p>{coverage[selected!].real} real bound · {coverage[selected!].proxy} proxy bound · {coverage[selected!].missing} unfilled</p>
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
