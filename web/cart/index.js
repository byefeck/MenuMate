// №5. Сигнатура для подключения к экрану №1. Первый рендер без действий.
export function renderCart(root, {cart, menu, guestId, onRemove, onDessert, onConfirm}) {
  root.textContent = 'Пример корзины · Мой заказ ' + cart.myTotal + ' ₽ · Весь стол ' + cart.total + ' ₽';
}
