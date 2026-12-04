import type { ReactNode } from 'react'
const paths: Record<string, ReactNode> = {
  W: <><circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3" fill="none" stroke="currentColor" strokeWidth="2"/></>,
  U: <path d="M12 2C10 7 5 10 5 15a7 7 0 0 0 14 0c0-5-5-8-7-13Z"/>,
  B: <><path d="M4 11a8 8 0 1 1 16 0c0 3-2 5-4 6v5H8v-5c-2-1-4-3-4-6Z"/><circle cx="8" cy="11" r="2" fill="var(--mana-bg)"/><circle cx="16" cy="11" r="2" fill="var(--mana-bg)"/><path d="m12 13-2 3h4Z" fill="var(--mana-bg)"/></>,
  R: <path d="M14 1c1 7-5 7-3 12-4-1-3-4-3-6-8 9-2 16 4 16 8 0 12-10 5-15 1 5-2 5-3 6 2-4 3-7 0-13Z"/>,
  G: <><path d="m12 1 6 8h-3l6 8H3l6-8H6Z"/><path d="M10 15h4v8h-4Z"/></>,
}
export default function ManaCost({ cost }: { cost: string }) {
  const front = cost.split(' // ')[0]
  const tokens = front.match(/\{[^}]+\}|[^{}]+/g) || []
  return <span className="mana-cost" aria-label={front ? `Mana cost ${front}` : 'No mana cost'}>{tokens.map((raw,i) => {
    if (!raw.startsWith('{')) return <span aria-hidden="true" key={i}>{raw}</span>
    const symbol = raw.slice(1,-1)
    return <span aria-hidden="true" key={i} className={`mana-symbol mana-${/^[WUBRG]$/.test(symbol) ? symbol : 'generic'}`}>{paths[symbol] ? <svg viewBox="0 0 24 24" fill="currentColor">{paths[symbol]}</svg> : symbol}</span>
  })}{!tokens.length && <span aria-hidden="true">—</span>}</span>
}
