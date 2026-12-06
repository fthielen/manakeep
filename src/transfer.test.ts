import { describe, expect, it } from 'vitest'
import { applyImport, collectionValue, countCards, emptyLibrary, overview, parseText } from './data'
import { createList } from './lists'
import { applyTransfer, detectTransferFormat, exportCsv, exportRows, exportText, importCounts, prepareImport, readCsv, transferSignature, type TransferRow } from './transfer'
const locations = {kind:'locations'} as const
const header='Binder Name,Binder Type,Name,Set code,Collector number,Foil,Quantity,Scryfall ID,Proxy,Commander'
// Fixtures are synthetic; never commit the user's exports.
const simple='Name,Set code,Collector number,Quantity,Foil,Proxy\nExample Card,ABC,1,2,normal,false'
const draft=(text:string,format:'csv'|'txt'|'auto'='auto')=>prepareImport(text,format,locations,emptyLibrary())
function row(extra:Partial<TransferRow>={}):TransferRow{return {name:'Example',set:'ABC',collectorNumber:'1',foil:false,scryfallId:null,quantity:1,proxy:false,commander:false,kind:'general',group:'',groupKey:'',...extra}}
describe('CSV records',()=>{
 it('reads BOM, escaped quotes, quoted commas, newlines and CRLF with source lines',()=>{
   const records=readCsv('\uFEFFName,Notes\r\n"Example, the ""Brave""","line one\r\nline two"\r\nSecond,Done\r\n')
   expect(records[1]).toEqual({line:2,cells:['Example, the "Brave"','line one\r\nline two']})
   expect(records[2].line).toBe(4)
 })
 it('detects semicolon/tab exports and leading blank lines',()=>{
   for(const delimiter of [';','\t']){
    const text='\nName'+delimiter+'Set code'+delimiter+'Collector number\nExample'+delimiter+'ABC'+delimiter+'1'
    expect(detectTransferFormat(text)).toBe('csv')
    expect(draft(text).rows[0]).toMatchObject({name:'Example',set:'ABC',collectorNumber:'1',quantity:1})
   }
 })
 it.each(['Name,Set code\n"bad,ABC','Name,Set code\n"bad"oops,ABC','Name,Set code\nna"me,ABC'])('rejects broken CSV quoting: %s',text=>{expect(()=>readCsv(text)).toThrow('Line')})
})
describe('CSV import semantics',()=>{
 it('preserves proxy/foil/identifiers, binder names, wanted quantities and registered deck ownership',()=>{
   const data=header+'\n"Trade, binder",binder,"Example, the ""Brave""",ABC,24★,foil,2,,true,false\nWishes,list,Second Card,XYZ,OLD-42,normal,3,,false,false\nDeck,deck,Commander Card,ABC,2,normal,1,,false,true'
   const parsed=draft(data)
   expect(parsed.errors).toEqual([])
   expect(importCounts(parsed)).toEqual({owned:3,wanted:3,proxy:2,deckBound:1,planned:0})
   const library=applyTransfer(emptyLibrary(),parsed)
   expect(library.lists.map(l=>[l.name,l.kind])).toEqual([['Trade, binder','owned'],['Wishes','unowned']])
   expect(library.stock[0]).toMatchObject({name:'Example, the "Brave"',collectorNumber:'24★',foil:true,proxy:true,quantity:2,listId:library.lists[0].id})
   expect(library.lists[1].cards[0].quantity).toBe(3)
   expect(library.decks[0].cards[0]).toMatchObject({commander:true,quantity:1})
   expect(library.stock[1].deckId).toBe(library.decks[0].id)
   expect(countCards(overview(library.stock,'General collection'))).toBe(0)
   expect(countCards(overview(library.stock,'All collection'))).toBe(1)
   expect(collectionValue(library.stock,()=>10)).toBe(10)
 })
 it('merges repeated rows, blocks repeats across row order and blocks a plain CSV/TXT repeat',()=>{
   const first=draft(simple+'\nExample Card,ABC,1,1,normal,false')
   const library=applyTransfer(emptyLibrary(),first)
   expect(library.stock[0].quantity).toBe(3)
   const reordered=draft(simple.split('\n')[0]+'\nExample Card,ABC,1,1,normal,false\nExample Card,ABC,1,2,normal,false')
   expect(transferSignature(first)).toBe(transferSignature(reordered))
   expect(()=>applyTransfer(library,reordered)).toThrow('already been imported')
   expect(()=>applyTransfer(library,draft('3 Example Card (ABC) 1'))).toThrow('already been imported')
 })
 it.each([
  ['Example Card,ABC,1,0,normal,false','Quantity'],
  ['Example Card,ABC,1,2,etched,false','finish'],
  ['Example Card,ABC,1,2,normal,perhaps','true/false'],
  ['Example Card,ABC,1,2,normal,false,extra','columns'],
 ])('rejects invalid rows atomically: %s',(line,message)=>{
   const parsed=draft(simple+'\n'+line)
   expect(parsed.errors.some(e=>e.includes(message))).toBe(true)
   const original=emptyLibrary();expect(()=>applyTransfer(original,parsed)).toThrow();expect(original.stock).toEqual([])
 })
 it('rejects unknown binder types, ambiguous headers, unsupported boards and missing exact printing fields',()=>{
   expect(draft(header+'\nA,unknown,Example,ABC,1,normal,1,,false,false').errors.join()).toContain('Binder Type')
   expect(draft('Name,Card name,Set code,Collector number\nExample,Example,ABC,1').errors.join()).toContain('duplicate')
   expect(draft(simple.replace('Proxy','Proxy,Board').replace('false','false,sideboard')).errors.join()).toContain('board')
   expect(draft('Name,Set name\nExample,Example Set').errors.join()).toContain('Set code')
   expect(draft('Name,Set code,Quantity\nExample,ABC,1').errors.join()).toContain('Collector number')
 })
 it('preserves exact foreign IDs and requires them for non-English rows',()=>{
   const text='Name,Set code,Collector number,Scryfall ID,Language\nExample,ABC,1,00000000-0000-0000-0000-00000000000A,ja'
   expect(draft(text).rows[0].scryfallId).toBe('00000000-0000-0000-0000-00000000000a')
   expect(draft(text.replace('00000000-0000-0000-0000-00000000000A','')).errors.join()).toContain('non-English')
 })
 it('ignores prices and unsupported properties with explicit warnings',()=>{
   const parsed=draft('Name,Set code,Collector number,Purchase price,Condition,Signed\nExample,ABC,1,999,NM,true')
   expect(parsed.errors).toEqual([])
   expect(parsed.warnings.join()).toContain('Purchase price')
   const saved=applyTransfer(emptyLibrary(),parsed)
   const {id:_id,...stored}=saved.stock[0]
   expect(stored).toEqual({name:'Example',set:'ABC',collectorNumber:'1',foil:false,scryfallId:null,quantity:1,proxy:false,deckId:null,listId:null})
   expect(saved.imports[0]).not.toContain('Purchase price')
 })
 it('imports into an existing owned or wanted list without conflating ownership',()=>{
   let library=createList(emptyLibrary(),'Binder','owned');library=createList(library,'Wishes','unowned')
   const owned=prepareImport('2 Example (ABC) 1','txt',{kind:'list',id:library.lists[0].id},library)
   library=applyTransfer(library,owned)
   expect(library.stock[0].listId).toBe(library.lists[0].id)
   const wanted=prepareImport('2 Example (ABC) 1','txt',{kind:'list',id:library.lists[1].id},library)
   library=applyTransfer(library,wanted)
   expect(countCards(library.stock)).toBe(2)
   expect(library.lists[1].cards[0].quantity).toBe(2)
   const mismatched=prepareImport(header+'\nWishes,list,Example,ABC,1,normal,1,,false,false','csv',{kind:'list',id:library.lists[0].id},library)
   expect(mismatched.errors.join()).toContain('different ownership')
 })
 it('keeps duplicate named groups distinct through group IDs and rejects conflicting IDs',()=>{
   const text=header+',ManaKeep Group ID\nBinder,binder,Example,ABC,1,normal,1,,false,false,one\nBinder,binder,Second,ABC,2,normal,1,,false,false,two'
   const library=applyTransfer(emptyLibrary(),draft(text))
   expect(library.lists).toHaveLength(2)
   expect(new Set(library.stock.map(c=>c.listId)).size).toBe(2)
   expect(draft(text.replace(',two',',one').replace('Binder,binder,Second','Other,binder,Second')).errors.join()).toContain('conflicting')
 })
})
describe('TXT and export round-trips',()=>{
 it('preserves commander sections, foil markers, counts and exact collector strings in deck text',()=>{
   const text='// COMMANDER\n1 Example (ABC) 24★ *F*\n\n// MAIN\n2 Front // Back (PLST) OLD-42'
   const parsed=prepareImport(text,'txt',{kind:'deck',name:'Example deck'},emptyLibrary())
   const library=applyTransfer(emptyLibrary(),parsed)
   expect(library.stock).toEqual([])
   const exported=exportText(exportRows(library,'deck:'+library.decks[0].id,false))
   expect(parseText(exported).cards).toEqual(parseText(text).cards)
   expect(()=>applyTransfer(library,prepareImport(text,'txt',{kind:'deck',name:'Example deck'},library))).toThrow('already been imported')
   expect(draft(text).errors.join()).toContain('Commander section')
 })
 it('round-trips CSV quantities, locations, proxy flags, wanted copies and exact Scryfall IDs',()=>{
   const rows=[row({kind:'owned',group:'Binder, "one"',groupKey:'same-name-1',quantity:2,proxy:true,scryfallId:'00000000-0000-0000-0000-000000000001'}),row({kind:'owned',group:'Binder, "one"',groupKey:'same-name-2',foil:true,collectorNumber:'2'}),row({kind:'unowned',group:'Wishes',groupKey:'wishlist',quantity:3}),row({kind:'deck',group:'Deck',groupKey:'deck',commander:true})]
   const parsed=draft(exportCsv(rows))
   expect(parsed.errors).toEqual([])
   const library=applyTransfer(emptyLibrary(),parsed)
   expect(library.lists).toHaveLength(3)
   expect(importCounts(draft(exportCsv(exportRows(library,'all',true))))).toEqual(importCounts(parsed))
   expect(library.stock.find(c=>c.proxy)?.scryfallId).toBe(rows[0].scryfallId)
   expect(library.lists.find(l=>l.kind==='unowned')?.cards[0].quantity).toBe(3)
 })
 it('excludes proxies by default and refuses TXT that would disguise proxies or mix owned/wanted',()=>{
   const library=applyTransfer(emptyLibrary(),draft(exportCsv([row(),row({proxy:true}),row({kind:'unowned',group:'Wishes',groupKey:'w'})])))
   expect(countCards(exportRows(library,'owned',false))).toBe(1)
   expect(countCards(exportRows(library,'owned',true))).toBe(2)
   expect(()=>exportText(exportRows(library,'owned',true))).toThrow('proxy')
   expect(()=>exportText(exportRows(library,'all',false))).toThrow('mix owned and wanted')
   expect(parseText(exportText(exportRows(library,'owned',false))).cards[0].quantity).toBe(1)
 })
 it('does not turn a whole inventory export into a commander deck',()=>{
   const exported=exportText([row({kind:'deck',group:'Built deck',groupKey:'d',commander:true})])
   expect(exported).not.toContain('// COMMANDER')
 })
 it('rejects quantity flattening that would make TXT impossible to reimport',()=>{
   expect(()=>exportText([row({quantity:100000}),row({quantity:100000,kind:'owned',group:'Binder',groupKey:'b'})])).toThrow('CSV')
 })
})
it('rejects oversized UTF-8 input without silently truncating pasted data',()=>{
 expect(draft('é'.repeat(1000001)).errors.join()).toContain('2 MB')
})
it('keeps known language-edition IDs distinct in duplicate protection',()=>{
 const first=draft('Name,Set code,Collector number,Scryfall ID\nExample,ABC,1,00000000-0000-0000-0000-000000000001')
 const second=draft('Name,Set code,Collector number,Scryfall ID\nExample,ABC,1,00000000-0000-0000-0000-000000000002')
 expect(transferSignature(first)).not.toBe(transferSignature(second))
 const library=applyTransfer(applyTransfer(emptyLibrary(),first),second)
 expect(library.stock).toHaveLength(2)
})
it('rejects proxy metadata in CSV plan-only rows instead of stripping it',()=>{
 const parsed=draft(header+'\nPlan,decklist,Example,ABC,1,normal,1,,true,false')
 expect(parsed.errors.join()).toContain('cannot preserve proxy')
 expect(()=>applyTransfer(emptyLibrary(),parsed)).toThrow()
})
it('imports into an existing deck plan without duplicating the deck or changing bound copies', () => {
  const library = emptyLibrary()
  library.decks.push({id:'deck',name:'Existing',cards:[]},{id:'other',name:'Other',cards:[]})
  const text = '// COMMANDER\n1 Example Leader (ABC) 1\n\n2 Example Card (ABC) 2'
  const draft = prepareImport(text,'txt',{kind:'deck',id:'deck',name:'Existing'},library)
  expect(draft.errors).toEqual([])
  const result = applyTransfer(library,draft)
  expect(result.decks).toHaveLength(2)
  expect(result.decks[0].cards).toEqual(expect.arrayContaining([expect.objectContaining({quantity:1,commander:true}),expect.objectContaining({quantity:2,commander:false})]))
  expect(result.stock).toEqual(library.stock)
  expect(() => applyTransfer(result,draft)).toThrow('already been imported')
  const other = prepareImport(text,'txt',{kind:'deck',id:'other',name:'Other'},result)
  expect(applyTransfer(result,other).decks[1].cards).toHaveLength(2)
  expect(prepareImport(text,'txt',{kind:'deck',id:'missing',name:'Missing'},library).errors.join(' ')).toContain('no longer exists')
})
it('imports an Archidekt main deck only and shares repeat protection with equivalent ManaBox TXT',()=>{
 const arch='1x Example Captain (ABC) 1 [Commander{top}]\n2x Example Spell (ABC) 2 *F* [Removal]\n1x Maybe (ABC) 3 [Maybeboard{noDeck}{noPrice},Land]'
 const target={kind:'deck' as const,name:'Example deck'}
 const draft=prepareImport(arch,'auto',target,emptyLibrary())
 expect(draft.errors).toEqual([])
 expect(draft.excluded).toHaveLength(1)
 const lib=applyTransfer(emptyLibrary(),draft)
 expect(countCards(lib.decks[0].cards)).toBe(3)
 expect(lib.stock).toHaveLength(0)
 expect(lib.decks[0].cards).toEqual(expect.arrayContaining([expect.objectContaining({commander:true,quantity:1}),expect.objectContaining({foil:true,quantity:2})]))
 const same=prepareImport('// COMMANDER\n1 Example Captain (ABC) 1\n\n2 Example Spell (ABC) 2 *F*','txt',target,lib)
 expect(()=>applyTransfer(lib,same)).toThrow('already been imported')
 expect(prepareImport(arch,'txt',{kind:'locations'},emptyLibrary()).errors.join()).toContain('Commander section')
})
