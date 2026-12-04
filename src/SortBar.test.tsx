import { fireEvent,render,screen } from '@testing-library/react'
import { expect,it,vi } from 'vitest'
import SortBar from './SortBar'
import { defaultView } from './inventory-view'
it('opens the compact controls, defaults price to descending, changes groups and restores focus on Escape',()=>{
 const onChange=vi.fn()
 render(<SortBar value={defaultView} onChange={onChange}/> )
 fireEvent.click(screen.getByRole('button',{name:'Sort and group cards'}))
 expect(screen.getByLabelText('Sort cards by')).toBeVisible()
 fireEvent.change(screen.getByLabelText('Sort cards by'),{target:{value:'price'}})
 expect(onChange).toHaveBeenLastCalledWith({...defaultView,sort:'price',direction:'desc'})
 fireEvent.change(screen.getByLabelText('Group cards by'),{target:{value:'set'}})
 expect(onChange).toHaveBeenLastCalledWith({...defaultView,group:'set'})
 fireEvent.keyDown(screen.getByRole('group',{name:'Card sorting and grouping'}),{key:'Escape'})
 expect(screen.getByRole('button',{name:'Sort and group cards'})).toHaveFocus()
})
