import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { addCopies, removeCopies, countCards, emptyLibrary, overview, readBackup, setProxy, writeBackup, type Library, type Overview, type Printing, type Stock } from './data'
import { loadLibrary, saveLibrary } from './storage'
import { loadCatalog, saveCatalog } from './catalog'
import { type CardInfo } from './scryfall'
import { resolvePrintings } from './resolve'
import CardImage from './CardImage'
import SearchPanel from './SearchPanel'
import ListsPanel from './ListsPanel'
import { addWanted, moveCopiesToList } from './lists'
import { findCardDetails, indexCardDetails } from './card-details'
import ImportExportPanel from './ImportExportPanel'
import { downloadFile } from './download'
import CardPreview from './CardPreview'
import DecksPanel from './DecksPanel'
import { loadPrices, savePrices, saveCurrency, clearPrices } from './price-cache'
import { PriceBook, stockValue, shortValueLabel, type Currency, type PriceRecord } from './prices'
import { refreshPrices } from './price-refresh'
import { UnitPrice, ValueDisplay } from './PriceDisplay'
import SortBar from './SortBar'
import { inventoryView, defaultView } from './inventory-view'
import { addDeckLine, bindCopies, releaseCopies } from './decks'

function download(text: string) {
  downloadFile(text, `manakeep-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
}
export default function LibraryPanel({ active, onSearch }: { active: string; onSearch?: () => void }) {
  const [priceRecords, setPriceRecords] = useState<PriceRecord[]>([])
  const [priceReady, setPriceReady] = useState(false)
  const [currency, setCurrency] = useState<Currency>('EUR')
  const [priceWarning, setPriceWarning] = useState('')
  const [priceRetryScope,setPriceRetryScope] = useState<string|null|undefined>(undefined)
  const [priceProgress, setPriceProgress] = useState('')
  const [pricing, setPricing] = useState(false)
  const priceAbort = useRef<AbortController | null>(null)
  const [priceNow,setPriceNow]=useState(Date.now)
  useEffect(()=>{const tick=()=>setPriceNow(Date.now());const timer=setInterval(tick,60000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[])
  const book = useMemo(() => new PriceBook(priceRecords, currency, priceNow), [priceRecords, currency, priceNow])
  const [collectionView,setCollectionView] = useState({...defaultView})
  const [shown, setShown] = useState(96)
  const [searchDeckId, setSearchDeckId] = useState('')
  const [bindTarget, setBindTarget] = useState('')
  const [previewIds, setPreviewIds] = useState<string[]>([])
  const [searchListId, setSearchListId] = useState('')
  const [moveTarget, setMoveTarget] = useState('')
  const [catalog, setCatalog] = useState<Record<string, CardInfo>>({})
  const cardIndex = useMemo(() => indexCardDetails(Object.values(catalog)), [catalog])
  const detailsFor = (printing: Printing) => findCardDetails(printing, cardIndex)
  const [cacheWarning, setCacheWarning] = useState('')
  const [filter, setFilter] = useState('')
  const deferredFilter = useDeferredValue(filter)
  useEffect(() => { setShown(96) }, [filter, active])
  const [resolving, setResolving] = useState(false)
  const [progress, setProgress] = useState('')
  const [missing, setMissing] = useState<string[]>([])
  const [confirmRemove, setConfirmRemove] = useState(false)
  const resolveAbort = useRef<AbortController | null>(null)
  const [library, setLibrary] = useState<Library>(emptyLibrary)
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<Overview>('General collection')
  const [selected, setSelected] = useState<Stock | null>(null)
  const [proxy, changeProxy] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [restore, setRestore] = useState<Library | null>(null)
  const fileVersion = useRef(0)
  useEffect(() => {
    let mounted = true
    loadLibrary().then(data => { if (mounted) { setLibrary(data); setReady(true) } }).catch(e => { if (mounted) setStorageError(e.message) })
    loadPrices().then(data => { if (mounted) { setPriceRecords(data.records); setCurrency(data.currency); setPriceReady(true) } }).catch(e => { if (mounted) { setPriceWarning(e.message); setPriceReady(true) } })
    loadCatalog().then(data => { if (mounted) setCatalog(current => ({ ...data, ...current })) }).catch(() => { if (mounted) setCacheWarning('Card cache unavailable. Your library is safe; artwork may need to be loaded again.') })
    return () => { mounted = false; resolveAbort.current?.abort(); priceAbort.current?.abort() }
  }, [])
  useEffect(() => { setSelected(null); setError(''); setNotice(''); if (active !== 'Search') { setSearchListId(''); setSearchDeckId('') } }, [active])
  async function commit(next: Library, message: string) {
    if (!ready || busyRef.current) return false
    busyRef.current = true; setBusy(true); setError(''); setNotice('')
    try { setLibrary(await saveLibrary(next, library.revision)); setNotice(message); return true }
    catch (e) { setError(e instanceof Error ? e.message : 'Save failed.'); return false }
    finally { busyRef.current = false; setBusy(false) }
  }
  async function cacheCards(cards: CardInfo[]) {
    setCatalog(previous => ({ ...previous, ...Object.fromEntries(cards.map(c => [c.id, c])) }))
    try { await saveCatalog(cards); setCacheWarning('') }
    catch (e) { setCacheWarning(e instanceof Error ? e.message : 'Card cache unavailable.') }
  }
  async function updatePrices(deckId?: string, force=false) {
    if (!ready || !priceReady || busyRef.current) return
    busyRef.current = true; setBusy(true); setPricing(true); setNotice(''); setPriceWarning(''); setPriceProgress('Looking up prices…')
    const controller = new AbortController(); priceAbort.current = controller
    let checkpointProgress='Looking up prices…'
    const printings = deckId ? [...library.decks.find(d => d.id === deckId)?.cards || [], ...library.stock.filter(c => c.deckId === deckId && !c.proxy)] : [...library.stock.filter(c => !c.proxy), ...library.decks.flatMap(d => d.cards), ...library.lists.filter(l => l.kind === 'unowned').flatMap(l => l.cards.filter(c => !c.proxy))]
    try {
      const result = await refreshPrices(printings,controller.signal,async records => {
        await savePrices(records)
        setPriceRecords(old => [...new Map([...old,...records].map(r=>[r.id,r])).values()])
      },(done,total)=>{checkpointProgress=`Prices checked: ${done} of ${total} printings`;setPriceProgress(checkpointProgress)},cacheCards,{cached:priceRecords,force,onRetry:(attempt,total)=>setPriceProgress(`${checkpointProgress} · temporary failure, retry ${attempt}/${total}…`)})
      setPriceRetryScope(undefined)
      setNotice(`Prices cached on this device.${result.unresolved ? ` ${result.unresolved} printings could not be matched exactly.` : ''}`)
    } catch(e) { setPriceRetryScope(deckId||null);setPriceWarning(controller.signal.aborted ? 'Price refresh cancelled. Downloaded batches are kept. Resume to continue.' : `${(e as Error).message} Previous cached prices and completed batches are kept. Resume to continue from fresh cached results.`) }
    finally { busyRef.current=false;setBusy(false);setPricing(false);setPriceProgress('') }
  }
  async function chooseCurrency(value:Currency) {
    try { await saveCurrency(value);setCurrency(value);setPriceWarning('') } catch(e) { setPriceWarning((e as Error).message) }
  }
  async function loadDetails(deckId?: string) {
    if (!ready || busyRef.current) return
    busyRef.current = true; setBusy(true); setResolving(true); setError(''); setNotice(''); setMissing([])
    resolveAbort.current = new AbortController()
    const signal = resolveAbort.current.signal
    setProgress('Looking up exact printings…')
    try {
      const targetDeck = library.decks.find(d => d.id === deckId)
      const target = targetDeck ? { ...emptyLibrary(), decks: [targetDeck] } : library
      const result = await resolvePrintings(target, targetDeck ? {} : catalog, signal, (done, total) => setProgress(`Looked up ${done} of ${total} remaining printings…`), cacheCards)
      signal.throwIfAborted()
      const updated = targetDeck ? { ...library, decks: library.decks.map(d => d.id === targetDeck.id ? result.library.decks[0] : d) } : result.library
      const saved = await saveLibrary(updated, library.revision)
      setLibrary(saved)
      setMissing([...new Set(result.missing.map(p => `${p.name} (${p.set}) ${p.collectorNumber}${p.foil ? ' · Foil' : ''}`))])
      setNotice('Card details saved. Quantities, locations and proxy settings are unchanged.')
    } catch (e) { if (signal.aborted) setNotice('Lookup cancelled. Downloaded card details are kept; retry to continue. Owned quantities are unchanged.'); else setError(`${e instanceof Error ? e.message : 'Could not load card details.'} Downloaded card details are kept; retry to continue.`) }
    finally { busyRef.current = false; setBusy(false); setResolving(false); setProgress('') }
  }
  async function restoreFile(file: File | undefined) {
    if (!file) return
    const version = ++fileVersion.current
    setError(''); setNotice('')
    setRestore(null)
    if (file.size > 20000000) { setError('Backup is too large (maximum 20 MB).'); return }
    try {
      const content = await file.text()
      if (version !== fileVersion.current) return
      setRestore(readBackup(content))
    } catch (e) { if (version === fileVersion.current) setError(e instanceof Error ? e.message : 'Could not read the file.') }
  }
  const viewCards = useMemo(() => overview(library.stock, view), [library.stock, view])
  const viewValue = useMemo(() => stockValue(viewCards,book), [viewCards,book])
  const filteredCards = useMemo(() => viewCards.filter(card => `${card.name} ${card.set} ${card.collectorNumber} ${findCardDetails(card,cardIndex)?.type || ''}`.toLowerCase().includes(deferredFilter.toLowerCase().trim())), [viewCards,cardIndex,deferredFilter])
  const collectionGroups = useMemo(() => inventoryView(filteredCards,collectionView,p=>findCardDetails(p,cardIndex),book,c=>c.deckId?`Deck · ${library.decks.find(d=>d.id===c.deckId)?.name||'Deck'}`:c.listId?`List · ${library.lists.find(l=>l.id===c.listId)?.name||'List'}`:'General collection'), [filteredCards,collectionView,cardIndex,book,library.decks,library.lists])
  const cards = useMemo(() => collectionGroups.flatMap(g=>g.cards), [collectionGroups])
  const displayedIds = useMemo(() => new Set(cards.slice(0,shown).map(c=>c.id)), [cards,shown])
  function selectStock(card: Stock, ids?: string[]) {
    if (ids) setPreviewIds(ids)
    setSelected(card); changeProxy(card.proxy); setQuantity(card.quantity); setConfirmRemove(false); setMoveTarget(card.listId || ''); setBindTarget(''); setError('')
  }
  const stockIndex = useMemo(() => new Map(library.stock.map(c => [c.id,c])), [library.stock])
  const previewStock = previewIds.map(id => stockIndex.get(id)).filter((c): c is Stock => !!c)

  if (!['Collection', 'Decks', 'Settings', 'Search', 'Lists'].includes(active)) return null
  return <div className="library-panel">
    {priceWarning && <div role="alert" className="error-message dismissible-message"><p>{priceWarning}</p><button className="message-close" aria-label="Dismiss price message" onClick={()=>setPriceWarning('')}>×</button></div>}
    {priceRetryScope!==undefined && !pricing && <button className="secondary" disabled={!ready||busy} onClick={()=>void updatePrices(priceRetryScope||undefined)}>Resume price refresh</button>}
    {priceProgress && <p role="status">{priceProgress}</p>}
    {pricing && <button className="secondary" onClick={() => priceAbort.current?.abort()}>Cancel price refresh</button>}
    {cacheWarning && <div role="status" className="helper dismissible-message"><p>{cacheWarning}</p><button className="message-close" aria-label="Dismiss cache message" onClick={()=>setCacheWarning('')}>×</button></div>}
    {storageError && <p role="alert" className="error-message">{storageError}</p>}
    {error && <div role="alert" className="error-message dismissible-message"><p>{error}</p><button className="message-close" aria-label="Dismiss library message" onClick={()=>setError('')}>×</button></div>}
    {notice && <div role="status" className="notice dismissible-message"><p>{notice}</p><button className="message-close" aria-label="Dismiss notification" onClick={()=>setNotice('')}>×</button></div>}
    {!ready && <p role="status">{storageError ? 'Library unavailable. Reload to try again.' : 'Opening your library…'}</p>}
    {['Collection', 'Settings'].includes(active) && <div className="resolve-controls"><button className="secondary" disabled={!ready || busy || (!library.stock.length && !library.decks.length && !library.lists.some(l => l.cards.length))} onClick={() => void loadDetails()}>Load artwork &amp; details</button>{resolving && <button className="secondary" onClick={() => resolveAbort.current?.abort()}>Cancel lookup</button>}{progress && <p role="status">{progress}</p>}{missing.length > 0 && <details><summary>{missing.length} printings could not be matched exactly</summary><p className="helper">Kept as imported. A printing may be missing, unavailable or unsupported; check its set, collector number, name and foil. Other artwork is kept. No editions were substituted.</p><ul>{missing.map(p => <li key={p}>{p}</li>)}</ul></details>}</div>}
    {active === 'Search' && <SearchPanel priceBook={book} decks={library.decks} preferredDeckId={searchDeckId} onPlan={async (card, quantity, foil, deckId) => { try { return await commit(addDeckLine(library, deckId, { name: card.name, set: card.set, collectorNumber: card.collectorNumber, scryfallId: card.id, foil }, quantity), 'Added to deck plan. Owned quantities are unchanged.') } catch (e) { setError((e as Error).message); return false } }} lists={library.lists} preferredListId={searchListId} disabled={!ready || busy} onCards={cards => { void cacheCards(cards) }} onAdd={async (card, quantity, foil, proxy, listId) => {
      try {
        const printing = { name: card.name, set: card.set, collectorNumber: card.collectorNumber, scryfallId: card.id, foil }
        const target = listId ? library.lists.find(l => l.id === listId) : null
        if (listId && !target) throw Error('This list no longer exists.')
        const next = target?.kind === 'unowned' ? addWanted(library, target.id, printing, quantity, proxy) : addCopies(library, printing, quantity, proxy, target?.id || null)
        return await commit(next, target?.kind === 'unowned' ? `Added ${quantity} wanted copies. Owned quantities are unchanged.` : `Added ${quantity} ${proxy ? 'proxy' : 'real'} copies to your collection.`)
      }
      catch (e) { setError(e instanceof Error ? e.message : 'Could not add copies.'); return false }
    }} />}
    {active === 'Lists' && <ListsPanel priceBook={book} library={library} catalog={catalog} disabled={!ready || busy} onChange={commit} onFindCards={listId => { setSearchListId(listId); onSearch?.() }} onOpenStock={(card, _element, ids) => selectStock(card, ids || library.stock.filter(c => c.listId === card.listId).map(c => c.id))} />}
    {active === 'Collection' && <>
      <div className="collection-summary"><div className="value-ring"><strong>{shortValueLabel(viewValue,book)}</strong><span>{countCards(viewCards)} cards</span></div><ValueDisplay label="Real collection value" value={viewValue} book={book} /><button className="secondary" disabled={!ready || !priceReady || busy || !library.stock.length} onClick={() => void updatePrices()}>Refresh prices</button></div>
      <div className="overview-options" role="group" aria-label="Collection overview">{(['General collection', 'All collection', 'Including proxies'] as Overview[]).map(name => <button key={name} aria-pressed={view === name} onClick={() => {setView(name);setShown(96)}}>{name}</button>)}</div>
      <p className="helper">{view === 'General collection' ? 'Real copies not assigned to a deck, including owned lists.' : view === 'All collection' ? 'All real copies, including those in decks.' : 'All real and proxy copies, including those in decks. Proxies never count toward value.'}</p>
      <label className="collection-filter">Search collection<input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Name, set, number or type" /></label>
      {!cards.length ? <div className="empty-state"><h2>No cards in this view</h2><p>Add cards from Search or import in Settings. Try clearing filters; proxies appear under Including proxies.</p></div> : <div className="inventory-groups">{collectionGroups.map(group=>{
        const visible=group.cards.filter(c=>displayedIds.has(c.id))
        return visible.length>0&&<section className="inventory-group" key={group.label||'all'} aria-label={group.label||'Collection cards'}>{group.label&&<h2>{group.label}<small>{group.quantity} cards</small></h2>}<div className="card-grid">{visible.map(card => <button className="mini-card" key={card.id} onClick={() => selectStock(card, cards.map(c => c.id))}><div className="card-thumbnail"><CardImage card={detailsFor(card)} name={card.name} />{card.proxy && <b className="proxy-badge">Proxy</b>}</div><strong>{card.quantity} × {card.name}</strong><UnitPrice printing={card} book={book} proxy={card.proxy} /><small>{card.set} #{card.collectorNumber}{card.foil ? ' · Foil' : ''}</small><small>{!detailsFor(card) && 'Unresolved · '}{card.deckId ? library.decks.find(d => d.id === card.deckId)?.name : card.listId ? library.lists.find(l => l.id === card.listId)?.name : 'General collection'}</small></button>)}</div></section>
      })}</div>}
      {viewCards.length>0&&<SortBar value={collectionView} onChange={value=>{setCollectionView(value);setShown(96)}} />}
      {collectionView.sort==='price'&&<p className="helper">Price sorts by the cached unit quote in {book.currency}; proxies use zero and unavailable prices stay last.</p>}
    </>}
    {active === 'Collection' && cards.length>shown && <button className="secondary" onClick={() => setShown(n=>n+96)}>Show next {Math.min(96,cards.length-shown)} cards ({shown} / {cards.length} shown)</button>}
    {active === 'Decks' && <DecksPanel priceBook={book} onRefreshPrices={id => void updatePrices(id)} library={library} disabled={!ready || busy} onRefresh={id => void loadDetails(id)} detailsFor={detailsFor} onChange={commit} onFindCards={id => { setSearchDeckId(id); setSearchListId(''); onSearch?.() }} onOpenStock={selectStock} />}
    {active === 'Settings' && <section className="data-settings">
      <section className="price-settings"><h2>Prices &amp; offline cache</h2><label>Price currency<select aria-label="Price currency" value={currency} disabled={!ready||!priceReady||busy} onChange={e=>void chooseCurrency(e.target.value as Currency)}><option value="EUR">EUR — Scryfall euro prices</option><option value="USD">USD — Scryfall dollar prices</option></select></label><p className="helper">Refresh skips printings checked within 24 hours, so interrupted downloads can resume. Refresh all prices checks everything again. Reference estimates for exact printings and finishes. Missing quotes stay unavailable; quotes older than 24 hours are marked stale. Proxies always contribute zero. Prices live only in this device’s cache and never enter backups or exchange files. No currency conversion, purchase costs or gain/loss history is inferred.</p><button className="primary" disabled={!ready||!priceReady||busy} onClick={()=>void updatePrices()}>Refresh prices</button><button className="secondary" disabled={!ready||!priceReady||busy} onClick={()=>void updatePrices(undefined,true)}>Refresh all prices</button><button className="secondary" disabled={!ready||!priceReady||busy||!priceRecords.length} onClick={async()=>{if(busyRef.current)return;busyRef.current=true;setBusy(true);try{await clearPrices();setPriceRecords([]);setPriceWarning('');setPriceRetryScope(undefined);setNotice('Downloaded prices cleared. Your library and artwork are unchanged.')}catch(e){setPriceWarning((e as Error).message)}finally{busyRef.current=false;setBusy(false)}}}>Clear downloaded prices</button><p className="helper">{priceRecords.length} printings in the price cache. Local edits and cached values work offline; refresh and Search need a connection. Only printing identifiers are sent to Scryfall. Export a JSON backup before moving devices or clearing website data.</p></section>
      <ImportExportPanel library={library} disabled={!ready || busy} onChange={commit} />
      <h2>Backup</h2><p className="helper">This library lives in this browser on this device. Export regular backups before clearing browser data or switching devices. JSON backups preserve quantities, foil, proxies, lists, and decklists. Prices are never included.</p>
      <button className="primary" disabled={!ready || busy} onClick={() => { try { download(writeBackup(library)); setNotice('Backup download started. Keep the file somewhere safe.') } catch { setError('Could not export backup.') } }}>Export backup</button>
      <label>Restore JSON backup<input type="file" accept=".json,application/json" disabled={!ready || busy} onChange={e => { void restoreFile(e.target.files?.[0]); e.target.value = '' }} /></label>
      {restore && <section className="import-review" aria-label="Restore review"><h3>Replace this device’s library?</h3><p>Current: {countCards(library.stock)} owned copies, {library.decks.length} decklists, {library.lists.length} lists. Backup: {countCards(restore.stock)} owned copies (including {countCards(restore.stock.filter(c => c.proxy))} proxies), {restore.decks.length} decklists, {restore.lists.length} lists.</p><p>Export your current backup first. Restore replaces rather than merges.</p><button className="primary" disabled={busy || !ready} onClick={async () => { if (await commit(restore, 'Backup restored on this device.')) { setRestore(null); setSelected(null) } }}>Replace library with backup</button><button className="secondary" disabled={busy} onClick={() => setRestore(null)}>Cancel restore</button></section>}
    </section>}
    <CardPreview items={previewStock.map(c => ({ key: c.id, name: c.name, card: detailsFor(c) }))} selectedKey={selected?.id || null} onSelect={id => { const card = library.stock.find(c => c.id === id); if (card) selectStock(card) }} onClose={() => { setSelected(null); setError('') }} busy={busy}>
      {selected && <><h2 id="card-detail-title">{selected.quantity} × {selected.name}{selected.proxy && <small className="preview-proxy">Proxy</small>}</h2><UnitPrice printing={selected} book={book} proxy={selected.proxy} /><ValueDisplay label="Real stack value" value={stockValue([selected],book)} book={book} /><p>{selected.set} #{selected.collectorNumber}{selected.foil ? ' · Foil' : ''} · {selected.quantity} copies</p><div className="stock-edit-row"><label>Copies to change<input type="number" min="1" max={selected.quantity} value={quantity} disabled={busy} onChange={e => { setQuantity(Number(e.target.value)); setConfirmRemove(false) }} /></label><label className="proxy-toggle"><input type="checkbox" role="switch" checked={proxy} disabled={busy} onChange={e => changeProxy(e.target.checked)} />Proxy</label></div><p className="helper">Proxies are excluded from real totals and value.</p>{error && <p role="alert" className="error-message">{error}</p>}<button className="primary" disabled={busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity} onClick={async () => { try { if (await commit(setProxy(library, selected.id, quantity, proxy), 'Card copies updated.')) setSelected(null) } catch (e) { setError(e instanceof Error ? e.message : 'Save failed.') } }}>Save card</button><section className="deck-binding">{selected.deckId ? <><p>Bound to {library.decks.find(d => d.id === selected.deckId)?.name}</p><button className="secondary" disabled={busy || quantity < 1 || quantity > selected.quantity || !Number.isSafeInteger(quantity) || proxy !== selected.proxy} onClick={async () => { try { if (await commit(releaseCopies(library, selected.id, quantity), 'Copies released to General collection. Deck plan is unchanged.')) setSelected(null) } catch (e) { setError((e as Error).message) } }}>Release to General collection</button></> : <><label>Bind to deck<select value={bindTarget} onChange={e => setBindTarget(e.target.value)}><option value="">Choose a deck</option>{library.decks.map(d => <option value={d.id} key={d.id}>{d.name}</option>)}</select></label><button className="primary" disabled={busy || !bindTarget || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity || proxy !== selected.proxy} onClick={async () => { try { if (await commit(bindCopies(library, selected.id, quantity, bindTarget), 'Copies bound to deck. Total ownership is unchanged.')) setSelected(null) } catch (e) { setError((e as Error).message) } }}>Bind existing copies</button><p className="helper">Moves selected copies out of General collection and their owned list. All collection keeps counting real copies once. Save Proxy changes first.</p></>}</section><details><summary>More card actions</summary>{detailsFor(selected) && <p className="oracle-text">{detailsFor(selected)!.text}</p>}{selected.deckId === null && <section className="move-copies"><label>Move copies to<select aria-label="Move copies to" value={moveTarget} disabled={busy} onChange={e => setMoveTarget(e.target.value)}><option value="">General collection — no list</option>{library.lists.filter(l => l.kind === 'owned').map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label><p className="helper">Moves the chosen number of existing copies; total ownership is unchanged. Owned lists remain part of General collection. Save Proxy changes first.</p><button className="secondary" disabled={busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity || proxy !== selected.proxy || moveTarget === (selected.listId || '')} onClick={async () => { try { if (await commit(moveCopiesToList(library, selected.id, quantity, moveTarget || null), 'Copies moved. Total ownership is unchanged.')) setSelected(null) } catch (e) { setError(e instanceof Error ? e.message : 'Could not move copies.') } }}>Move copies</button></section>}<button className="secondary" disabled={busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity} onClick={() => setConfirmRemove(true)}>Remove copies…</button>{confirmRemove && <div className="remove-review"><p>Remove {quantity} owned copies from your library? This does not change imported decklists.</p><button className="primary" disabled={busy} onClick={async () => { try { if (await commit(removeCopies(library, selected.id, quantity), 'Copies removed from your collection.')) setSelected(null) } catch (e) { setError(e instanceof Error ? e.message : 'Could not remove copies.') } }}>Confirm removal</button><button className="secondary" disabled={busy} onClick={() => setConfirmRemove(false)}>Keep copies</button></div>}<button className="secondary" disabled={busy} onClick={() => { setSelected(null); setError('') }}>Close</button></details></>}
    </CardPreview>
  </div>
}
