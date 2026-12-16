import type {Dish} from '../api'

interface Props {
  dishes: Dish[]
  onRemove: (index: number) => void
}

export function Cart({dishes, onRemove}: Props) {
  const total = dishes.reduce((sum, item) => sum + item.price, 0)
  return <section className="cart">
    <h2>Мой заказ <span>{total} ₽</span></h2>
    {!dishes.length && <p>Выберите первое блюдо в меню.</p>}
    {dishes.map((dish, index) => <div className="row" key={index}>
      <strong>{dish.name}{!dish.available && ' · Закончилось'}</strong>
      <span>{dish.price} ₽</span>
      <button className="quiet" onClick={() => onRemove(index)} aria-label={'Убрать ' + dish.name}>Убрать</button>
    </div>)}
  </section>
}
