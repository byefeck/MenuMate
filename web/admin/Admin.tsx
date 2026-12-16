import {useState, useEffect} from 'react'
import {api, type Dish} from '../api'

export function Admin() {
  const [menu, setMenu] = useState<Dish[]>([])
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api<Dish[]>('menu').then(setMenu).catch(() => setError('Не удалось загрузить меню'))
  }, [])
  async function toggle(item: Dish) {
    setBusy(true)
    setError('')
    try {
      await api('admin/menu/' + item.id, {
        method:'PATCH',
        headers:{'Content-Type':'application/json', Authorization:'Bearer ' + token},
        body: JSON.stringify({available:!item.available})
      })
      setMenu(await api<Dish[]>('menu'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка изменения меню')
    } finally { setBusy(false) }
  }
  return <>
    <p className="eyebrow">Управление меню</p>
    <h1>Наличие блюд</h1>
    <label>Ключ администратора <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} /></label>
    <p>Без ключа доступен только просмотр.</p>
    {error && <p role="alert">{error}</p>}
    {menu.map(item => <div className="row" key={item.id}>
      <div className="name"><strong>{item.name}</strong>
        <small>{item.available ? 'В наличии' : 'В стоп-листе'}</small></div>
      <button disabled={!token || busy} onClick={() => toggle(item)}>
        {item.available ? 'В стоп-лист' : 'Вернуть'}
      </button>
    </div>)}
  </>
}
