import { countCards, type Deck, type Printing } from './data'
import { type CardInfo, type Format } from './scryfall'
export const RULES_VERIFIED = '2026-12-04'
export const RULES_URL = 'https://magic.wizards.com/en/formats/commander'
export const BRACKETS_URL = 'https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025'
export const UPDATE_URL = 'https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-february-9-2026'
export const bracketNames = ['Exhibition', 'Core', 'Upgraded', 'Optimized', 'cEDH']
const canonical = (s: string) => s.normalize('NFC').trim().toLowerCase()
export type Finding = { kind: 'error' | 'unknown'; text: string }
const types = ['Creature', 'Land', 'Artifact', 'Enchantment', 'Instant', 'Sorcery', 'Planeswalker', 'Battle']
function copyLimit(card: CardInfo, standard: number): number | null {
  const text = card.rules?.frontText || ''
  if (/\bBasic\b/.test(card.rules?.frontType || '')) return Infinity
  if (/A deck can have any number of cards named /i.test(text)) return Infinity
  const cap = text.match(/A deck can have up to (\w+) cards named /i)
  if (cap) {
    const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
    return words[cap[1].toLowerCase()] || (/^\d+$/.test(cap[1]) ? Number(cap[1]) : null)
  }
  if (/A deck can (?:only )?have/i.test(text)) return null
  return standard
}
function eligible(card: CardInfo) {
  const rules = card.rules!
  if (/can be your commander\./i.test(rules.frontText)) return true
  return /\bLegendary\b/.test(rules.frontType) && (/\bCreature\b/.test(rules.frontType) || /\bVehicle\b/.test(rules.frontType) || (/\bSpacecraft\b/.test(rules.frontType) && !!rules.power && !!rules.toughness))
}
function pairAllowed(a: CardInfo, b: CardInfo): boolean | null {
  const ar = a.rules!, br = b.rules!
  const keyword = (c: CardInfo, k: string) => c.rules!.keywords.includes(k)
  if (eligible(a) && eligible(b)) {
    if (keyword(a, 'Partner') && keyword(b, 'Partner')) return true
    if (keyword(a, 'Friends forever') && keyword(b, 'Friends forever')) return true
    if ((keyword(a, "Doctor's companion") && /\bTime Lord Doctor\b/.test(br.frontType)) || (keyword(b, "Doctor's companion") && /\bTime Lord Doctor\b/.test(ar.frontType))) return true
    const named = (c: CardInfo, other: CardInfo) => c.rules!.frontText.toLowerCase().includes(`partner with ${other.name.toLowerCase().split(' // ')[0]}`)
    if (named(a, b) && named(b, a)) return true
  }
  const background = (c: CardInfo, other: CardInfo) => eligible(c) && keyword(c, 'Choose a Background') && /Legendary Enchantment.*\bBackground\b/.test(other.rules!.frontType)
  if (background(a, b) || background(b, a)) return true
  if ([ar, br].some(r => /partner|friends forever|companion|background/i.test(r.frontText + ' ' + r.keywords.join(' ')))) return null
  return false
}
export function analyzeDeck(deck: Deck, details: (p: Printing) => CardInfo | undefined, format: Format, now = Date.now()) {
  const entries = deck.cards.map(line => ({ line, card: details(line) }))
  const findings: Finding[] = []
  const add = (kind: Finding['kind'], text: string) => findings.push({ kind, text })
  const total = countCards(deck.cards)
  if (format === 'commander' ? total !== 100 : total < 60) add('error', format === 'commander' ? `Commander requires exactly 100 cards including commanders; this plan has ${total}.` : `A constructed main deck needs at least 60 cards; this plan has ${total}.`)
  const curve = Array<number>(8).fill(0), typeCounts = Object.fromEntries(types.map(t => [t, 0])), colors = Object.fromEntries(['W', 'U', 'B', 'R', 'G', 'C'].map(c => [c, 0]))
  let unknownCopies = 0, manaUnknown = 0, nonlands = 0, manaTotal = 0, manaKnown = 0, gameChangers = 0, gameUnknown = 0
  const gameNames: string[] = [], dates: string[] = []
  const groups = new Map<string, { name: string; quantity: number; cards: CardInfo[] }>()
  for (const { line, card } of entries) {
    if (!card?.rules) { unknownCopies += line.quantity; manaUnknown += line.quantity; gameUnknown += line.quantity; continue }
    const r = card.rules, date = Date.parse(r.fetchedAt)
    if (!r.frontType) add('unknown', `${line.name}: card type is unavailable.`)
    if (Number.isFinite(date)) dates.push(r.fetchedAt)
    if (!Number.isFinite(date) || now - date > 7 * 86400000) add('unknown', `${line.name}: rules data is older than seven days or undated. Refresh before relying on legality.`)
    const key = canonical(card.name) // Scryfall supplies the canonical English Oracle name across language editions.
    const group = groups.get(key) || { name: card.name, quantity: 0, cards: [] }
    group.quantity += line.quantity; group.cards.push(card); groups.set(key, group)
    for (const type of types) if (new RegExp(`\\b${type}\\b`).test(r.frontType)) typeCounts[type] += line.quantity
    if (!/\bLand\b/.test(r.frontType)) {
      nonlands += line.quantity
      if (r.manaValue === null) manaUnknown += line.quantity
      else { curve[Math.min(7, Math.floor(r.manaValue))] += line.quantity; manaTotal += r.manaValue * line.quantity; manaKnown += line.quantity }
    }
    if (r.colorIdentity === null) add('unknown', `${line.name}: color identity is unavailable.`)
    else for (const c of r.colorIdentity.length ? r.colorIdentity : ['C']) colors[c] += line.quantity
    if (r.gameChanger === true) { gameChangers += line.quantity; gameNames.push(`${line.quantity} × ${card.name}`) }
    if (r.gameChanger === null || !Number.isFinite(date) || now - date > 7 * 86400000) gameUnknown += line.quantity
    const legality = r.legalities[format]
    if (!legality) add('unknown', `${line.name}: ${format} legality is unavailable.`)
    else if (legality !== 'legal' && !(format === 'vintage' && legality === 'restricted')) add('error', `${line.name}: ${legality.replace('_', ' ')} in ${format}.`)
  }
  if (unknownCopies) add('unknown', `${unknownCopies} planned copies lack rules data. Refresh deck data to complete the analysis.`)
  for (const group of groups.values()) {
    const caps = group.cards.map(c => copyLimit(c, format === 'commander' ? 1 : 4))
    if (caps.some(c => c === null)) add('unknown', `${group.name}: review its special deck-building restriction manually.`)
    else {
      const limit = format === 'vintage' && group.cards.some(c => c.rules!.legalities.vintage === 'restricted') ? 1 : Math.min(...caps as number[])
      if (group.quantity > limit) add('error', `${group.name}: ${group.quantity} copies exceed the limit of ${limit} across all editions and finishes.`)
    }
  }
  if (format === 'commander') {
    const commanders = entries.filter(e => e.line.commander)
    const num = commanders.reduce((n, e) => n + e.line.quantity, 0)
    if (num < 1 || num > 2 || commanders.some(e => e.line.quantity !== 1)) add('error', 'Designate one commander, or two commanders with a valid pairing, one copy each.')
    if (commanders.length === 1 && commanders[0].card?.rules?.frontType && !eligible(commanders[0].card)) add('error', `${commanders[0].line.name} cannot normally be your commander.`)
    if (commanders.length === 2 && commanders.every(e => e.card?.rules)) {
      const pair = pairAllowed(commanders[0].card!, commanders[1].card!)
      if (pair === false) add('error', 'These two cards do not have a supported commander pairing.')
      if (pair === null) add('unknown', 'Review this special commander pairing manually; it could not be verified automatically.')
    }
    if (num > 0 && num <= 2 && commanders.every(e => e.card?.rules?.colorIdentity)) {
      const identity = new Set(commanders.flatMap(e => e.card!.rules!.colorIdentity!))
      for (const { line, card } of entries) if (card?.rules?.colorIdentity?.some(c => !identity.has(c))) add('error', `${line.name}: outside the commanders’ combined color identity.`)
      // Basic land types impose an additional Commander restriction (CR 903.5d).
      const landColors: Record<string, string> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' }
      for (const { line, card } of entries) if (card?.rules && /\bLand\b/.test(card.rules.frontType)) {
        if (Object.entries(landColors).some(([type, color]) => new RegExp(`\\b${type}\\b`).test(card.rules!.frontType) && !identity.has(color))) add('error', `${line.name}: basic land type produces a color outside the commanders’ identity.`)
      }
    } else if (num > 0) add('unknown', 'Commander color identity could not be checked completely.')
  }
  return { total, findings, curve, types: typeCounts, colors, unknownCopies, manaUnknown, nonlands, average: manaKnown ? manaTotal / manaKnown : null, gameChangers, gameUnknown, gameNames, oldest: dates.sort()[0] || null, status: findings.some(f => f.kind === 'error') ? 'Issues found' : findings.length ? 'Incomplete check' : 'Basic checks passed' }
}
export interface BracketAnswers { denial: string; turns: string; combo: string; speed: string; intent: string }
export function bracketCheck(bracket: number, gameChangers: number, unknown: number, answers: BracketAnswers) {
  const issues: string[] = [], pending: string[] = []
  if (bracket < 4) {
    const cap = bracket < 3 ? 0 : 3
    if (gameChangers > cap) issues.push(`Bracket ${bracket} allows ${cap} Game Changers; this plan has ${gameChangers}.`)
    if (unknown) pending.push(`${unknown} copies have no current Game Changer classification.`)
    for (const [field, label] of [['denial', 'Mass land denial'], ['turns', bracket === 1 ? 'Extra-turn cards' : 'Chained or looped extra turns'], ['combo', bracket === 3 ? 'Early two-card infinite combos' : 'Two-card infinite combos']] as const) {
      if (answers[field] === 'yes') issues.push(`${label} exceeds this bracket’s expectations.`)
      else if (answers[field] !== 'no') pending.push(`Review ${label.toLowerCase()}.`)
    }
  }
  const min = [9, 8, 6, 4, 0][bracket - 1]
  if (!answers.speed) pending.push('Review the earliest turn the deck aims to end games.')
  else if (min > 0 && Number(answers.speed) <= min) issues.push(`Bracket ${bracket} expects players to complete at least ${min} turns before a typical game ends.`)
  if (answers.intent !== 'yes') pending.push(`Confirm ${bracketNames[bracket - 1]} matches your deck’s intent.`)
  return { issues, pending }
}

// A lower bound, not a power score: speed, intent and combos may require a higher bracket.
export function estimateBracket(deck: Deck, details: (p: Printing) => CardInfo | undefined, now = Date.now()) {
  let changers = 0, unknown = 0
  for (const line of deck.cards) {
    const rules = details(line)?.rules
    if (!rules || rules.gameChanger === null || !Number.isFinite(Date.parse(rules.fetchedAt)) || now - Date.parse(rules.fetchedAt) > 7 * 86400000) { unknown += line.quantity; continue }
    if (rules.gameChanger) changers += line.quantity
  }
  const minimum = changers > 3 ? 4 : changers ? 3 : 1
  return { minimum, unknown, label: !deck.cards.length ? 'Bracket — empty deck' : unknown ? `Bracket ${minimum === 1 ? '—' : `${minimum}+`} · incomplete data` : `Estimated bracket ${minimum}–5` }
}
