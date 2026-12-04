import { validPriceRecord, type Currency, type PriceRecord } from './prices'
function open():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open('manakeep-price-cache',1)
    r.onupgradeneeded=()=>{r.result.createObjectStore('prices',{keyPath:'id'});r.result.createObjectStore('preferences')}
    r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}
    r.onerror=r.onblocked=()=>reject(Error('Price cache unavailable. Your library is unchanged.'))
  })
}
export async function loadPrices(){
  const db=await open()
  return new Promise<{records:PriceRecord[];currency:Currency}>((resolve,reject)=>{
    const tx=db.transaction(['prices','preferences'],'readonly'),rows=tx.objectStore('prices').getAll(),pref=tx.objectStore('preferences').get('currency')
    tx.oncomplete=()=>{db.close();resolve({records:rows.result.filter(validPriceRecord),currency:pref.result==='USD'?'USD':'EUR'})}
    tx.onabort=tx.onerror=()=>{db.close();reject(Error('Could not read cached prices.'))}
  })
}
export async function savePrices(records:PriceRecord[]){
  if(!records.every(validPriceRecord))throw Error('Invalid price record. Previous prices were kept.')
  const db=await open()
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('prices','readwrite');for(const r of records)tx.objectStore('prices').put(r)
    tx.oncomplete=()=>{db.close();resolve()};tx.onabort=tx.onerror=()=>{db.close();reject(Error('Could not save prices. Previous cached prices were kept.'))}
  })
}
export async function saveCurrency(currency:Currency){
  if(!['EUR','USD'].includes(currency))throw Error('Choose EUR or USD.')
  const db=await open();return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('preferences','readwrite');tx.objectStore('preferences').put(currency,'currency')
    tx.oncomplete=()=>{db.close();resolve()};tx.onabort=tx.onerror=()=>{db.close();reject(Error('Could not save currency preference.'))}
  })
}
export async function clearPrices(){
  const db=await open();return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('prices','readwrite');tx.objectStore('prices').clear()
    tx.oncomplete=()=>{db.close();resolve()};tx.onabort=tx.onerror=()=>{db.close();reject(Error('Could not clear prices. Your library is unchanged.'))}
  })
}
