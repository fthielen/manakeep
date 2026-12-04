import { useEffect, useRef, useState } from 'react'
import { sortLabels, groupLabels, type ViewOptions, type InventorySort, type InventoryGroup } from './inventory-view'
export default function SortBar({value,onChange}:{value:ViewOptions;onChange:(value:ViewOptions)=>void}){
 const [open,setOpen]=useState(false)
 const launch=useRef<HTMLButtonElement>(null),direction=useRef<HTMLButtonElement>(null),wasOpen=useRef(false)
 useEffect(()=>{if(open)direction.current?.focus();else if(wasOpen.current)launch.current?.focus();wasOpen.current=open},[open])
 return <div className={`sort-dock${open?' expanded':''}`}>
  {!open?<button ref={launch} className="sort-launch" aria-label="Sort and group cards" aria-expanded={false} onClick={()=>setOpen(true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 5h18M3 11h12M3 17h6"/></svg></button>:
  <div className="sort-controls" role="group" aria-label="Card sorting and grouping" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setOpen(false)}}}>
   <button ref={direction} className="sort-direction" aria-label={value.direction==='asc'?'Ascending order; switch to descending':'Descending order; switch to ascending'} onClick={()=>onChange({...value,direction:value.direction==='asc'?'desc':'asc'})}>{value.direction==='asc'?'↑':'↓'}</button>
   <label><span>Sort by</span><select aria-label="Sort cards by" value={value.sort} onChange={e=>{const sort=e.target.value as InventorySort;onChange({...value,sort,direction:sort==='price'||sort==='quantity'?'desc':'asc'})}}>{Object.entries(sortLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label><span>Group by</span><select aria-label="Group cards by" value={value.group} onChange={e=>onChange({...value,group:e.target.value as InventoryGroup})}>{Object.entries(groupLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <button className="sort-close" aria-label="Close sort controls" onClick={()=>setOpen(false)}>×</button>
  </div>}
 </div>
}
