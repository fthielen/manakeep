import { describe, expect, it } from 'vitest'
import type { Deck, DeckLine } from './data'
import type { CardInfo } from './scryfall'
import { analyzeDeck, bracketCheck, type BracketAnswers } from './deck-analysis'
const now = Date.parse('2026-12-04T12:00:00Z')
function card(name: string, type = 'Artifact', identity: string[] = [], mv = 2): CardInfo {
  return { id: name, name, set: 'ABC', collectorNumber: name, finishes: ['nonfoil', 'foil'], setName: 'Example', type, text: '', mana: '', faces: [], url: 'https://scryfall.com', rules: { fetchedAt: new Date(now).toISOString(), oracleId: name, manaValue: mv, colorIdentity: identity, legalities: { commander: 'legal', modern: 'legal', vintage: 'legal' }, gameChanger: false, frontType: type, frontText: '', power: '', toughness: '', keywords: [] } }
}
function line(c: CardInfo, quantity = 1, commander = false): DeckLine { return { name: c.name, set: c.set, collectorNumber: c.collectorNumber, foil: false, scryfallId: null, quantity, commander } }
const leader = () => card('Example Leader', 'Legendary Creature — Human', ['G'], 3)
const forest = () => card('Example Forest', 'Basic Land — Forest', [], 0)
function analyze(cards: CardInfo[], lines: DeckLine[], format: 'commander' | 'modern' | 'vintage' = 'commander') {
  return analyzeDeck({ id: 'deck', name: 'Example deck', cards: lines }, p => cards.find(c => c.set === p.set && c.collectorNumber === p.collectorNumber), format, now)
}
describe('quantity-weighted deck stats and incomplete data', () => {
  it('uses the plan, counts multitypes/colors, excludes lands from curve/average and includes commanders', () => {
    const c = leader(), land = forest(), artifact = card('Example Hybrid', 'Artifact Creature — Golem', ['G', 'U'], 8)
    const result = analyze([c, land, artifact], [line(c, 1, true), line(land, 97), line(artifact, 2)])
    expect(result.total).toBe(100); expect(result.types).toMatchObject({ Creature: 3, Artifact: 2, Land: 97 })
    expect(result.curve[3]).toBe(1); expect(result.curve[7]).toBe(2)
    expect(result.average).toBeCloseTo(19 / 3); expect(result.colors).toMatchObject({ G: 3, U: 2, C: 97 })
  })
  it('passes basic Commander checks with one eligible commander and unlimited basic lands', () => {
    const c = leader(), land = forest()
    expect(analyze([c, land], [line(c, 1, true), line(land, 99)]).status).toBe('Basic checks passed')
  })
  it('never treats missing/legacy/stale metadata as a complete check or silently makes its mana value zero', () => {
    const c = leader(), land = forest(); delete land.rules
    const missing = analyze([c, land], [line(c, 1, true), line(land, 99)])
    expect(missing.status).toBe('Incomplete check'); expect(missing.manaUnknown).toBe(99); expect(missing.average).toBe(3); expect(missing.gameUnknown).toBe(99)
    land.rules = { ...forest().rules!, fetchedAt: '2026-11-01T00:00:00Z' }
    expect(analyze([c, land], [line(c, 1, true), line(land, 99)]).status).toBe('Incomplete check')
  })
  it('counts Game Changers including the commander and keeps unknown classifications separate', () => {
    const c = leader(), land = forest(); c.rules!.gameChanger = true; land.rules!.gameChanger = null
    const r = analyze([c, land], [line(c, 1, true), line(land, 99)])
    expect(r.gameChangers).toBe(1); expect(r.gameUnknown).toBe(99); expect(r.gameNames).toEqual(['1 × Example Leader'])
  })
})
describe('format rules', () => {
  it('finds size, missing commander, banned card and canonical duplicates across editions/finishes', () => {
    const c = card('Example'), other = { ...c, set: 'XYZ' }; c.rules!.legalities.commander = 'banned'
    const result = analyze([c, other], [line(c), { ...line(other), foil: true }])
    expect(result.status).toBe('Issues found')
    expect(result.findings.map(f => f.text).join(' ')).toMatch(/exactly 100/)
    expect(result.findings.map(f => f.text).join(' ')).toMatch(/banned/)
    expect(result.findings.map(f => f.text).join(' ')).toMatch(/exceed the limit of 1/)
    expect(result.findings.map(f => f.text).join(' ')).toMatch(/Designate one commander/)
  })
  it('detects color identity and basic-land-type violations without inferring identity from mana cost', () => {
    const c = leader(), off = card('Off color', 'Instant', ['U']), land = card('Example Island', 'Basic Land — Island', [], 0)
    const result = analyze([c, off, land], [line(c, 1, true), line(off), line(land, 98)])
    expect(result.findings.some(f => f.text.includes('Off color: outside'))).toBe(true)
    expect(result.findings.some(f => f.text.includes('basic land type'))).toBe(true)
  })
  it('respects explicit unlimited and finite copy exceptions; rejects exceeding those limits', () => {
    const c = leader(), rats = card('Example Swarm', 'Creature', ['G'])
    rats.rules!.frontText = 'A deck can have any number of cards named Example Swarm.'
    expect(analyze([c, rats], [line(c, 1, true), line(rats, 99)]).status).toBe('Basic checks passed')
    rats.rules!.frontText = 'A deck can have up to nine cards named Example Swarm.'
    expect(analyze([c, rats], [line(c, 1, true), line(rats, 99)]).findings.some(f => f.text.includes('limit of 9'))).toBe(true)
  })
  it('checks constructed four-copy limits and Vintage restriction across editions', () => {
    const c = card('Example'), basic = forest()
    expect(analyze([c, basic], [line(c, 4), line(basic, 56)], 'modern').status).toBe('Basic checks passed')
    c.rules!.legalities.vintage = 'restricted'
    expect(analyze([c, basic], [line(c, 2), line(basic, 58)], 'vintage').findings.some(f => f.text.includes('limit of 1'))).toBe(true)
    expect(analyze([c, basic], [line(c, 5), line(basic, 55)], 'modern').findings.some(f => f.text.includes('limit of 4'))).toBe(true)
  })
  it('requires format-specific legalities and handles not-legal printings', () => {
    const c = leader(), basic = forest(); delete basic.rules!.legalities.modern
    expect(analyze([c, basic], [line(c), line(basic, 59)], 'modern').status).toBe('Incomplete check')
    basic.rules!.legalities.modern = 'not_legal'
    expect(analyze([c, basic], [line(c), line(basic, 59)], 'modern').status).toBe('Issues found')
  })
})
describe('commander eligibility and pairing', () => {
  it('accepts legendary Vehicles, Spacecraft with power/toughness and explicit commander permission', () => {
    const land = forest()
    for (const type of ['Legendary Artifact — Vehicle', 'Legendary Artifact — Spacecraft', 'Legendary Planeswalker — Example']) {
      const c = card('Example Commander', type, ['G']); c.rules!.power = '5'; c.rules!.toughness = '5'
      if (type.includes('Planeswalker')) c.rules!.frontText = 'Example Commander can be your commander.'
      expect(analyze([c, land], [line(c, 1, true), line(land, 99)]).status).toBe('Basic checks passed')
    }
    const bad = card('Wrong Commander', 'Legendary Artifact — Equipment')
    expect(analyze([bad, land], [line(bad, 1, true), line(land, 99)]).findings.some(f => f.text.includes('cannot normally'))).toBe(true)
  })
  it('allows Partner and combines identities, but rejects an arbitrary pair', () => {
    const a = leader(), b = card('Second Leader', 'Legendary Creature — Elf', ['U']), lands = forest()
    a.rules!.keywords = ['Partner']; b.rules!.keywords = ['Partner']
    expect(analyze([a, b, lands], [line(a, 1, true), line(b, 1, true), line(lands, 98)]).status).toBe('Basic checks passed')
    a.rules!.keywords = []; b.rules!.keywords = []
    expect(analyze([a, b, lands], [line(a, 1, true), line(b, 1, true), line(lands, 98)]).findings.some(f => f.text.includes('supported commander pairing'))).toBe(true)
  })
  it('allows Choose a Background and Doctor companion; does not certify unresolved special pairs', () => {
    const a = leader(), b = card('Example Background', 'Legendary Enchantment — Background', ['U']), lands = forest()
    a.rules!.keywords = ['Choose a Background']
    expect(analyze([a, b, lands], [line(a, 1, true), line(b, 1, true), line(lands, 98)]).status).toBe('Basic checks passed')
    a.rules!.frontType = 'Legendary Creature — Time Lord Doctor'; a.rules!.keywords = []
    b.rules!.frontType = 'Legendary Creature — Human'; b.rules!.keywords = ["Doctor's companion"]
    expect(analyze([a, b, lands], [line(a, 1, true), line(b, 1, true), line(lands, 98)]).status).toBe('Basic checks passed')
    a.rules!.frontType = 'Legendary Creature — Human'
    expect(analyze([a, b, lands], [line(a, 1, true), line(b, 1, true), line(lands, 98)]).status).toBe('Incomplete check')
  })
})
describe('bracket discussion rather than automatic power rating', () => {
  const answers: BracketAnswers = { denial: 'no', turns: 'no', combo: 'no', speed: '10', intent: 'yes' }
  it('applies the 0/0/3/unlimited Game Changer caps and never hides unknown flags', () => {
    expect(bracketCheck(2, 1, 0, answers).issues).toHaveLength(1)
    expect(bracketCheck(3, 3, 0, answers).issues).toEqual([])
    expect(bracketCheck(3, 4, 0, answers).issues).toHaveLength(1)
    expect(bracketCheck(4, 12, 0, answers).issues).toEqual([])
    expect(bracketCheck(2, 0, 1, answers).pending).toHaveLength(1)
  })
  it('requires user review of combo/denial/turn loops, intent and speed; never derives these from card count', () => {
    expect(bracketCheck(2, 0, 0, { denial: '', turns: '', combo: '', speed: '', intent: '' }).pending).toHaveLength(5)
    expect(bracketCheck(3, 0, 0, { ...answers, denial: 'yes', turns: 'yes', combo: 'yes', speed: '6' }).issues).toHaveLength(4)
    expect(bracketCheck(3, 0, 0, { ...answers, speed: '7' }).issues).toEqual([])
    expect(bracketCheck(5, 0, 0, { ...answers, speed: '1' }).issues).toEqual([])
    expect(bracketCheck(4, 0, 0, { ...answers, speed: '4' }).issues).toHaveLength(1)
  })
})
it('estimates an overview range from known Game Changers without inventing a rating for incomplete data', async () => {
  const { estimateBracket } = await import('./deck-analysis')
  const c = card('Example Changer'); c.rules!.gameChanger = true
  const deck: Deck = {id:'a',name:'Example',cards:[line(c,4)]}
  expect(estimateBracket(deck,()=>c,now).label).toBe('Estimated bracket 4–5')
  expect(estimateBracket(deck,()=>undefined,now).label).toContain('incomplete data')
  c.rules!.fetchedAt = '2020-01-01'
  expect(estimateBracket(deck,()=>c,now).unknown).toBe(4)
})
