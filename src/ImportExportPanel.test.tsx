import {useState} from 'react'
import {fireEvent,render,screen,waitFor} from '@testing-library/react'
import {expect,it} from 'vitest'
import ImportExportPanel from './ImportExportPanel'
import {countCards,emptyLibrary,type Library} from './data'
function Harness(){const [library,setLibrary]=useState<Library>(emptyLibrary);return <><output aria-label="Owned count">{countCards(library.stock)}</output><output aria-label="Wanted count">{countCards(library.lists.flatMap(l=>l.cards))}</output><ImportExportPanel library={library} disabled={false} onChange={async(next)=>{setLibrary(next);return true}} /></>}
it('reviews a mixed CSV before adding owned/proxy and wanted quantities, then blocks duplicates',async()=>{
 render(<Harness />)
 const csv='Binder Name,Binder Type,Name,Set code,Collector number,Quantity,Foil,Proxy\nBinder,binder,Example,ABC,1,2,foil,true\nWishes,list,Second,ABC,2,3,normal,false'
 fireEvent.change(screen.getByLabelText('Or paste export'),{target:{value:csv}})
 expect(screen.getByLabelText('Owned count')).toHaveTextContent('0')
 fireEvent.click(screen.getByRole('button',{name:'Review import'}))
 expect(screen.getByRole('region',{name:'Import review'})).toHaveTextContent('2 owned copies (2 proxies; 0 deck-bound) · 3 wanted copies')
 fireEvent.click(screen.getByRole('button',{name:'Import owned and wanted copies'}))
 await waitFor(()=>expect(screen.getByLabelText('Owned count')).toHaveTextContent('2'))
 expect(screen.getByLabelText('Wanted count')).toHaveTextContent('3')
 fireEvent.change(screen.getByLabelText('Or paste export'),{target:{value:csv}})
 fireEvent.click(screen.getByRole('button',{name:'Review import'}))
 expect(screen.getByText(/Duplicate import is blocked/)).toBeVisible()
 expect(screen.getByRole('button',{name:'Import owned and wanted copies'})).toBeDisabled()
})
it('shows TXT proxy-loss errors before allowing a download',async()=>{
 render(<Harness />)
 const csv='Name,Set code,Collector number,Quantity,Proxy\nExample,ABC,1,2,true'
 fireEvent.change(screen.getByLabelText('Or paste export'),{target:{value:csv}})
 fireEvent.click(screen.getByRole('button',{name:'Review import'}))
 fireEvent.click(screen.getByRole('button',{name:'Add 2 owned copies'}))
 await waitFor(()=>expect(screen.getByLabelText('Owned count')).toHaveTextContent('2'))
 fireEvent.click(screen.getByRole('checkbox',{name:'Include proxy copies in export'}))
 fireEvent.change(screen.getByLabelText('Export format'),{target:{value:'txt'}})
 fireEvent.click(screen.getByRole('button',{name:'Review export'}))
 expect(screen.getByText(/TXT cannot preserve proxy flags/)).toBeVisible()
 expect(screen.getByRole('button',{name:'Download TXT'})).toBeDisabled()
 fireEvent.change(screen.getByLabelText('Export format'),{target:{value:'csv'}})
 fireEvent.click(screen.getByRole('button',{name:'Review export'}))
 expect(screen.getByRole('button',{name:'Download CSV'})).toBeEnabled()
})
