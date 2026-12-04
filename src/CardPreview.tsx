import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import CardImage from './CardImage'
import type { CardInfo } from './scryfall'

export interface PreviewItem { key: string; name: string; card?: CardInfo }
export default function CardPreview({ items, selectedKey, onSelect, onClose, busy = false, children }: {
  items: PreviewItem[]; selectedKey: string | null; onSelect: (key: string) => void
  onClose: () => void; busy?: boolean; children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const pointer = useRef<{ x: number; y: number; id: number; base: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)
  const track = useRef<HTMLDivElement>(null)
  const animation = useRef<Animation | null>(null)
  const offset = useRef(0)
  const arrival = useRef<number | null>(null)
  function settle(from: number) {
    animation.current?.cancel()
    if (!track.current) return
    track.current.style.transform = ''
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      animation.current = track.current.animate?.([{ transform: `translate3d(${from}px,0,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: 300, easing: 'cubic-bezier(.22,.8,.25,1)' }) || null
    }
    offset.current = 0
  }
  useLayoutEffect(() => {
    if (arrival.current !== null) { settle(arrival.current); arrival.current = null }
    else { animation.current?.cancel(); if (track.current) track.current.style.transform = ''; offset.current = 0 }
  }, [selectedKey])
  useEffect(() => () => { animation.current?.cancel() }, [])
  const suppressClick = useRef(false)
  const [face, setFace] = useState(0)
  const index = items.findIndex(c => c.key === selectedKey), item = items[index]
  useEffect(() => { setFace(0) }, [selectedKey])
  useEffect(() => {
    if (!selectedKey) return
    opener.current = document.activeElement as HTMLElement
    dialog.current?.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog.current?.close(); document.body.style.overflow = overflow; opener.current?.focus() }
  }, [!!selectedKey])
  function go(delta: number) {
    const next = items[index + delta]
    if (!busy && next) {
      const width = track.current?.querySelector('.preview-focus')?.getBoundingClientRect().width || 280
      arrival.current = offset.current + delta * (width + 20)
      onSelect(next.key)
    } else settle(offset.current)
  }
  function visualOffset() {
    if (!track.current) return 0
    const transform = getComputedStyle(track.current).transform
    if (!transform || transform === 'none') return 0
    const values = transform.match(/matrix(3d)?\((.*)\)/)
    return values ? Number(values[2].split(',')[values[1] ? 12 : 4]) || 0 : offset.current
  }
  function begin(x: number, y: number, id: number, target: EventTarget | null) {
    if (busy) return
    const base = visualOffset()
    animation.current?.cancel(); offset.current = base
    if (track.current) track.current.style.transform = `translate3d(${base}px,0,0)`
    suppressClick.current = target !== stage.current && target !== track.current
    dragged.current = false; pointer.current = { x, y, id, base }
  }
  function move(x: number, y: number, id: number) {
    const start = pointer.current
    if (!start || start.id !== id || busy) return
    const dx = x - start.x, dy = y - start.y
    if (Math.abs(dx) <= Math.abs(dy) * 1.3) return
    const atEdge = dx > 0 ? index === 0 : index === items.length - 1
    offset.current = start.base + (atEdge ? dx * .28 : dx)
    if (track.current) track.current.style.transform = `translate3d(${offset.current}px,0,0)`
    if (Math.abs(dx) > 8) { suppressClick.current = true; dragged.current = true }
  }
  function end(x: number, y: number, id: number) {
    const start = pointer.current; pointer.current = null
    if (!start || start.id !== id) return
    const dx = x - start.x, dy = y - start.y
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { suppressClick.current = true; go(dx < 0 ? 1 : -1) } else settle(offset.current)
  }
  function cancel() { pointer.current = null; suppressClick.current = true; settle(offset.current) }
  // Native, non-passive touch handlers also cover Safari gesture cancellation and swipes
  // beginning on a neighboring button. Pointer events handle mouse and pen separately.
  const touch = useRef({ begin, move, end, cancel })
  touch.current = { begin, move, end, cancel }
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const start = (e: TouchEvent) => { if (e.touches.length !== 1) { touch.current.cancel(); return }; const t = e.touches[0]; touch.current.begin(t.clientX, t.clientY, t.identifier, e.target) }
    const moving = (e: TouchEvent) => { if (e.touches.length !== 1) return; if (e.cancelable) e.preventDefault(); const t = e.touches[0]; touch.current.move(t.clientX, t.clientY, t.identifier) }
    const ending = (e: TouchEvent) => { const t = e.changedTouches[0]; if (t) touch.current.end(t.clientX, t.clientY, t.identifier); if (dragged.current && e.cancelable) e.preventDefault() }
    const cancelled = () => touch.current.cancel()
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', moving, { passive: false }); el.addEventListener('touchend', ending, { passive: false }); el.addEventListener('touchcancel', cancelled)
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', moving); el.removeEventListener('touchend', ending); el.removeEventListener('touchcancel', cancelled); pointer.current = null }
  }, [!!selectedKey])
  return <dialog ref={dialog} className="card-preview" aria-label="Card preview" onCancel={e => { e.preventDefault(); if (!busy) onClose() }} onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }} onKeyDown={e => {
    if ((e.target as HTMLElement).matches('input, select, textarea')) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(e.key === 'ArrowLeft' ? -1 : 1) }
  }}>
    {item && <><button className="preview-close secondary" aria-label="Close card preview" disabled={busy} onClick={onClose}>✕ <span>Close</span></button>
      <div ref={stage} className="preview-stage" onDragStart={e => e.preventDefault()} onClickCapture={e => { if (dragged.current && e.detail !== 0) { dragged.current = false; suppressClick.current = false; e.preventDefault(); e.stopPropagation() } }} onClick={e => { if (suppressClick.current) { suppressClick.current = false; return }; if ((e.target === e.currentTarget || e.target === track.current) && !busy) onClose() }} onPointerDown={e => { if (e.pointerType === 'touch' || e.button !== 0) return; if ((e.target as HTMLElement).closest('button')) { dragged.current = false; suppressClick.current = false; return }; begin(e.clientX, e.clientY, e.pointerId, e.target); e.currentTarget.setPointerCapture?.(e.pointerId) }} onPointerMove={e => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY, e.pointerId) }} onPointerCancel={e => { if (e.pointerType !== 'touch') cancel() }} onPointerUp={e => { if (e.pointerType !== 'touch') end(e.clientX, e.clientY, e.pointerId) }}>
        <div ref={track} className="preview-track">
        {items[index - 1] && <button className="preview-neighbor previous" aria-label="Previous card" disabled={busy} onClick={() => go(-1)}><CardImage card={items[index - 1].card} name={items[index - 1].name} /></button>}
        <div className="preview-focus"><CardImage card={item.card} name={item.card?.faces[face]?.name || item.name} face={face} /></div>
        {items[index + 1] && <button className="preview-neighbor next" aria-label="Next card" disabled={busy} onClick={() => go(1)}><CardImage card={items[index + 1].card} name={items[index + 1].name} /></button>}
        </div>
      </div>
      <section className="preview-sheet" aria-label="Card actions"><div className="preview-position"><span aria-live="polite">{index + 1} / {items.length}</span>{(item.card?.faces.length || 0) > 1 && <button className="secondary" onClick={() => setFace((face + 1) % item.card!.faces.length)}>Show other face</button>}</div>{children}</section>
    </>}
  </dialog>
}
