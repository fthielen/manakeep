import { useEffect, useMemo, useRef, useState } from 'react'
import { addCopies, removeCopies, applyImport, countCards, emptyLibrary, importSignature, overview, parseText, readBackup, setProxy, writeBackup, type Library, type Overview, type Printing, type Stock } from './data'
import { loadLibrary, saveLibrary } from './storage'
import { loadCatalog, saveCatalog } from './catalog'
import { type CardInfo } from './scryfall'
import { resolvePrintings } from './resolve'
import CardImage from './CardImage'
import SearchPanel from './SearchPanel'
import ListsPanel from './ListsPanel'
import { addWanted, moveCopiesToList } from './lists'
import { findCardDetails, indexCardDetails } from './card-details'

function download(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url; link.download = `manakeep-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export default function LibraryPanel({ active, onSearch }: { active: string; onSearch?: () => void }) {
  const [searchListId, setSearchListId] = useState('')
  const [moveTarget, setMoveTarget] = useState('')
  const [catalog, setCatalog] = useState<Record<string, CardInfo>>({})
  const cardIndex = useMemo(() => indexCardDetails(Object.values(catalog)), [catalog])
  const detailsFor = (printing: Printing) => findCardDetails(printing, cardIndex)
  const [cacheWarning, setCacheWarning] = useState('')
  const [filter, setFilter] = useState('')
  const [resolving, setResolving] = useState(false)
  const [progress, setProgress] = useState('')
  const [missing, setMissing] = useState<string[]>([])
  const [ownedFace, setOwnedFace] = useState(0)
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
  const [text, setText] = useState('')
  const [destination, setDestination] = useState<'collection' | 'deck'>('collection')
  const [deckName, setDeckName] = useState('')
  const [review, setReview] = useState(false)
  const [restore, setRestore] = useState<Library | null>(null)
  const [openDeck, setOpenDeck] = useState<string | null>(null)
  const detailRef = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const fileVersion = useRef(0)
  useEffect(() => {
    let mounted = true
    loadLibrary().then(data => { if (mounted) { setLibrary(data); setReady(true) } }).catch(e => { if (mounted) setStorageError(e.message) })
    loadCatalog().then(data => { if (mounted) setCatalog(current => ({ ...data, ...current })) }).catch(() => { if (mounted) setCacheWarning('Card cache unavailable. Your library is safe; artwork may need to be loaded again.') })
    return () => { mounted = false; resolveAbort.current?.abort() }
  }, [])
  useEffect(() => { setSelected(null); setOpenDeck(null); setError(''); setNotice(''); if (active !== 'Search') setSearchListId('') }, [active])
  useEffect(() => {
    if (selected) detailRef.current?.showModal()
    else { if (detailRef.current?.open) detailRef.current.close(); opener.current?.focus() }
  }, [selected])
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
  async function loadDetails() {
    if (!ready || busyRef.current) return
    busyRef.current = true; setBusy(true); setResolving(true); setError(''); setNotice(''); setMissing([])
    resolveAbort.current = new AbortController()
    const signal = resolveAbort.current.signal
    setProgress('Looking up exact printings…')
    try {
      const result = await resolvePrintings(library, catalog, signal, (done, total) => setProgress(`Looked up ${done} of ${total} remaining printings…`), cacheCards)
      signal.throwIfAborted()
      const saved = await saveLibrary(result.library, library.revision)
      setLibrary(saved)
      setMissing([...new Set(result.missing.map(p => `${p.name} (${p.set}) ${p.collectorNumber}${p.foil ? ' · Foil' : ''}`))])
      setNotice('Card details saved. Quantities, locations and proxy settings are unchanged.')
    } catch (e) { if (signal.aborted) setNotice('Lookup cancelled. Downloaded card details are kept; retry to continue. Owned quantities are unchanged.'); else setError(`${e instanceof Error ? e.message : 'Could not load card details.'} Downloaded card details are kept; retry to continue.`) }
    finally { busyRef.current = false; setBusy(false); setResolving(false); setProgress('') }
  }
  async function file(file: File | undefined, backup: boolean) {
    if (!file) return
    const version = ++fileVersion.current
    setError(''); setNotice('')
    if (backup) setRestore(null)
    else setReview(false)
    if (file.size > (backup ? 20000000 : 2000000)) { setError('File is too large. TXT limit: 2 MB; backup limit: 20 MB.'); return }
    try {
      const content = await file.text()
      if (version !== fileVersion.current) return
      if (backup) setRestore(readBackup(content))
      else { setText(content); setReview(false) }
    } catch (e) { if (version === fileVersion.current) setError(e instanceof Error ? e.message : 'Could not read the file.') }
  }
  const parsed = parseText(text)
  const duplicate = library.imports.includes(importSignature(parsed.cards, destination, deckName))
  const viewCards = overview(library.stock, view)
  const cards = viewCards.filter(card => `${card.name} ${card.set} ${card.collectorNumber} ${detailsFor(card)?.type || ''}`.toLowerCase().includes(filter.toLowerCase().trim()))
  const deck = library.decks.find(d => d.id === openDeck)
  if (!['Collection', 'Decks', 'Settings', 'Search', 'Lists'].includes(active)) return null
  return <div className="library-panel">
    {cacheWarning && <p role="status" className="helper">{cacheWarning}</p>}
    {storageError && <p role="alert" className="error-message">{storageError}</p>}
    {error && <p role="alert" className="error-message">{error}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    {!ready && <p role="status">{storageError ? 'Library unavailable. Reload to try again.' : 'Opening your library…'}</p>}
    {['Collection', 'Settings'].includes(active) && <div className="resolve-controls"><button className="secondary" disabled={!ready || busy || (!library.stock.length && !library.decks.length && !library.lists.some(l => l.cards.length))} onClick={() => void loadDetails()}>Load artwork &amp; details</button>{resolving && <button className="secondary" onClick={() => resolveAbort.current?.abort()}>Cancel lookup</button>}{progress && <p role="status">{progress}</p>}{missing.length > 0 && <details><summary>{missing.length} printings could not be matched exactly</summary><p className="helper">Kept as imported. A printing may be missing, unavailable or unsupported; check its set, collector number, name and foil. Other artwork is kept. No editions were substituted.</p><ul>{missing.map(p => <li key={p}>{p}</li>)}</ul></details>}</div>}
    {active === 'Search' && <SearchPanel lists={library.lists} preferredListId={searchListId} disabled={!ready || busy} onCards={cards => { void cacheCards(cards) }} onAdd={async (card, quantity, foil, proxy, listId) => {
      try {
        const printing = { name: card.name, set: card.set, collectorNumber: card.collectorNumber, scryfallId: card.id, foil }
        const target = listId ? library.lists.find(l => l.id === listId) : null
        if (listId && !target) throw Error('This list no longer exists.')
        const next = target?.kind === 'unowned' ? addWanted(library, target.id, printing, quantity, proxy) : addCopies(library, printing, quantity, proxy, target?.id || null)
        return await commit(next, target?.kind === 'unowned' ? `Added ${quantity} wanted copies. Owned quantities are unchanged.` : `Added ${quantity} ${proxy ? 'proxy' : 'real'} copies to your collection.`)
      }
      catch (e) { setError(e instanceof Error ? e.message : 'Could not add copies.'); return false }
    }} />}
    {active === 'Lists' && <ListsPanel library={library} catalog={catalog} disabled={!ready || busy} onChange={commit} onFindCards={listId => { setSearchListId(listId); onSearch?.() }} onOpenStock={(card, element) => { opener.current = element; setSelected(card); changeProxy(card.proxy); setQuantity(card.quantity); setConfirmRemove(false); setOwnedFace(0); setMoveTarget(card.listId || '') }} />}
    {active === 'Collection' && <>
      <div className="collection-summary"><div className="value-ring"><strong>—</strong><span>{countCards(viewCards)} cards</span></div><small>Prices arrive in a later stage</small></div>
      <div className="overview-options" role="group" aria-label="Collection overview">{(['General collection', 'All collection', 'Including proxies'] as Overview[]).map(name => <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>{name}</button>)}</div>
      <p className="helper">{view === 'General collection' ? 'Real copies not assigned to a deck, including owned lists.' : view === 'All collection' ? 'All real copies, including those in decks.' : 'All real and proxy copies, including those in decks. Proxies never count toward value.'}</p>
      <label className="collection-filter">Search collection<input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Name, set, number or type" /></label>
      {!cards.length ? <div className="empty-state"><h2>No cards in this view</h2><p>Add cards from Search or import in Settings. Try clearing filters; proxies appear under Including proxies.</p></div> : <div className="card-grid">{cards.map(card => <button className="mini-card" key={card.id} onClick={event => { opener.current = event.currentTarget; setSelected(card); changeProxy(card.proxy); setQuantity(card.quantity); setConfirmRemove(false); setOwnedFace(0); setMoveTarget(card.listId || '') }}><div className="card-thumbnail"><CardImage card={detailsFor(card)} name={card.name} />{card.proxy && <b className="proxy-badge">Proxy</b>}</div><strong>{card.quantity} × {card.name}</strong><small>{card.set} #{card.collectorNumber}{card.foil ? ' · Foil' : ''}</small><small>{!detailsFor(card) && 'Unresolved · '}{card.deckId ? library.decks.find(d => d.id === card.deckId)?.name : card.listId ? library.lists.find(l => l.id === card.listId)?.name : 'General collection'}</small></button>)}</div>}
    </>}
    {active === 'Decks' && <>
      {deck ? <><button className="secondary" onClick={() => setOpenDeck(null)}>← All decks</button><h2>{deck.name}</h2><p className="helper">Imported decklist · {countCards(deck.cards)} cards. This is a plan, not an ownership record. Assigning owned cards arrives in the deck stage.</p><ul className="deck-lines">{deck.cards.map((card, i) => <li key={i}><div className="deck-line-image"><CardImage card={detailsFor(card)} name={card.name} /></div><strong>{card.quantity} × {card.name}</strong><span>{card.set} #{card.collectorNumber}{card.foil ? ' · Foil' : ''}{card.commander ? ' · Commander' : ''}</span></li>)}</ul></> : <><p className="helper">Import decklists in Settings. They won’t add owned copies or remove cards from your collection.</p>{library.decks.length ? <div className="deck-grid">{library.decks.map((d, i) => <button key={d.id} className={`deck-tile tile-${i % 6}`} onClick={() => setOpenDeck(d.id)}><CardImage card={(d.cards.find(c => c.commander) || d.cards[0]) ? detailsFor((d.cards.find(c => c.commander) || d.cards[0])!) : undefined} name={d.name} art /><div className="deck-caption"><strong>{d.name}</strong><span>{countCards(d.cards)} cards · Decklist</span></div></button>)}</div> : <div className="empty-state"><h2>No decks yet</h2><p>Import a decklist in Settings to get started.</p></div>}</>}
    </>}
    {active === 'Settings' && <section className="data-settings">
      <h2>Import cards</h2><p className="helper">Import your general collection or a decklist. Nothing is sent to GitHub. TXT copies default to real cards; change Proxy on a card afterwards.</p>
      <label>Import into<select aria-label="Import into" value={destination} disabled={busy} onChange={e => { setDestination(e.target.value as 'collection' | 'deck'); setReview(false) }}><option value="collection">General collection (add owned copies)</option><option value="deck">Decklist (no owned copies added)</option></select></label>
      {destination === 'deck' && <label>Deck name<input value={deckName} maxLength={300} onChange={e => { setDeckName(e.target.value); setReview(false) }} /></label>}
      <label>Choose TXT file<input type="file" accept=".txt,text/plain" disabled={busy} onChange={e => { void file(e.target.files?.[0], false); e.target.value = '' }} /></label>
      <label>Or paste export<textarea value={text} maxLength={2000000} placeholder="2 Example Card (SET) 123" onChange={e => { setText(e.target.value); setReview(false) }} /></label>
      <button className="primary" disabled={!ready || busy || !text.trim()} onClick={() => { setReview(true); setError(''); setNotice('') }}>Review import</button>
      {review && <section className="import-review" aria-label="Import review"><h3>Review import</h3><p>{parsed.cards.length} printing entries · {countCards(parsed.cards)} copies · {destination === 'collection' ? 'add to General collection as real cards' : 'save as an unowned decklist'}</p>{parsed.errors.map((message, i) => <p className="error-message" key={i}>{message}</p>)}{destination === 'collection' && parsed.cards.some(c => c.commander) && <p className="error-message">Commander section detected. Choose Decklist to avoid adding uncertain owned copies.</p>}{duplicate && <p className="error-message">This export has already been imported. Duplicate import is blocked.</p>}<ul className="review-lines">{parsed.cards.map((card, i) => <li key={i}>{card.quantity} × {card.name} ({card.set}) {card.collectorNumber}{card.foil ? ' · Foil' : ''}{card.commander ? ' · Commander' : ''}</li>)}</ul><p className="helper">Overlapping exports can include the same physical cards. Import only disjoint collection exports. Decklists never establish ownership.</p><button className="primary" disabled={!ready || busy || duplicate || parsed.errors.length > 0 || !parsed.cards.length || (destination === 'deck' && !deckName.trim()) || (destination === 'collection' && parsed.cards.some(c => c.commander))} onClick={async () => { try { if (await commit(applyImport(library, parsed.cards, destination, deckName), 'Import saved on this device.')) { setText(''); setReview(false); setDeckName('') } } catch (e) { setError(e instanceof Error ? e.message : 'Import failed.') } }}>{destination === 'collection' ? `Add ${countCards(parsed.cards)} owned copies` : 'Save decklist'}</button></section>}
      <h2>Backup</h2><p className="helper">This library lives in this browser on this device. Export regular backups before clearing browser data or switching devices. JSON backups preserve quantities, foil, proxies, lists, and decklists. Prices are never included.</p>
      <button className="primary" disabled={!ready || busy} onClick={() => { try { download(writeBackup(library)); setNotice('Backup download started. Keep the file somewhere safe.') } catch { setError('Could not export backup.') } }}>Export backup</button>
      <label>Restore JSON backup<input type="file" accept=".json,application/json" disabled={!ready || busy} onChange={e => { void file(e.target.files?.[0], true); e.target.value = '' }} /></label>
      {restore && <section className="import-review" aria-label="Restore review"><h3>Replace this device’s library?</h3><p>Current: {countCards(library.stock)} owned copies, {library.decks.length} decklists, {library.lists.length} lists. Backup: {countCards(restore.stock)} owned copies (including {countCards(restore.stock.filter(c => c.proxy))} proxies), {restore.decks.length} decklists, {restore.lists.length} lists.</p><p>Export your current backup first. Restore replaces rather than merges.</p><button className="primary" disabled={busy || !ready} onClick={async () => { if (await commit(restore, 'Backup restored on this device.')) { setRestore(null); setSelected(null) } }}>Replace library with backup</button><button className="secondary" disabled={busy} onClick={() => setRestore(null)}>Cancel restore</button></section>}
    </section>}
    <dialog ref={detailRef} onCancel={e => { e.preventDefault(); if (!busy) setSelected(null) }} aria-labelledby="card-detail-title">
      {selected && <><h2 id="card-detail-title">{selected.name}</h2><div className="detail-image"><CardImage card={detailsFor(selected)} name={selected.name} face={ownedFace} /></div>{(detailsFor(selected)?.faces.length || 0) > 1 && <button className="secondary" onClick={() => setOwnedFace((ownedFace + 1) % detailsFor(selected)!.faces.length)}>Show other face</button>}{detailsFor(selected) && <><p>{detailsFor(selected)!.type}</p><p className="oracle-text">{detailsFor(selected)!.text}</p></>}<p>{selected.set} #{selected.collectorNumber}{selected.foil ? ' · Foil' : ''} · {selected.quantity} copies</p><label>Copies to change<input type="number" min="1" max={selected.quantity} value={quantity} disabled={busy} onChange={e => { setQuantity(Number(e.target.value)); setConfirmRemove(false) }} /></label><label className="proxy-toggle"><input type="checkbox" role="switch" checked={proxy} disabled={busy} onChange={e => changeProxy(e.target.checked)} />Proxy</label><p className="helper">Proxy copies appear only in Including proxies and never contribute to value. You can change some copies while keeping others real.</p>{error && <p role="alert" className="error-message">{error}</p>}<button className="primary" disabled={busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity} onClick={async () => { try { if (await commit(setProxy(library, selected.id, quantity, proxy), 'Card copies updated.')) setSelected(null) } catch (e) { setError(e instanceof Error ? e.message : 'Save failed.') } }}>Save card</button>{selected.deckId === null && <section className="move-copies"><label>Move copies to<select aria-label="Move copies to" value={moveTarget} disabled={busy} onChange={e => setMoveTarget(e.target.value)}><option value="">General collection — no list</option>{library.lists.filter(l => l.kind === 'owned').map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label><p className="helper">Moves the chosen number of existing copies; total ownership is unchanged. Owned lists remain part of General collection. Save Proxy changes first.</p><button className="secondary" disabled={busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity || proxy !== selected.proxy || moveTarget === (selected.listId || '')} onClick={async () => { try { if (await commit(moveCopiesToList(library, selected.id, quantity, moveTarget || null), 'Copies moved. Total ownership is unchanged.')) setSelected(null) } catch (e) { setError(e instanceof Error ? e.message : 'Could not move copies.') } }}>Move copies</button></section>}<button className="secondary" disabled={busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.quantity} onClick={() => setConfirmRemove(true)}>Remove copies…</button>{confirmRemove && <div className="remove-review"><p>Remove {quantity} owned copies from your library? This does not change imported decklists.</p><button className="primary" disabled={busy} onClick={async () => { try { if (await commit(removeCopies(library, selected.id, quantity), 'Copies removed from your collection.')) setSelected(null) } catch (e) { setError(e instanceof Error ? e.message : 'Could not remove copies.') } }}>Confirm removal</button><button className="secondary" disabled={busy} onClick={() => setConfirmRemove(false)}>Keep copies</button></div>}<button className="secondary" disabled={busy} onClick={() => { setSelected(null); setError('') }}>Close</button></>}
    </dialog>
  </div>
}
