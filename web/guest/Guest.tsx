import {useState} from 'react'
import type {Dish} from '../api'
import {Cart, rubles} from '../cart/Cart'
import {Suggestions} from './Suggestions'
import {useOrder} from './useOrder'
import {Budget} from './Budget'
import {Garnish} from './Garnish'

const categories: Record<string, string> = {
  main: 'Основные блюда', starter: 'Закуски', side: 'Гарниры',
  drink: 'Напитки', dessert: 'Десерты', wine: 'Вино'
}

export function Guest({table}: {table: string}) {
  const {session, snapshot, mine, stage, setStage, busy, error, message, add, remove} = useOrder(table)
  const [budget, setBudget] = useState('1500')
  const [limit, setLimit] = useState(5)
  const [enabled, setEnabled] = useState(true)
  const [adult, setAdult] = useState(false)
  const [peanut, setPeanut] = useState(false)
  const [category, setCategory] = useState('')

  if (!snapshot || !session) return error ? <p role="alert">{error}</p> : <p role="status">Загружаем меню и заказ…</p>

  const {menu, cart} = snapshot
  const visible = menu.filter(d => adult || !(d.alcohol || d.category === 'wine'))
  const groups = [...new Set(visible.map(d => d.category))]
  const current = groups.includes(category) ? category : ''
  const conflict = (dish: Dish) => peanut && (!dish.confirmed || dish.allergens.includes('арахис'))
  const disabled = busy || !!error

  return <>
    <header>
      <div className="identity">
        <span className="brand">Menu<em>Mate</em></span>
        <h1 className="sample">Учебное меню</h1>
      </div>
      <span className="table">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 11 6 5h12l3 6v2H3zM6 13l-1 7m13-7 1 7M3 11h18"/>
        </svg>
        Столик {table}
      </span>
      <Budget budget={budget} spent={cart.myTotal} onChange={setBudget}/>
    </header>
    <div className="layout">
    <aside>
      <Cart cart={cart} menu={menu} guestId={session.guestId} temporary={session.temporary}
        disabled={disabled} onRemove={remove} budget={budget}/>
      <div className="preferences">
        <details open={window.matchMedia('(min-width: 900px)').matches}>
          <summary>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>
            </svg>
            Настройки <span>Вкус · кислое</span>
          </summary>
          <label>Количество советов <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
            {[1,2,3,4,5].map(n => <option key={n}>{n}</option>)}
          </select></label>
          <label><input type="checkbox" checked={peanut} onChange={e => setPeanut(e.target.checked)}/> Аллергия на арахис</label>
          <label><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)}/> Мне есть 18 лет</label>
        </details>
      </div>
    </aside>
    <div className="catalog">
      {(error || message) && <p className="notice" role="alert">{error || message}</p>}
      <Suggestions menu={menu} stage={stage} setStage={setStage}
        personal={mine.flatMap(line => Array<string>(line.qty).fill(line.dishId))}
        budget={budget} limit={limit} adult={adult} peanut={peanut}
        enabled={enabled} toggle={() => setEnabled(!enabled)} disabled={disabled} add={add}/>
      <section aria-label="Меню">
        <h2>Меню</h2>
        <nav className="categories" aria-label="Категории меню">
          {['', ...groups].map(group => <button key={group} aria-pressed={current === group}
            onClick={() => setCategory(group)}>{group ? categories[group] ?? group : 'Все'}</button>)}
        </nav>
        <div className="dishes" key={current}>
          {visible.filter(d => !current || d.category === current).map(dish =>
            <article key={dish.id} className="dish">
              {dish.photo ? <img className="thumb" src={dish.photo} alt="" loading="lazy"/>
                : <Garnish id={dish.id}/>}
              <div>
                <h3>{dish.name}</h3>
                <p>{dish.ingredients.join(', ')}</p>
                {!dish.confirmed && <small>Состав не подтверждён</small>}
                {dish.confirmed && conflict(dish) && <small>Содержит арахис</small>}
                {!dish.available && <small>Закончилось</small>}
              </div>
              <strong>{rubles(dish.price)}</strong>
              <button disabled={disabled || !dish.available || conflict(dish)}
                aria-label={'Добавить ' + dish.name} onClick={() => add(dish.id)}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 10h14M10 3v14"/></svg>
              </button>
            </article>)}
        </div>
      </section>
    </div>
    </div>
  </>
}
