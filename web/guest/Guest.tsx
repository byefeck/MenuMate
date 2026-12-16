import {useEffect, useState} from 'react'
import {api, type Dish, type Stage, type Suggestions} from '../api'
import {Cart} from '../cart/Cart'

const stages: [Stage, string][] = [['start','До заказа'], ['main','К основному'], ['dessert','К десерту']]

export function Guest() {
  const [menu, setMenu] = useState<Dish[]>([])
  const [cart, setCart] = useState<string[]>(['fish'])
  const [stage, setStage] = useState<Stage>('main')
  const [budget, setBudget] = useState('1500')
  const [limit, setLimit] = useState(5)
  const [enabled, setEnabled] = useState(true)
  const [adult, setAdult] = useState(false)
  const [peanut, setPeanut] = useState(false)
  const [result, setResult] = useState<Suggestions>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const {signal} = controller
    let timer: number | undefined
    async function refresh() {
      try {
        const [dishes, suggestions] = await Promise.all([
          api<Dish[]>('menu', {signal}),
          api<Suggestions>('recommend', {
            method:'POST', signal, headers:{'Content-Type':'application/json'},
            body: JSON.stringify({cart, stage, budget:budget === '' ? null : Number(budget),
              limit, enabled, adult, likes:['кислое'], allergies:peanut ? ['арахис'] : []})
          })
        ])
        if (!signal.aborted) {
          setMenu(dishes)
          setResult(suggestions)
          setError('')
        }
      } catch {
        if (!signal.aborted) setError('Не удалось обновить меню. Повторяем запрос…')
      } finally {
        if (!signal.aborted) timer = window.setTimeout(refresh, 2000)
      }
    }
    setResult(undefined)
    refresh()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [cart, stage, budget, limit, enabled, adult, peanut])

  const find = (id: string) => menu.find(dish => dish.id === id)
  const ordered = cart.map(find).filter((dish): dish is Dish => !!dish)
  async function add(id: string) {
    setMessage('')
    try {
      const current = await api<Dish[]>('menu')
      const dish = current.find(item => item.id === id)
      if (!dish?.available) return setMessage('Эта позиция закончилась')
      setCart(prev => [...prev, id])
      if (dish.category === 'main') setStage('main')
    } catch { setMessage('Не удалось проверить наличие') }
  }
  return <>
    <p className="eyebrow">Учебное меню · Любимый вкус — кислое</p>
    <h1>Ваш выбор</h1>
    <div className="settings">
      <label>Бюджет, ₽ <input type="text" inputMode="numeric" placeholder="Без лимита"
        value={budget} onChange={e => setBudget(e.target.value.replace(/\D/g,'').slice(0,7))}/></label>
      <label>До <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
        {[1,2,3,4,5].map(n => <option key={n}>{n}</option>)}
      </select> советов</label>
      <label><input type="checkbox" checked={peanut} onChange={e => setPeanut(e.target.checked)}/> Аллергия на арахис</label>
      <label><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)}/> Мне есть 18 лет</label>
    </div>
    <Cart dishes={ordered} onRemove={index => {
      setCart(prev => prev.filter((_, i) => i !== index))
      if (cart.length === 1) setStage('start')
    }}/>
    <div className="row">
      <strong>{result?.remaining != null && (result.remaining < 0 ?
        'Сверх бюджета ' + -result.remaining + ' ₽' : 'Осталось ' + result.remaining + ' ₽')}</strong>
      <button className="quiet" onClick={() => setEnabled(!enabled)}>{enabled ? 'Отключить советы' : 'Включить советы'}</button>
    </div>
    {(error || message) && <p role="alert">{error || message}</p>}
    {enabled && <section>
      <h2>Для вас</h2>
      <nav>{stages.map(([id, name]) =>
        <button key={id} aria-pressed={id === stage} onClick={() => setStage(id)}>{name}</button>)}</nav>
      {result?.status === 'empty' && <p>Подходящих дополнений нет. Можно продолжить выбор в меню.</p>}
      <div className="rail">{!error && result?.items.map(({id,reasons}) => {
        const item = find(id)
        if (!item?.available) return null
        return <article key={id}>
          {item.photo && <img src={item.photo} alt=""/>}
          <h3>{item.name}</h3>
          <p>{reasons.join('. ')}</p>
          <button onClick={() => add(id)}>Добавить · {item.price} ₽</button>
        </article>
      })}</div>
    </section>}
    <section>
      <h2>Меню</h2>
      {menu.filter(d => adult || !(d.alcohol || d.category === 'wine')).map(dish => {
        const conflict = peanut && (!dish.confirmed || dish.allergens.includes('арахис'))
        return <div key={dish.id} className="row">
          {dish.photo && <img className="thumb" src={dish.photo} alt=""/>}
          <div className="name"><strong>{dish.name}</strong>
            <small>{!dish.confirmed ? 'Состав не подтверждён' : conflict ? 'Содержит арахис' : dish.ingredients.join(', ')}</small>
          </div>
          <button disabled={!dish.available || conflict} aria-label={'Добавить ' + dish.name} onClick={() => add(dish.id)}>
            {dish.available ? '+ ' + dish.price + ' ₽' : 'Закончилось'}
          </button>
        </div>
      })}
    </section>
  </>
}
