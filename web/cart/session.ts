import {api, type Id, type OrderCart, type Visit} from '../api'

function post(data: unknown): RequestInit {
  return {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)}
}

export async function join(table: string, signal: AbortSignal) {
  const {guestId, restaurantId} = await api<Visit>('join', {...post({table}), signal})
  return {
    guestId, restaurantId,
    read: (signal: AbortSignal) => api<OrderCart>('cart', {signal}),
    add: (dishId: string, omit: string[]) => api<OrderCart>('cart', post({dishId, qty: 1, omit})),
    remove: (id: Id) => api<OrderCart>('cart/' + encodeURIComponent(id), {method: 'DELETE'})
  }
}

export type Session = Awaited<ReturnType<typeof join>>
