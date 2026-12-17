import {api, ApiError, type CartLine, type Dish, type Id, type OrderCart, type Visit} from '../api'

export interface Session {
  guestId: Id
  temporary: boolean
  read: (signal: AbortSignal) => Promise<OrderCart>
  add: (dish: Dish) => Promise<OrderCart>
  remove: (lineId: Id) => Promise<OrderCart>
}

export function post(data: unknown): RequestInit {
  return {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)}
}

function missingRoute(error: unknown) {
  return error instanceof ApiError && error.status === 404 && error.message === 'Not Found'
}

export async function join(table: string, signal: AbortSignal): Promise<Session> {
  const read = (signal: AbortSignal) => api<OrderCart>('cart', {signal})
  try {
    const {guestId} = await api<Visit>('join', {...post({table}), signal})
    return {
      guestId, temporary: false, read,
      add: dish => api<OrderCart>('cart', post({dishId: dish.id, qty: 1, omit: []})),
      remove: id => api<OrderCart>('cart/' + encodeURIComponent(id), {method: 'DELETE'})
    }
  } catch (error) {
    // Только исходный каркас FastAPI без обоих маршрутов.
    if (!missingRoute(error)) throw error
    try {
      await read(signal)
    } catch (cartError) {
      if (missingRoute(cartError)) return temporarySession()
      throw cartError
    }
    throw error
  }
}

// Временный адаптер до подключения API №2. Одна вкладка, без сохранения.
function temporarySession(): Session {
  const guestId = 'local'
  let lines: CartLine[] = []
  let nextId = 1
  async function read() {
    const total = lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0)
    return {lines, myTotal: total, total}
  }
  return {
    guestId, temporary: true, read,
    add(dish) {
      lines = [...lines, {id: nextId++, guestId, dishId: dish.id, qty: 1, omit: [], unitPrice: dish.price}]
      return read()
    },
    remove(id) {
      lines = lines.filter(line => line.id !== id)
      return read()
    }
  }
}
