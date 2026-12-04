import { type Printing } from './data'
import { cents, type PriceRecord } from './prices'

export const formats = ['commander', 'standard', 'modern', 'pioneer', 'legacy', 'vintage', 'pauper'] as const
export type Format = typeof formats[number]
export interface RulesInfo {
  fetchedAt: string; oracleId: string | null; manaValue: number | null; colorIdentity: string[] | null
  legalities: Partial<Record<Format, string>>; gameChanger: boolean | null
  frontType: string; frontText: string; power: string; toughness: string; keywords: string[]
}
export interface CardInfo {
  id: string; name: string; set: string; setName: string; collectorNumber: string; language?: string
  finishes: string[]; type: string; text: string; mana: string
  faces: { name: string; image: string | null; art: string | null }[]
  url: string; rules?: RulesInfo
}
export interface SearchPage { cards: CardInfo[]; next: string | null; total: number }
const API = 'https://api.scryfall.com'
const string = (x: unknown) => typeof x === 'string' ? x : ''
const object = (x: unknown): Record<string, unknown> => x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function imageUrl(x: unknown) {
  try { const url = new URL(string(x)); return url.protocol === 'https:' && url.hostname === 'cards.scryfall.io' ? url.href : null } catch { return null }
}
class UnsupportedCardRecord extends Error {
  constructor() { super('Scryfall returned an unsupported card record.') }
}
// Deliberately whitelist fields: no prices or entire API responses enter library backups/cache.
export function normalizeCard(input: unknown): CardInfo {
  const c = object(input)
  if (!uuid.test(string(c.id)) || !string(c.name) || !string(c.set) || !string(c.collector_number) || !string(c.lang)) throw new UnsupportedCardRecord()
  const face = (input: unknown) => {
    const f = object(input), images = object(f.image_uris)
    return { name: string(f.name), image: imageUrl(images.normal), art: imageUrl(images.art_crop) }
  }
  const faces = object(c.image_uris).normal ? [face(c)] : (Array.isArray(c.card_faces) ? c.card_faces.map(face) : [face(c)])
  const printedFaces = Array.isArray(c.card_faces) ? c.card_faces.map(object) : []
  const front = printedFaces[0] || c
  const legalities: RulesInfo['legalities'] = {}
  for (const format of formats) {
    const value = object(c.legalities)[format]
    if (['legal', 'not_legal', 'banned', 'restricted'].includes(string(value))) legalities[format] = string(value)
  }
  const identity = Array.isArray(c.color_identity) && c.color_identity.every(x => ['W', 'U', 'B', 'R', 'G'].includes(string(x))) ? c.color_identity as string[] : null
  return {
    rules: { fetchedAt: new Date().toISOString(), oracleId: uuid.test(string(c.oracle_id)) ? string(c.oracle_id) : null,
      manaValue: typeof c.cmc === 'number' && Number.isFinite(c.cmc) && c.cmc >= 0 ? c.cmc : null,
      colorIdentity: identity, legalities, gameChanger: typeof c.game_changer === 'boolean' ? c.game_changer : null,
      frontType: string(front.type_line), frontText: string(front.oracle_text), power: string(front.power), toughness: string(front.toughness),
      keywords: Array.isArray(c.keywords) ? c.keywords.filter((x): x is string => typeof x === 'string') : [],
    },
    id: string(c.id), language: string(c.lang), name: string(c.name), set: string(c.set).toUpperCase(), setName: string(c.set_name), collectorNumber: string(c.collector_number),
    finishes: Array.isArray(c.finishes) ? c.finishes.filter((x): x is string => typeof x === 'string') : [],
    type: string(c.type_line), text: string(c.oracle_text) || printedFaces.map(f => `${string(f.name)}\n${string(f.oracle_text)}`).join('\n\n'),
    mana: string(c.mana_cost) || printedFaces.map(f => string(f.mana_cost)).filter(Boolean).join(' // '), faces,
    url: `https://scryfall.com/search?q=${encodeURIComponent('id:' + string(c.id))}`,
  }
}
// A malformed or unavailable printing must not discard the valid cards in its batch.
function normalizeRecords(records: unknown[]) {
  const cards: CardInfo[] = []
  for (const record of records) {
    try { cards.push(normalizeCard(record)) }
    catch (e) { if (!(e instanceof UnsupportedCardRecord)) throw e }
  }
  return cards
}
export { matchesPrinting } from './printing-match'
export class ScryfallRequestError extends Error {
  constructor(message:string, readonly retryable:boolean, readonly retryAt?:number) { super(message); this.name='ScryfallRequestError' }
}
let queue: Promise<unknown> = Promise.resolve()
let lastStart = 0
let cooldownUntil = 0
async function request(path: string, init: RequestInit, signal?: AbortSignal): Promise<unknown> {
  // One queue for search, pagination and imports. Scryfall requests start at least 110 ms apart.
  const run = queue.catch(() => undefined).then(async () => {
    signal?.throwIfAborted()
    if (Date.now() < cooldownUntil) throw new ScryfallRequestError('Scryfall is rate limiting requests. Please wait before trying again.',true,cooldownUntil)
    await new Promise(resolve => setTimeout(resolve, Math.max(0, lastStart + 110 - Date.now())))
    signal?.throwIfAborted(); lastStart = Date.now()
    const timeout = new AbortController()
    const abort = () => timeout.abort(signal?.reason)
    signal?.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(() => timeout.abort(), 20000)
    try {
      const response = await fetch(path, { ...init, signal: timeout.signal, headers: { Accept: 'application/json', ...init.headers } })
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After')
        const retryAt = retryAfter && /^\d+$/.test(retryAfter) ? Date.now() + Number(retryAfter) * 1000 : Date.parse(retryAfter || '')
        cooldownUntil = Math.max(Date.now() + 60000, Number.isFinite(retryAt) ? retryAt : 0)
        throw new ScryfallRequestError('Scryfall is rate limiting requests. Please wait before trying again.',true,cooldownUntil)
      }
      if (response.status === 404) return null
      if (!response.ok) {
        const details = object(await response.json().catch(() => null))
        throw new ScryfallRequestError(string(details.details) || `Scryfall request failed (${response.status}). Please try again.`,response.status>=500 || response.status===408)
      }
      return await response.json()
    } catch (e) {
      if (signal?.aborted) throw signal.reason
      if (e instanceof TypeError || timeout.signal.aborted) throw new ScryfallRequestError('Could not reach Scryfall. Check your connection and try again.',true)
      if(e instanceof SyntaxError)throw new ScryfallRequestError('Scryfall returned unreadable data. Please try again.',true)
      throw e
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort) }
  })
  queue = run
  return run
}
export function searchUrl(query: string) {
  const url = new URL(`${API}/cards/search`)
  url.search = new URLSearchParams({ q: `(${query.trim()}) lang:en`, unique: 'prints', order: 'name', include_extras: 'true' }).toString()
  return url.href
}
export async function searchCards(query: string, next?: string | null, signal?: AbortSignal): Promise<SearchPage> {
  if (!query.trim()) return { cards: [], next: null, total: 0 }
  const url = new URL(next || searchUrl(query))
  if (url.origin !== API || url.pathname !== '/cards/search') throw Error('Invalid Scryfall result page.')
  const result = await request(url.href, {}, signal)
  if (result === null) return { cards: [], next: null, total: 0 }
  const body = object(result)
  if (!Array.isArray(body.data)) throw Error('Scryfall returned invalid search results.')
  return { cards: normalizeRecords(body.data).filter(card => card.language === 'en'), total: typeof body.total_cards === 'number' ? body.total_cards : body.data.length, next: body.has_more && typeof body.next_page === 'string' ? body.next_page : null }
}
export async function lookupPrintings(printings: Printing[], signal?: AbortSignal): Promise<CardInfo[]> {
  if (!printings.length) return []
  if (printings.length > 75) throw Error('Look up at most 75 printings at a time.')
  const result = object(await request(`${API}/cards/collection`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiers: printings.map(p => p.scryfallId ? { id: p.scryfallId } : { set: p.set.toLowerCase(), collector_number: p.collectorNumber }) }) }, signal))
  if (!Array.isArray(result.data)) throw Error('Scryfall returned invalid printing results.')
  return normalizeRecords(result.data)
}

