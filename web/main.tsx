import {createRoot} from 'react-dom/client'
import {Guest} from './guest/Guest'
import {Admin} from './admin/Admin'
import './theme.css'

const admin = /^\/admin\/?$/.test(location.pathname)
const table = new URLSearchParams(location.search).get('table') || '7'
createRoot(document.getElementById('root')!).render(
  <main className={admin ? undefined : 'guest'}>
    {admin ? <>
      <header>
        <span className="brand">Menu<em>Mate</em></span>
        <span>Ресторан</span>
      </header>
      <Admin />
    </> : <Guest table={table} />}
  </main>
)
