import {createRoot} from 'react-dom/client'
import {TableEntry} from './guest/TableEntry'
import {Admin} from './admin/Admin'
import './theme.css'
import './guest/budget.css'

const admin = /^\/admin\/?$/.test(location.pathname)
createRoot(document.getElementById('root')!).render(
  <main className={admin ? undefined : 'guest'}>
    {admin ? <>
      <header>
        <span className="brand">Menu<em>Mate</em></span>
        <span>Ресторан</span>
      </header>
      <Admin />
    </> : <TableEntry />}
  </main>
)