export async function lookupPrices(printings: Printing[], signal?: AbortSignal, onCards?: (cards:CardInfo[])=>Promise<void>): Promise<PriceRecord[]> {
  if (!printings.length) return []
  if (printings.length > 75) throw Error('Look up at most 75 printings at a time.')
  const result = object(await request(`${API}/cards/collection`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({identifiers:printings.map(p=>p.scryfallId?{id:p.scryfallId}:{set:p.set.toLowerCase(),collector_number:p.collectorNumber})}) },signal))
  if (!Array.isArray(result.data)) throw Error('Scryfall returned invalid price results.')
  const records:PriceRecord[]=[], cards:CardInfo[]=[]
  for (const raw of result.data) {
    try {
      const card=normalizeCard(raw),price=object(object(raw).prices)
      cards.push(card)
      records.push({id:card.id,name:card.name,set:card.set,collectorNumber:card.collectorNumber,finishes:card.finishes,fetchedAt:new Date().toISOString(),normal:{EUR:cents(price.eur),USD:cents(price.usd)},foil:{EUR:cents(price.eur_foil),USD:cents(price.usd_foil)}})
    } catch(e) { if(!(e instanceof UnsupportedCardRecord))throw e }
  }
  if(cards.length)await onCards?.(cards)
  return records
}
