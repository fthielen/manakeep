import { useState } from 'react'
import type { CardInfo } from './scryfall'
export default function CardImage({ card, name, face = 0, art = false }: { card?: CardInfo; name: string; face?: number; art?: boolean }) {
  const url = art ? card?.faces[face]?.art : card?.faces[face]?.image
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  return url && failedUrl !== url ? <img draggable={false} className={art ? 'deck-art' : 'card-image'} src={url} alt={name} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} /> : <span className="image-placeholder">{name}</span>
}
