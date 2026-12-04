import { useMemo, useState } from 'react'
import { countCards, type CardList, type Library, type Stock, type WantedCard } from './data'
import { acquireWanted, createList, deleteList, editWanted, removeWanted, renameList } from './lists'
import type { CardInfo } from './scryfall'
import { PriceBook, stockValue } from './prices'
import { UnitPrice, ValueDisplay } from './PriceDisplay'
import SortBar from './SortBar'
import { defaultView, inventoryView } from './inventory-view'
import CardImage from './CardImage'
import CardPreview from './CardPreview'
import { findCardDetails, indexCardDetails } from './card-details'

export default function ListsPanel({ library, catalog, disabled, onChange, onFindCards, onOpenStock, priceBook }: {
  priceBook?: PriceBook
  library: Library; catalog: Record<string, CardInfo>; disabled: boolean
  onChange: (next: Library, message: string) => Promise<boolean>
  onFindCards: (listId: string) => void
  onOpenStock: (card: Stock, opener: HTMLElement, ids?: string[]) => void
}) {
  const [view,setView] = useState({...defaultView})
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'owned' | 'unowned'>('owned')
  const [filter, setFilter] = useState('')
  const [kindFilter, setKindFilter] = useState('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [showProxies, setShowProxies] = useState(false)
  const [deleteReview, setDeleteReview] = useState(false)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [count, setCount] = useState(1)
  const [proxy, setProxy] = useState(false)
  const [action, setAction] = useState<'remove' | 'acquire' | null>(null)
  const list = library.lists.find(l => l.id === openId)
  const selected = list?.cards.find(c => c.id === selectedId)
  const cardIndex = useMemo(() => indexCardDetails(Object.values(catalog)), [catalog])
  const entries = (l: CardList): (Stock | WantedCard)[] => l.kind === 'owned' ? library.stock.filter(c => c.listId === l.id) : l.cards
  const allCards = useMemo(() => list ? list.kind==='owned'?library.stock.filter(c=>c.listId===list.id):list.cards : [], [list,library.stock])
  const filtered = useMemo(() => allCards.filter(c => (showProxies || !c.proxy) && `${c.name} ${c.set} ${c.collectorNumber}`.toLowerCase().includes(filter.toLowerCase().trim())), [allCards,showProxies,filter])
  const groups = useMemo(() => inventoryView(filtered,view,c=>findCardDetails(c,cardIndex),priceBook,()=>list?.name||'List'), [filtered,view,cardIndex,priceBook,list?.name])
  const visible = groups.flatMap(g=>g.cards)
  const validCount = Number.isSafeInteger(count) && count >= 1 && count <= 100000
  // Restoring a backup in another screen remounts this view; missing entries cannot be edited.
  async function change(update: () => Library, message: string) {
    if (disabled) return false
    setError('')
    try { const saved = await onChange(update(), message); if (!saved) setError('Could not save list changes. Check the library message; reload if another tab changed it.'); return saved }
    catch (e) { setError(e instanceof Error ? e.message : 'List change failed.'); return false }
  }
  function open(item: CardList) {
    setOpenId(item.id); setTitle(item.name); setFilter(''); setShowProxies(false); setDeleteReview(false); setError('')
  }
  return <section className="lists-panel">
    {error && <p role="alert" className="error-message">{error}</p>}
    {!list ? <>
      <details className="new-list" open={library.lists.length === 0}><summary>New list</summary><form className="list-create" onSubmit={async e => {
        e.preventDefault()
        let next: Library
        try { next = createList(library, name, kind) } catch (e) { setError(e instanceof Error ? e.message : 'Could not create list.'); return }
        if (await change(() => next, 'List created.')) { setName(''); open(next.lists[next.lists.length - 1]) }
      }}>
        <h2>Create a list</h2><label>List name<input value={name} maxLength={300} disabled={disabled} onChange={e => setName(e.target.value)} /></label>
        <label>List type<select aria-label="List type" value={kind} disabled={disabled} onChange={e => setKind(e.target.value as 'owned' | 'unowned')}><option value="owned">Owned — binder or trade pile</option><option value="unowned">Unowned — wishlist or ideas</option></select></label>
        <p className="helper">Owned lists organize copies you already own. Unowned lists hold wanted copies and never increase collection totals.</p><button className="primary" disabled={disabled || !name.trim()} type="submit">Create list</button>
      </form></details>
      <div className="list-filters"><label>Find lists<input type="search" value={filter} onChange={e => setFilter(e.target.value)} /></label><label>Show list type<select aria-label="Show list type" value={kindFilter} onChange={e => setKindFilter(e.target.value)}><option value="all">All lists</option><option value="owned">Owned lists</option><option value="unowned">Unowned lists</option></select></label></div>
      <div className="list-rows">{library.lists.filter(l => (kindFilter === 'all' || l.kind === kindFilter) && l.name.toLowerCase().includes(filter.trim().toLowerCase())).map(l => {
        const cards = entries(l), real = countCards(cards.filter(c => !c.proxy)), proxies = countCards(cards.filter(c => c.proxy))
        return <button className={`list-row ${l.kind}`} key={l.id} onClick={() => open(l)}><strong>{l.name}</strong><span>{l.kind === 'owned' ? 'Owned' : 'Unowned'} · {real} {l.kind === 'owned' ? (real === 1 ? 'real copy' : 'real copies') : (real === 1 ? 'wanted copy' : 'wanted copies')}{proxies > 0 ? ` · ${proxies} ${proxies === 1 ? 'proxy copy' : 'proxy copies'}` : ''}</span></button>
      })}</div>
      {!library.lists.length && <div className="empty-state"><h2>No lists yet</h2><p>Create a binder for owned copies or a wishlist for cards you want.</p></div>}
    </> : <>
      <button className="secondary" onClick={() => { setOpenId(null); setFilter(''); setError('') }}>← All lists</button>
      <h2>{list.name}</h2><p className="helper">{list.kind === 'owned' ? 'Owned list. These copies remain in General collection while not deck-bound. Moving between lists never adds copies.' : 'Unowned list. Wanted copies do not count as owned cards, even when you own the same printing elsewhere.'}</p>
      <form className="rename-list" onSubmit={async e => { e.preventDefault(); await change(() => renameList(library, list.id, title), 'List renamed.') }}><label>Rename list<input value={title} maxLength={300} disabled={disabled} onChange={e => setTitle(e.target.value)} /></label><button className="secondary" type="submit" disabled={disabled || !title.trim() || title.trim() === list.name}>Save list name</button></form>
      {list.kind === 'owned' && priceBook && <ValueDisplay label="Real list value" value={stockValue(library.stock.filter(c=>c.listId===list.id),priceBook)} book={priceBook} />}
      <button className="primary" disabled={disabled} onClick={() => onFindCards(list.id)}>Find cards for this list</button>
      {list.kind === 'owned' && <p className="helper">To organize existing copies, open a card in Collection and use Move copies. Find cards records additional owned copies.</p>}
      <div className="list-filters"><label>Filter list cards<input type="search" value={filter} onChange={e => setFilter(e.target.value)} /></label><label className="inline-switch"><input type="checkbox" checked={showProxies} onChange={e => setShowProxies(e.target.checked)} />Including proxies</label></div>
      <p className="helper">{countCards(allCards.filter(c => showProxies || !c.proxy))} {list.kind === 'owned' ? 'owned' : 'wanted'} copies{showProxies ? ' including proxies' : ' excluding proxies'}</p>
      <div className="inventory-groups">{groups.map(group=><section className="inventory-group" key={group.label||'all'} aria-label={group.label||'List cards'}>{group.label&&<h3>{group.label}<small>{group.quantity} cards</small></h3>}<div className="card-grid">{group.cards.map(card=><button className="mini-card" key={card.id} onClick={e => {
        if (list.kind === 'owned') onOpenStock(card as Stock, e.currentTarget, visible.map(c => c.id))
        else { setSelectedId(card.id); setCount(card.quantity); setProxy(card.proxy); setAction(null); setError('') }
      }}><div className="card-thumbnail"><CardImage card={findCardDetails(card, cardIndex)} name={card.name} />{card.proxy && <b className="proxy-badge">Proxy</b>}</div><strong>{card.quantity} × {card.name}</strong><UnitPrice printing={card} book={priceBook} proxy={card.proxy} /><small>{card.set} #{card.collectorNumber}{card.foil ? ' · Foil' : ''}</small>{list.kind === 'unowned' && <small>Wanted · not owned</small>}</button>)}</div></section>)}</div>
      {allCards.length>0&&<SortBar value={view} onChange={setView} />}
      {!visible.length && <p className="helper">No matching cards in this view. Try clearing filters or Including proxies.</p>}
      <div className="list-delete"><button className="secondary" disabled={disabled} onClick={() => setDeleteReview(true)}>Delete list…</button>{deleteReview && <div className="remove-review"><p>{list.kind === 'owned' ? 'Delete this list? All its copies will remain owned and return to the unlisted general collection.' : 'Delete this wishlist and its wanted entries? Owned cards will not change.'}</p><button className="primary" disabled={disabled} onClick={async () => { if (await change(() => deleteList(library, list.id), 'List deleted. Owned quantities are unchanged.')) { setOpenId(null); setFilter(''); setDeleteReview(false) } }}>Confirm list deletion</button><button className="secondary" disabled={disabled} onClick={() => setDeleteReview(false)}>Keep list</button></div>}</div>
    </>}
    <CardPreview items={visible.map(c => ({ key: c.id, name: c.name, card: findCardDetails(c, cardIndex) }))} selectedKey={selected?.id || null} onSelect={id => { const card = list?.cards.find(c => c.id === id); if (card) { setSelectedId(id); setCount(card.quantity); setProxy(card.proxy); setAction(null); setError('') } }} onClose={() => setSelectedId(null)} busy={disabled}>{selected && list && <><h2 id="wanted-card-title">{selected.name}</h2>
      <UnitPrice printing={selected} book={priceBook} proxy={selected.proxy} /><p>Wanted · {selected.set} #{selected.collectorNumber}{selected.foil ? ' · Foil' : ''}</p><label>Wanted quantity<input type="number" min="1" max="100000" value={count} disabled={disabled} onChange={e => { setCount(Number(e.target.value)); setAction(null) }} /></label><label className="proxy-toggle"><input type="checkbox" role="switch" checked={proxy} disabled={disabled} onChange={e => { setProxy(e.target.checked); setAction(null) }} />Proxy</label>
      <p className="helper">Save sets this entry's wanted quantity and proxy status. No owned copies are added.</p>
      {error && <p role="alert" className="error-message">{error}</p>}
      <button className="primary" disabled={disabled || !validCount} onClick={async () => { if (await change(() => editWanted(library, list.id, selected.id, count, proxy), 'Wanted entry updated.')) setSelectedId(null) }}>Save wanted entry</button>
      <button className="secondary" disabled={disabled || !validCount || count > selected.quantity || proxy !== selected.proxy} onClick={() => setAction('acquire')}>Mark copies acquired…</button>
      <button className="secondary" disabled={disabled || !validCount || count > selected.quantity} onClick={() => setAction('remove')}>Remove wanted copies…</button>
      {action && <div className="remove-review"><p>{action === 'acquire' ? `Record ${count} ${selected.proxy ? 'proxy' : 'real'} copies as owned in General collection and reduce this wishlist by the same amount?` : `Remove ${count} wanted copies? Your owned collection will not change.`}</p><button className="primary" disabled={disabled || !validCount || count > selected.quantity} onClick={async () => { if (await change(() => action === 'acquire' ? acquireWanted(library, list.id, selected.id, count) : removeWanted(library, list.id, selected.id, count), action === 'acquire' ? 'Acquired copies recorded in General collection.' : 'Wanted copies removed.')) setSelectedId(null) }}>{action === 'acquire' ? 'Confirm acquired copies' : 'Confirm wanted removal'}</button><button className="secondary" disabled={disabled} onClick={() => setAction(null)}>Cancel</button></div>}
      <button className="secondary" disabled={disabled} onClick={() => setSelectedId(null)}>Close</button>
    </>}</CardPreview>
  </section>
}
