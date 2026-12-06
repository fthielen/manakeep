import { countCards, importSignature, parseText, printingKey, validateLibrary, type ExcludedTextCard, type DeckLine, type Library, type Printing, type Stock } from './data'

export const MAX_TRANSFER_BYTES = 2000000
export type TransferKind = 'general' | 'owned' | 'unowned' | 'deck' | 'decklist'
export interface TransferRow extends Printing { quantity: number; proxy: boolean; commander: boolean; kind: TransferKind; group: string; groupKey: string; targetId?: string }
export interface ImportDraft { format: 'txt' | 'csv'; rows: TransferRow[]; errors: string[]; warnings: string[]; excluded?:ExcludedTextCard[] }
export type ImportTarget = { kind: 'locations' } | { kind: 'deck'; name: string; id?: string } | { kind: 'list'; id: string }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const headerKey = (s: string) => s.trim().toLowerCase().replace(/[\s_/-]+/g, '')
const aliases: Record<string, string> = {
  name:'name',cardname:'name',setcode:'set',editioncode:'set',setname:'setName',collectornumber:'number',cardnumber:'number',number:'number',
  quantity:'quantity',qty:'quantity',count:'quantity',foil:'foil',finish:'foil',proxy:'proxy',isproxy:'proxy',scryfallid:'scryfallId',
  bindername:'group',listname:'group',bindertype:'kind',listtype:'kind',commander:'commander',iscommander:'commander',manakeepgroupid:'groupKey',language:'language',board:'board',section:'board',
}
function boolean(value: string) {
  if (['', 'false','no','0'].includes(value.trim().toLowerCase())) return false
  if (['true','yes','1'].includes(value.trim().toLowerCase())) return true
  throw Error('expected true/false, yes/no or 1/0')
}
// CSV state machine: quoted commas, escaped quotes, CRLF/BOM and quoted newlines.
export function readCsv(text: string): { cells: string[]; line: number }[] {
  text = text.replace(/^\uFEFF/, '')
  const first = text.split(/\r\n|\n|\r/).find(line=>line.trim()) || ''
  const separators = [',',';','\t']
  const delimiter = separators.reduce((best, candidate) => first.split(candidate).length > first.split(best).length ? candidate : best, ',')
  const records: { cells: string[]; line: number }[] = []
  let fields: string[] = [], field = '', quoted = false, closed = false, line = 1, start = 1
  const endField = () => { fields.push(field); field = ''; closed = false }
  const endRow = () => { endField(); if (fields.some(c => c.trim())) records.push({ cells: fields, line: start }); fields = [] }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') { if (text[i+1] === '"') { field += '"'; i++ } else { quoted = false; closed = true } }
      else { field += c; if (c === '\n' || (c === '\r' && text[i+1] !== '\n')) line++ }
      continue
    }
    if (c === delimiter) { endField(); continue }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i+1] === '\n') i++
      endRow(); line++; start = line; continue
    }
    if (closed) { if (c === ' ' || c === '\t') continue; throw Error(`Line ${line}: unexpected text after a closing quote.`) }
    if (c === '"') { if (field.trim()) throw Error(`Line ${line}: quote inside an unquoted field.`); field = ''; quoted = true }
    else field += c
  }
  if (quoted) throw Error(`Line ${start}: unclosed quoted field.`)
  if (field || fields.length || closed) endRow()
  if (records.length > 50001) throw Error('CSV exceeds 50,000 rows.')
  return records
}
export function detectTransferFormat(text: string): 'csv' | 'txt' {
  const first = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).find(line=>line.trim()) || ''
  const columns = first.split(/[,;\t]/).map(s => headerKey(s.replace(/^"|"$/g, '')))
  return columns.filter(c => aliases[c]).length >= 2 && columns.some(c => c === 'name' || c === 'cardname' || c === 'scryfallid') ? 'csv' : 'txt'
}
function parseCsv(text: string): ImportDraft {
  const result: ImportDraft = { format:'csv', rows:[], errors:[], warnings:[] }
  let records: ReturnType<typeof readCsv>
  try { records = readCsv(text) } catch (e) { result.errors.push((e as Error).message); return result }
  if (records.length < 2) { result.errors.push('CSV needs a header and at least one card row.'); return result }
  const headers = records[0].cells.map(c => aliases[headerKey(c)] || '')
  if (headers.length > 100) { result.errors.push('CSV has too many columns.'); return result }
  for (const required of ['name','set','number']) if (!headers.includes(required)) result.errors.push(`Missing CSV column: ${required === 'set' ? 'Set code' : required === 'number' ? 'Collector number' : 'Name'}. Export full printing details from ManaBox.`)
  for (const field of new Set(headers.filter(Boolean))) if (headers.filter(h => h === field).length > 1) result.errors.push(`Ambiguous duplicate CSV column: ${field}.`)
  const ignored = records[0].cells.filter((_, i) => !headers[i])
  if (ignored.length) result.warnings.push(`Not imported: ${ignored.join(', ')}. Prices, condition and other unsupported properties are not stored.`)
  if (!headers.includes('proxy')) result.warnings.push('No Proxy column: imported copies default to real cards.')
  if (!headers.includes('foil')) result.warnings.push('No Foil column: imported copies default to nonfoil.')
  if (!headers.includes('quantity')) result.warnings.push('No Quantity column: each row defaults to one copy.')
  if (result.errors.length) return result
  for (const { cells, line } of records.slice(1)) {
    try {
      if (cells.length !== headers.length) throw Error(`expected ${headers.length} columns, found ${cells.length}`)
      const row = Object.fromEntries(headers.map((h, i) => [h, cells[i].trim()]))
      if (!row.name || row.name.length > 300 || /[\r\n]/.test(row.name)) throw Error('a valid card name is required')
      if (!/^[a-z0-9]{1,30}$/i.test(row.set) || !row.number || row.number.length > 50 || /\s/.test(row.number)) throw Error('exact Set code and Collector number are required')
      const quantity = headers.includes('quantity') ? Number(row.quantity) : 1
      if (!/^\d+$/.test(headers.includes('quantity') ? row.quantity : '1') || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) throw Error('Quantity must be an integer from 1 to 100,000')
      const finish = (row.foil || '').toLowerCase()
      let foil = false
      if (['foil','true','yes','1'].includes(finish)) foil = true
      else if (!['','normal','nonfoil','non-foil','false','no','0'].includes(finish)) throw Error('unsupported finish; etched copies cannot be converted to regular foil')
      const scryfallId = row.scryfallId ? row.scryfallId.toLowerCase() : null
      if (scryfallId && !uuid.test(scryfallId)) throw Error('invalid Scryfall ID')
      if (row.language && !['en','english'].includes(row.language.toLowerCase()) && !scryfallId) throw Error('non-English printings require a Scryfall ID to preserve the exact printing')
      if (row.board && !['main','mainboard','commander'].includes(row.board.toLowerCase())) throw Error('unsupported board; export main/commander cards separately')
      const group = row.group || '', type = (row.kind || '').toLowerCase()
      let kind: TransferKind = 'general'
      if (group && !type) throw Error('Binder Type is required when Binder Name is present')
      if (type) {
        if (['binder','owned','collection','general'].includes(type)) kind = group ? 'owned' : 'general'
        else if (['list','unowned','wishlist'].includes(type)) kind = 'unowned'
        else if (type === 'deck') kind = 'deck'
        else if (type === 'decklist') kind = 'decklist'
        else throw Error(`unsupported Binder Type “${row.kind}”`)
      }
      if (kind !== 'general' && (!group || group.length > 300)) throw Error('a Binder Name is required (maximum 300 characters)')
      result.rows.push({ name:row.name, set:row.set.toUpperCase(), collectorNumber:row.number, quantity, foil, proxy:boolean(row.proxy || ''), scryfallId, commander:boolean(row.commander || '') || row.board?.toLowerCase()==='commander', kind, group, groupKey:row.groupKey || group })
    } catch (e) { result.errors.push(`Line ${line}: ${(e as Error).message}.`) }
  }
  return result
}
export function prepareImport(text: string, format: 'auto' | 'txt' | 'csv', target: ImportTarget, library: Library): ImportDraft {
  if (new TextEncoder().encode(text).byteLength > MAX_TRANSFER_BYTES) return { format:'txt', rows:[], errors:['Import exceeds the 2 MB text limit.'], warnings:[] }
  const actual = format === 'auto' ? detectTransferFormat(text) : format
  const parsed: ImportDraft = actual === 'csv' ? parseCsv(text) : (() => {
    const p = parseText(text)
    return { format:'txt' as const, errors:p.errors, warnings:['TXT does not contain proxy flags, Scryfall IDs or binder locations. Copies default to real cards.',...p.warnings], excluded:p.excluded, rows:p.cards.map(c => ({ ...c, proxy:false, kind:'general' as const, group:'', groupKey:'' })) }
  })()
  if (target.kind === 'deck') {
    const deck = target.id ? library.decks.find(d => d.id === target.id) : undefined
    if (target.id && !deck) parsed.errors.push('The selected deck no longer exists.')
    if (!target.name.trim() || target.name.trim().length > 300) parsed.errors.push('Enter a deck name (1–300 characters).')
    if (actual === 'csv') parsed.warnings.push('Decklist target saves a plan only; CSV ownership and binder locations will not be imported.')
    parsed.rows = parsed.rows.map(r => ({ ...r, kind:'decklist', group:deck?.name || target.name.trim(), groupKey:target.id || target.name.trim(), ...(target.id ? { targetId: target.id } : {}) }))
  } else if (target.kind === 'list') {
    const list = library.lists.find(l => l.id === target.id)
    if (!list) parsed.errors.push('The selected list no longer exists.')
    else {
      if (actual === 'csv' && parsed.rows.some(r => r.kind !== 'general' && r.kind !== list.kind)) parsed.errors.push('CSV locations contain a different ownership type. Use CSV locations or select a matching list type.')
      parsed.rows = parsed.rows.map(r => ({ ...r, kind:list.kind, group:list.name, groupKey:list.id, targetId:list.id }))
    }
  }
  if (parsed.rows.some(r => r.kind === 'decklist' && r.proxy)) parsed.errors.push('Deck plans cannot preserve proxy flags yet. Import owned CSV locations or a wanted list instead.')
  if (parsed.rows.some(r => r.commander && !['deck','decklist'].includes(r.kind))) parsed.errors.push('Commander section detected. Choose Decklist to avoid adding uncertain owned copies.')
  const grouped = new Map<string, TransferRow>()
  for (const row of parsed.rows) {
    const key = JSON.stringify([row.kind,row.groupKey,row.targetId,printingKey(row),row.scryfallId,row.proxy,row.commander])
    const old = grouped.get(key)
    if (old) old.quantity += row.quantity
    else grouped.set(key,{...row})
  }
  parsed.rows = [...grouped.values()]
  if (!parsed.rows.length && !parsed.errors.length) parsed.errors.push('No cards found.')
  if (parsed.rows.length > 50000) parsed.errors.push('Import exceeds 50,000 entries.')
  if (parsed.rows.some(r => r.quantity > 100000) || countCards(parsed.rows) > 1000000) parsed.errors.push('Import exceeds supported quantities.')
  const groups = new Map<string, string>()
  for (const row of parsed.rows) if (row.kind !== 'general') {
    const key = JSON.stringify([row.kind,row.groupKey])
    if (groups.has(key) && groups.get(key) !== row.group) parsed.errors.push('One group ID has conflicting binder/list names.')
    groups.set(key,row.group)
  }
  const ids = new Map<string, string>()
  for (const row of parsed.rows) if (row.scryfallId) {
    const identity = JSON.stringify([row.set,row.collectorNumber])
    if (ids.has(row.scryfallId) && ids.get(row.scryfallId) !== identity) parsed.errors.push('One Scryfall ID refers to conflicting set/collector numbers.')
    ids.set(row.scryfallId,identity)
  }
  return parsed
}
export function transferSignature(draft: ImportDraft) {
  // Retain repeat protection for earlier TXT imports, including the same cards in a plain CSV.
  if (draft.rows.every(r => r.kind === 'general' && !r.proxy && !r.commander && !r.scryfallId)) return importSignature(draft.rows.map(r => ({ ...r, commander:false })), 'collection', '')
  if (draft.rows.length && draft.rows.every(r => r.kind === 'decklist' && !r.targetId && !r.proxy && !r.scryfallId && r.group === draft.rows[0].group)) return importSignature(draft.rows, 'deck', draft.rows[0].group)
  return 'transfer:' + JSON.stringify(draft.rows.map(r => [r.kind,r.groupKey,r.group,r.targetId || '',printingKey(r),r.scryfallId,r.proxy,r.commander,r.quantity]).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))))
}
export function applyTransfer(library: Library, draft: ImportDraft): Library {
  if (draft.errors.length || !draft.rows.length) throw Error('Fix all import errors before saving. Nothing was changed.')
  const signature = transferSignature(draft)
  if (library.imports.includes(signature)) throw Error('This export has already been imported. No copies were added.')
  const next = structuredClone(library), groups = new Map<string,string>()
  const groupId = (row: TransferRow) => {
    if (row.kind === 'general') return null
    if (row.targetId) {
      if (row.kind === 'decklist') {
        if (!next.decks.some(d => d.id === row.targetId)) throw Error('The selected deck no longer exists.')
        return row.targetId
      }
      if (!next.lists.some(l => l.id === row.targetId && l.kind === row.kind)) throw Error('The selected list no longer exists or changed type.')
      return row.targetId
    }
    const key = JSON.stringify([row.kind,row.groupKey])
    if (!groups.has(key)) {
      const id = crypto.randomUUID(); groups.set(key,id)
      if (row.kind === 'owned' || row.kind === 'unowned') next.lists.push({ id,name:row.group,kind:row.kind,cards:[] })
      else next.decks.push({id,name:row.group,cards:[]})
    }
    return groups.get(key)!
  }
  const stockIndex = new Map<string,Stock[]>()
  const slot = (p: Printing, proxy: boolean, listId: string | null, deckId: string | null) => JSON.stringify([printingKey(p),proxy,listId,deckId])
  for (const card of next.stock) { const key = slot(card,card.proxy,card.listId,card.deckId); const bucket = stockIndex.get(key) || []; bucket.push(card); stockIndex.set(key,bucket) }
  for (const row of draft.rows) {
    const id = groupId(row)
    const printing: Printing = {name:row.name,set:row.set,collectorNumber:row.collectorNumber,foil:row.foil,scryfallId:row.scryfallId}
    if (row.kind === 'unowned') {
      const cards = next.lists.find(l => l.id === id)!.cards
      const old = cards.find(c => printingKey(c) === printingKey(row) && c.proxy === row.proxy && (!c.scryfallId || !row.scryfallId || c.scryfallId === row.scryfallId))
      if (old) { old.quantity += row.quantity; old.scryfallId ||= row.scryfallId }
      else cards.push({...printing,id:crypto.randomUUID(),quantity:row.quantity,proxy:row.proxy})
    } else {
      if (row.kind !== 'decklist') {
        const listId = row.kind === 'owned' ? id : null, deckId = row.kind === 'deck' ? id : null, key = slot(row,row.proxy,listId,deckId)
        const bucket = stockIndex.get(key) || []
        const old = bucket.find(c => !c.scryfallId || !row.scryfallId || c.scryfallId === row.scryfallId)
        if (old) { old.quantity += row.quantity; old.scryfallId ||= row.scryfallId }
        else { const card = {...printing,id:crypto.randomUUID(),quantity:row.quantity,proxy:row.proxy,listId,deckId}; bucket.push(card); stockIndex.set(key,bucket); next.stock.push(card) }
      }
      if (row.kind === 'deck' || row.kind === 'decklist') {
        const cards = next.decks.find(d => d.id === id)!.cards
        const old = cards.find(c => printingKey(c) === printingKey(row) && c.commander === row.commander && c.scryfallId === row.scryfallId)
        if (old) old.quantity += row.quantity
        else cards.push({...printing,quantity:row.quantity,commander:row.commander})
      }
    }
  }
  next.imports.push(signature)
  return validateLibrary(next)
}
export function importCounts(draft: ImportDraft) {
  const owned = draft.rows.filter(r => ['general','owned','deck'].includes(r.kind))
  return { owned:countCards(owned), wanted:countCards(draft.rows.filter(r=>r.kind==='unowned')), proxy:countCards(owned.filter(r=>r.proxy)), deckBound:countCards(draft.rows.filter(r=>r.kind==='deck')), planned:countCards(draft.rows.filter(r=>r.kind==='decklist')) }
}
export function exportRows(library: Library, scope: string, includeProxies: boolean): TransferRow[] {
  if (scope.startsWith('deck:')) {
    const deck = library.decks.find(d=>d.id===scope.slice(5))
    if (!deck) throw Error('Choose an existing decklist.')
    return deck.cards.map(c=>({...c,proxy:false,kind:'decklist',group:deck.name,groupKey:deck.id}))
  }
  if (scope.startsWith('list:')) {
    const list = library.lists.find(l=>l.id===scope.slice(5))
    if (!list) throw Error('Choose an existing list.')
    const cards = list.kind === 'owned' ? library.stock.filter(c=>c.listId===list.id) : list.cards
    return cards.filter(c=>includeProxies||!c.proxy).map(c=>({...c,commander:false,kind:list.kind,group:list.name,groupKey:list.id}))
  }
  if (!['general','owned','all'].includes(scope)) throw Error('Choose an export scope.')
  const rows: TransferRow[] = library.stock.filter(c=>(scope!=='general'||c.deckId===null)&&(includeProxies||!c.proxy)).map(c=>{
    const list=library.lists.find(l=>l.id===c.listId), deck=library.decks.find(d=>d.id===c.deckId)
    return {...c,commander:!!deck?.cards.some(p=>printingKey(p)===printingKey(c)&&p.commander),kind:deck?'deck':list?'owned':'general',group:deck?.name||list?.name||'',groupKey:deck?.id||list?.id||''}
  })
  if (scope==='all') for (const list of library.lists.filter(l=>l.kind==='unowned')) rows.push(...list.cards.filter(c=>includeProxies||!c.proxy).map(c=>({...c,commander:false,kind:'unowned' as const,group:list.name,groupKey:list.id})))
  return rows
}
export function exportCsv(rows: TransferRow[]) {
  const quote = (value: string | number | boolean | null) => '"'+String(value ?? '').replaceAll('"','""')+'"'
  const headers = ['Binder Name','Binder Type','Name','Set code','Collector number','Foil','Quantity','Scryfall ID','Proxy','Commander','ManaKeep Group ID']
  const kinds = {general:'',owned:'Binder',unowned:'List',deck:'Deck',decklist:'Decklist'}
  return '\uFEFF'+[headers.map(quote).join(','),...rows.map(r=>[r.group,kinds[r.kind],r.name,r.set,r.collectorNumber,r.foil?'foil':'normal',r.quantity,r.scryfallId,r.proxy,r.commander,r.groupKey].map(quote).join(','))].join('\r\n')+'\r\n'
}
export function exportText(rows: TransferRow[]) {
  if (rows.some(r=>r.proxy)) throw Error('TXT cannot preserve proxy flags. Choose CSV or exclude proxies.')
  if (rows.some(r=>r.kind==='unowned') && rows.some(r=>r.kind!=='unowned')) throw Error('TXT cannot mix owned and wanted copies. Export one list or choose CSV.')
  const cards = new Map<string,DeckLine>()
  for (const row of rows) {
    const commander = row.kind === 'decklist' && row.commander
    const key=JSON.stringify([printingKey(row),commander]), old=cards.get(key)
    if (old) old.quantity+=row.quantity
    else cards.set(key,{...row,commander})
  }
  if ([...cards.values()].some(c=>c.quantity>100000)) throw Error('TXT would combine more than 100,000 identical copies. Use CSV to keep locations separate.')
  const line=(c:DeckLine)=>`${c.quantity} ${c.name} (${c.set}) ${c.collectorNumber}${c.foil?' *F*':''}`
  const commander=[...cards.values()].filter(c=>c.commander), main=[...cards.values()].filter(c=>!c.commander)
  return (commander.length ? '// COMMANDER\n'+commander.map(line).join('\n')+'\n\n// MAIN\n' : '')+main.map(line).join('\n')+'\n'
}
