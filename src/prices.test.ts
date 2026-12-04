import { expect, it, vi } from 'vitest'
import { cents, PriceBook, stockValue, deckLineValues, valueLabel, type PriceRecord } from './prices'
import { emptyLibrary, overview, writeBackup, type Stock } from './data'
const id='00000000-0000-0000-0000-000000000001', other='00000000-0000-0000-0000-000000000002', now=Date.parse('2026-12-04T12:00:00Z')
const record=():PriceRecord=>({id,name:'Example',set:'ABC',collectorNumber:'12★',finishes:['nonfoil','foil'],fetchedAt:new Date(now).toISOString(),normal:{EUR:123,USD:234},foil:{EUR:456,USD:null}})
const stock=(change:Partial<Stock>={}):Stock=>({id:'stock',name:'Example',set:'ABC',collectorNumber:'12★',scryfallId:id,foil:false,quantity:3,proxy:false,deckId:null,listId:null,...change})
it('parses exact cents, keeps true zero prices and rejects malformed/unsafe values',()=>{
 expect(cents('1.23')).toBe(123);expect(cents('0.00')).toBe(0);expect(cents('10.5')).toBe(1050)
 for(const value of [null,undefined,'','-1','1e2','NaN','1.234','0x10','1000000000',1.23])expect(cents(value)).toBeNull()
})
it('requires exact printing, identity, supported finish and currency; never substitutes a normal price for foil',()=>{
 const r=record(),book=new PriceBook([r],'EUR',now)
 expect(book.quote(stock()).cents).toBe(123);expect(book.quote(stock({foil:true})).cents).toBe(456)
 expect(new PriceBook([r],'USD',now).quote(stock({foil:true})).cents).toBeNull()
 for(const p of [stock({set:'XYZ'}),stock({collectorNumber:'12'}),stock({scryfallId:other})])expect(book.quote(p).cents).toBeNull()
 expect(book.quote(stock({scryfallId:null,name:'Wrong'})).cents).toBeNull()
 expect(book.quote(stock({scryfallId:null})).cents).toBe(123)
 expect(new PriceBook([r,{...r,id:other}],'EUR',now).quote(stock({scryfallId:null})).cents).toBeNull()
 r.finishes=['foil'];expect(new PriceBook([r],'EUR',now).quote(stock()).cents).toBeNull()
})
it('never looks up proxies and conserves real valuation when copies move from General into a deck',()=>{
 const book=new PriceBook([record()],'EUR',now),quote=vi.spyOn(book,'quote')
 expect(stockValue([stock({proxy:true})],book)).toMatchObject({totalCents:0,pricedCopies:0,proxyCopies:3,realCopies:0})
 expect(quote).not.toHaveBeenCalled()
 const cards=[stock({quantity:1}),stock({id:'bound',quantity:2,deckId:'deck'}),stock({id:'proxy',quantity:7,proxy:true,deckId:'deck'})]
 expect(stockValue(overview(cards,'General collection'),book).totalCents).toBe(123)
 expect(stockValue(overview(cards,'All collection'),book).totalCents).toBe(369)
 expect(stockValue(overview(cards,'Including proxies'),book)).toMatchObject({totalCents:369,proxyCopies:7})
})
it('discloses missing and stale quotes, weights quantities in integer cents, and does not display unknown totals as zero',()=>{
 const r=record();r.fetchedAt='2026-12-01T00:00:00Z';const book=new PriceBook([r],'EUR',now)
 const v=stockValue([stock(),stock({id:'missing',scryfallId:other,quantity:2})],book)
 expect(v).toMatchObject({totalCents:369,pricedCopies:3,missingCopies:2,staleCopies:3,realCopies:5})
 expect(valueLabel(stockValue([stock({scryfallId:other})],book),book)).toBe('—')
 r.normal.EUR=0;expect(stockValue([stock()],new PriceBook([r],'EUR',now))).toMatchObject({totalCents:0,pricedCopies:3,missingCopies:0})
})
it('values actual allocated copies once across commander/main entries and excludes proxies and surplus from entry totals',()=>{
 const lib=emptyLibrary(),s=stock({deckId:'deck',quantity:3})
 lib.stock=[s,stock({id:'proxy',deckId:'deck',quantity:1,proxy:true})]
 const lines=[{...s,quantity:1,commander:true},{...s,quantity:1,commander:false}]
 const values=deckLineValues(lib,'deck',lines,new PriceBook([record()],'EUR',now))
 expect(values.map(v=>v.totalCents)).toEqual([123,123])
 expect(stockValue(lib.stock,new PriceBook([record()],'EUR',now)).totalCents).toBe(369)
 expect(JSON.parse(writeBackup({...lib,decks:[{id:'deck',name:'Example',cards:lines}]}))).not.toHaveProperty('prices')
})
it('values known language editions using actual allocated stock IDs, not an ambiguous plan price',()=>{
 const lib=emptyLibrary(),a=record(),b={...record(),id:other,normal:{EUR:999,USD:null}}
 lib.stock=[stock({deckId:'deck',scryfallId:other,quantity:1})]
 const line={...stock({scryfallId:null}),quantity:1,commander:false}
 expect(deckLineValues(lib,'deck',[line],new PriceBook([a,b],'EUR',now))[0].totalCents).toBe(999)
})
