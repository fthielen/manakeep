import { useMemo, useRef, useState } from 'react'
import { countCards, type Library } from './data'
import { applyTransfer, exportCsv, exportRows, exportText, importCounts, prepareImport, transferSignature, type ImportTarget, MAX_TRANSFER_BYTES } from './transfer'
import { downloadFile } from './download'
import { createDeck } from './decks'
export default function ImportExportPanel({ library, disabled, onChange, deckOnly = false, initialDeckId = '', onDeckSaved }: { deckOnly?: boolean; initialDeckId?: string; onDeckSaved?: (id: string) => void; library: Library; disabled: boolean; onChange: (next: Library, message: string) => Promise<boolean> }) {
  const [text, setText] = useState('')
  const [format, setFormat] = useState<'auto'|'csv'|'txt'>('auto')
  const [destination, setDestination] = useState(deckOnly ? 'deck' : 'collection')
  const [deckId, setDeckId] = useState(initialDeckId)
  const [deckName, setDeckName] = useState('')
  const [review, setReview] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [scope, setScope] = useState('general')
  const [exportFormat, setExportFormat] = useState<'csv'|'txt'>('csv')
  const [includeProxies, setIncludeProxies] = useState(false)
  const [exportReview, setExportReview] = useState(false)
  const fileVersion = useRef(0)
  const target: ImportTarget = destination === 'deck' ? {kind:'deck',name:deckId ? library.decks.find(d => d.id === deckId)?.name || '' : deckName, ...(deckId ? {id:deckId} : {})} : destination.startsWith('list:') ? {kind:'list',id:destination.slice(5)} : {kind:'locations'}
  const draft = useMemo(() => prepareImport(text,format,target,library), [text,format,destination,deckName,deckId,library])
  const counts = importCounts(draft), duplicate = library.imports.includes(transferSignature(draft))
  const exportResult = useMemo(() => {
    try {
      const rows = exportRows(library,scope,includeProxies)
      if (!rows.length) return { text:'',rows,error:'No cards in this export scope.' }
      if (scope.startsWith('deck:') && exportFormat === 'csv') return {text:'',rows,error:'Choose TXT for a decklist. CSV exports inventory and wanted lists.'}
      const output=exportFormat==='csv'?exportCsv(rows):exportText(rows)
      if(rows.length>50000||new TextEncoder().encode(output).byteLength>MAX_TRANSFER_BYTES)return {text:'',rows,error:'This export exceeds the 2 MB / 50,000-entry import limit. Export smaller scopes or use JSON backup.'}
      return {text:output,rows,error:''}
    } catch (e) { return {text:'',rows:[],error:(e as Error).message} }
  }, [library,scope,exportFormat,includeProxies])
  function invalidate() { setReview(false); setError(''); setNotice('') }
  async function file(file: File | undefined) {
    if (!file) return
    const version = ++fileVersion.current; invalidate(); setText('')
    if (file.size > MAX_TRANSFER_BYTES) { setError('Import file is too large (maximum 2 MB).'); return }
    try {
      const content = await file.text()
      if (version !== fileVersion.current) return
      setText(content); setFormat(file.name.toLowerCase().endsWith('.csv')?'csv':'auto')
    } catch { if (version===fileVersion.current) setError('Could not read the file.') }
  }
  return <section className="transfer-panel">
    <h2>{deckOnly ? initialDeckId ? 'Import into this deck' : 'Create or import a deck' : 'Import cards'}</h2><p className="helper">Import ManaBox CSV, printing-specific TXT or Archidekt TXT. Review before adding. Everything is processed on this device.</p>
    {error && <p role="alert" className="error-message">{error}</p>}{notice && <p role="status" className="notice">{notice}</p>}
    <label>Import format<select aria-label="Import format" value={format} disabled={disabled} onChange={e=>{fileVersion.current++;setFormat(e.target.value as typeof format);invalidate()}}><option value="auto">Detect TXT or CSV</option><option value="csv">ManaBox CSV</option><option value="txt">TXT — ManaBox / Archidekt</option></select></label>
    {!deckOnly && <label>Import into<select aria-label="Import into" value={destination} disabled={disabled} onChange={e=>{setDestination(e.target.value);invalidate()}}><option value="collection">General collection / CSV locations</option><option value="deck">Decklist (no owned copies added)</option>{library.lists.map(l=><option value={`list:${l.id}`} key={l.id}>{l.name} — {l.kind==='owned'?'owned copies':'wanted copies'}</option>)}</select></label>}
    {destination==='deck' && !initialDeckId && <label>Deck destination<select aria-label="Deck destination" value={deckId} disabled={disabled} onChange={e => { setDeckId(e.target.value); invalidate() }}><option value="">Create new deck</option>{library.decks.map(d => <option key={d.id} value={d.id}>{d.name} — add to existing plan</option>)}</select></label>}
    {destination==='deck' && !deckId && <label>{deckOnly ? 'New deck name' : 'Deck name'}<input value={deckName} maxLength={300} disabled={disabled} onChange={e=>{setDeckName(e.target.value);invalidate()}} /></label>}
    {deckOnly && !deckId && <button className="secondary" disabled={disabled || !deckName.trim() || !!text.trim()} onClick={async () => {
      try { const next = createDeck(library, deckName); if (await onChange(next, 'Deck created.')) { setDeckName(''); onDeckSaved?.(next.decks[next.decks.length - 1].id) } } catch (e) { setError((e as Error).message) }
    }}>Create deck</button>}
    {destination==='deck' && <p className="helper">{deckId ? 'Adds to this existing deck plan; no second deck is created.' : 'Enter a name to create an empty deck or upload/paste a decklist.'} Imports add planned quantities. No owned copies are added or moved.</p>}
    <label>Choose TXT or CSV file<input type="file" accept=".txt,.csv,text/plain,text/csv" disabled={disabled} onChange={e=>{void file(e.target.files?.[0]);e.target.value=''}} /></label>
    <label>Or paste export<textarea value={text} disabled={disabled} placeholder="2 Example Card (SET) 123" onChange={e=>{fileVersion.current++;setText(e.target.value);invalidate()}} /></label>
    <button className="primary" disabled={disabled||!text.trim()} onClick={()=>{setReview(true);setError('');setNotice('')}}>Review import</button>
    {review&&<section className="import-review" aria-label="Import review"><h3>Review import · {draft.format.toUpperCase()}</h3>
      <p>{draft.rows.length} printing entries · {countCards(draft.rows)} copies</p><p>{counts.owned} owned copies ({counts.proxy} proxies; {counts.deckBound} deck-bound) · {counts.wanted} wanted copies · {counts.planned} decklist copies</p>
      {draft.errors.slice(0,100).map((message,i)=><p className="error-message" key={i}>{message}</p>)}{draft.errors.length>100&&<p>{draft.errors.length-100} additional errors. Fix the file before importing.</p>}
      {draft.warnings.map((message,i)=><p className="helper" key={i}>{message}</p>)}
      {!!draft.excluded?.length&&<details className="excluded-import"><summary>{countCards(draft.excluded.map(e=>e.card))} excluded copies — review outside-deck entries</summary><p className="helper">These entries are not saved to the deck or library. Keep the original export if you want to retain its Maybeboard or custom categories.</p><ul className="review-lines">{draft.excluded.slice(0,250).map(e=><li key={e.line}>Line {e.line}: {e.card.quantity} × {e.card.name} ({e.card.set}) {e.card.collectorNumber}{e.card.foil?' · Foil':''} · {e.reason}</li>)}</ul>{draft.excluded.length>250&&<p>Showing the first 250 excluded entries; all exclusions were counted.</p>}</details>}
      {duplicate&&<p className="error-message">This export has already been imported. Duplicate import is blocked.</p>}
      <ul className="review-lines">{draft.rows.slice(0,250).map((r,i)=><li key={i}>{r.quantity} × {r.name} ({r.set}) {r.collectorNumber}{r.foil?' · Foil':''}{r.proxy?' · Proxy':''}{r.commander?' · Commander':''} · {r.kind==='general'?'General collection':`${r.group} (${r.kind})`}</li>)}</ul>{draft.rows.length>250&&<p className="helper">Showing the first 250 entries. All {draft.rows.length} entries were validated.</p>}
      <p className="helper">Imports add copies; they do not replace or reconcile existing inventory. Overlapping exports can duplicate physical cards. CSV locations create new named lists/decks; choose an existing list above to append there. Binder Type “Deck” records owned deck-bound copies; a plain Decklist adds no ownership.</p>
      <button className="primary" disabled={disabled||duplicate||draft.errors.length>0||!draft.rows.length} onClick={async()=>{
        setError('');setNotice('')
        try{const next=applyTransfer(library,draft);if(await onChange(next,'Import saved on this device.')){setText('');setReview(false);setDeckName('');if(destination==='deck')onDeckSaved?.(deckId || next.decks[next.decks.length-1].id)}}catch(e){setError((e as Error).message)}
      }}>{destination==='deck'?'Save decklist':counts.owned>0&&counts.wanted>0?'Import owned and wanted copies':counts.owned>0?`Add ${counts.owned} owned copies`:counts.wanted>0?`Add ${counts.wanted} wanted copies`:'Import cards'}</button>
    </section>}
    {!deckOnly && <><h2>Export cards</h2><p className="helper">CSV preserves supported printing, proxy and location details. TXT is a card/deck list. Use JSON Backup below for a complete restore.</p>
    <label>Export scope<select aria-label="Export scope" value={scope} disabled={disabled} onChange={e=>{const value=e.target.value;setScope(value);setExportReview(false);if(value.startsWith('deck:'))setExportFormat('txt');if(value==='all')setExportFormat('csv')}}><option value="general">General collection</option><option value="owned">All owned collection (including decks)</option><option value="all">Owned collection and wanted lists</option>{library.lists.map(l=><option key={l.id} value={`list:${l.id}`}>{l.name} — {l.kind} list</option>)}{library.decks.map(d=><option key={d.id} value={`deck:${d.id}`}>{d.name} — decklist</option>)}</select></label>
    <label>Export format<select aria-label="Export format" value={exportFormat} disabled={disabled} onChange={e=>{setExportFormat(e.target.value as 'csv'|'txt');setExportReview(false)}}><option value="csv" disabled={scope.startsWith('deck:')}>ManaBox-style CSV</option><option value="txt" disabled={scope==='all'}>TXT — ManaBox / Archidekt</option></select></label>
    {!scope.startsWith('deck:')&&<label className="proxy-toggle"><input type="checkbox" checked={includeProxies} disabled={disabled} onChange={e=>{setIncludeProxies(e.target.checked);setExportReview(false)}} />Include proxy copies in export</label>}
    <button className="secondary" disabled={disabled} onClick={()=>{setExportReview(true);setNotice('')}}>Review export</button>
    {exportReview&&<section className="import-review" aria-label="Export review"><h3>Review export</h3>
      {exportResult.error?<p className="error-message">{exportResult.error}</p>:<><p>{countCards(exportResult.rows)} copies · {exportResult.rows.length} entries · {exportFormat.toUpperCase()}</p>
      {exportFormat==='txt'?<p className="helper">TXT omits Scryfall IDs, locations and proxy flags. Proxy copies cannot be exported as real cards. Import wanted TXT into an unowned list. Deck TXT preserves Commander and foil markers and represents a plan, not owned inventory.</p>:<p className="helper">CSV includes proxy flags, exact printing IDs and binder/list/deck locations. Empty lists, independent deck plans, import history and unsupported ManaBox properties require JSON backup. ManaKeep Group ID and Commander are extension columns; other apps may ignore them.</p>}
      <pre className="export-preview">{exportResult.text.slice(0,6000)}{exportResult.text.length>6000?'\n…preview truncated; the download contains every row.':''}</pre></>}
      <button className="primary" disabled={disabled||!!exportResult.error||!exportResult.text} onClick={()=>{downloadFile(exportResult.text,`manakeep-cards-${new Date().toISOString().slice(0,10)}.${exportFormat}`,exportFormat==='csv'?'text/csv;charset=utf-8':'text/plain;charset=utf-8');setNotice('Export download started. Keep your collection files private.')}}>Download {exportFormat.toUpperCase()}</button>
    </section>}</>}
  </section>
}
