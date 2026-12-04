import React from 'react'
import ReactDOM from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles.css'

// Offer updates explicitly so active edits are not interrupted.
const update = registerSW({ onNeedRefresh() {
  if(document.querySelector('.app-update-notice'))return
  const notice=document.createElement('div');notice.className='app-update-notice';notice.setAttribute('role','status')
  const text=document.createElement('span');text.textContent='Update ready. Save your edits before reloading.'
  const reload=document.createElement('button');reload.textContent='Reload update';reload.onclick=()=>{if(window.confirm('Reload to install the update? Finish or save current edits first.'))void update(true)}
  const later=document.createElement('button');later.textContent='Later';later.onclick=()=>notice.remove()
  notice.append(text,reload,later);document.body.append(notice)
} })
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
)
