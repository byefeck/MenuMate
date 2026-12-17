import {useState} from 'react'
import type {Dish, Id, OrderCart} from '../api'

interface Props {
  cart: OrderCart
  menu: Dish[]
  guestId: Id
  temporary: boolean
  disabled: boolean
  budget: string
  onRemove: (id: Id) => void
}

export const rubles = (value: number) => value.toLocaleString('ru-RU') + ' ₽'

export function Cart({cart, menu, guestId, temporary, disabled, budget, onRemove}: Props) {
  const [whole, setWhole] = useState(false)
  const lines = cart.lines.filter(line => whole || line.guestId === guestId)
  const remaining = Number(budget) - cart.myTotal
  return <section className="cart" aria-label="Заказ">
    <div className="scope">
      <button aria-pressed={!whole} onClick={() => setWhole(false)}>Мой заказ</button>
      <button aria-pressed={whole} onClick={() => setWhole(true)}>Весь стол</button>
    </div>
    {!lines.length && <p className="empty">
      <svg width="68" height="48" viewBox="0 0 68 48" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 34a25 22 0 0 1 50 0M3 35h62l-6 5H9zM16 28q2-7 10-10M31 12a4 4 0 1 1 6 0M8 13h8m-4-4v8M53 6h6m-3-3v6"/>
      </svg>
      {whole ? 'За столом пока нет заказов.' : 'Выберите первое блюдо в меню.'}
    </p>}
    {lines.map(line => {
      const dish = menu.find(d => d.id === line.dishId)
      const name = dish?.name ?? line.dishId
      const mine = line.guestId === guestId
      return <div key={line.id} className="line">
        <div>{name}{line.qty > 1 && ' × ' + line.qty}
          {whole && <small>{mine ? 'Мой заказ' : 'Другой гость'}</small>}
          {!dish?.available && <small>Закончилось</small>}
        </div>
        <strong>{rubles(line.unitPrice * line.qty)}</strong>
        {mine && <button aria-label={'Убрать ' + name} disabled={disabled} onClick={() => onRemove(line.id)}>
          <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="m4 4 10 10M14 4 4 14"/>
          </svg>
        </button>}
      </div>
    })}
    <div role="status" aria-atomic="true">
      <div className="total">
        <span>{whole ? 'Итого за стол' : 'Итого'}</span>
        <strong>{rubles(whole ? cart.total : cart.myTotal)}</strong>
      </div>
      {budget && <div className="sr-only">
        <span>{remaining < 0 ? 'Сверх бюджета' : 'Осталось'}{whole && ' у вас'}</span>
        <strong>{rubles(Math.abs(remaining))}</strong>
      </div>}
    </div>
    {temporary && <small>Временная корзина · Только в этой вкладке</small>}
  </section>
}
