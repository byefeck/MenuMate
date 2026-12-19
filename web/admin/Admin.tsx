import tableCode from '../guest/table7.png'
import {useState, useEffect} from 'react'
import {api, type Dish} from '../api'

type Limit = 3 | 5

export function Admin() {
  const [menu, setMenu] = useState<Dish[]>([])
  const [limit, setLimit] = useState<Limit | null>(null)
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api<Dish[]>('menu').then(setMenu).catch(() => setError('Не удалось загрузить меню'))
    api<{limit: Limit}>('rules').then(rules => setLimit(rules.limit))
      .catch(() => setError('Не удалось загрузить лимит рекомендаций'))
  }, [])
  async function save(change: {limit: Limit} | {item: Dish}) {
    setBusy(true)
    setError('')
    try {
      const options = {
        method:'PATCH',
        headers:{'Content-Type':'application/json', Authorization:'Bearer ' + token},
      }
      if ('limit' in change) {
        const rules = await api<{limit: Limit}>('admin/rules', {...options, body: JSON.stringify(change)})
        setLimit(rules.limit)
      } else {
        const {item} = change
        await api('admin/menu/' + item.id, {
          ...options, body: JSON.stringify({available: !item.available})
        })
        setMenu(await api<Dish[]>('menu'))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить изменения')
    } finally { setBusy(false) }
  }
  return <>
    <p className="eyebrow">Управление меню</p>
    <h1>Настройки ресторана</h1>
    <label>Ключ администратора <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} /></label>
    <p>Без ключа доступен только просмотр.</p>
    {error && <p role="alert">{error}</p>}
    <div className="row">
      <strong>Максимум рекомендаций</strong>
      <div className="settings" role="group" aria-label="Максимум рекомендаций">
        {([3, 5] as const).map(value => <label key={value}>
          <input type="radio" name="limit" checked={limit === value}
            disabled={!token || busy || limit === null} onChange={() => save({limit: value})} /> {value}
        </label>)}
      </div>
    </div>
    <p><a href={tableCode} target="_blank" rel="noreferrer">Открыть QR-код стола №7 для печати</a></p>
    <h2>Наличие блюд</h2>
    {menu.map(item => <div className="row" key={item.id}>
      <div className="name"><strong>{item.name}</strong>
        <small>{item.available ? 'В наличии' : 'В стоп-листе'}</small></div>
      <button disabled={!token || busy} onClick={() => save({item})}>
        {item.available ? 'В стоп-лист' : 'Вернуть'}
      </button>
    </div>)}
  </>
}
