import {useEffect, useState} from 'react'
import {api, ApiError, type Dish, type Id, type OrderCart, type Stage} from '../api'
import {join, type Session} from '../cart/session'

interface Snapshot {
  menu: Dish[]
  cart: OrderCart
}

const unavailable = 'Блюдо закончилось. Выберите другое в меню.'

export function useOrder(table: string) {
  const [session, setSession] = useState<Session>()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [selectedStage, setStage] = useState<Stage>()

  useEffect(() => {
    if (busy) return
    const controller = new AbortController()
    const {signal} = controller
    let timer: number
    async function refresh() {
      try {
        if (!session) {
          const visit = await join(table, signal)
          if (!signal.aborted) setSession(visit)
          return
        }
        const [menu, cart] = await Promise.all([api<Dish[]>('menu', {signal}), session.read(signal)])
        if (!signal.aborted) {
          setSnapshot({menu, cart})
          setError('')
        }
      } catch {
        if (!signal.aborted) setError(session
          ? 'Не удалось обновить меню и заказ. Повторяем запрос…'
          : 'Не удалось подключиться к столу. Повторяем запрос…')
      } finally {
        if (!signal.aborted) timer = window.setTimeout(refresh, 2000)
      }
    }
    refresh()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [session, table, busy])

  const menu = snapshot?.menu ?? []
  const mine = snapshot?.cart.lines.filter(line => line.guestId === session?.guestId) ?? []
  const hasMain = mine.some(line => menu.some(d => d.id === line.dishId && d.category === 'main'))
  const stage = selectedStage ?? (hasMain ? 'main' : 'start')

  // При записи останавливаем опрос. После ответа (включая 409) сразу читаем свежие данные.
  async function change(action: (visit: Session) => Promise<OrderCart | undefined>) {
    if (!session || !snapshot || busy || error) return
    setBusy(true)
    setMessage('')
    try {
      const cart = await action(session)
      if (!cart) {
        setMessage(unavailable)
        return
      }
      setSnapshot({menu, cart})
      if (!cart.lines.some(line => line.guestId === session.guestId)) setStage(undefined)
      return true
    } catch (e) {
      setMessage(e instanceof ApiError && e.status === 409
        ? unavailable
        : 'Не удалось изменить заказ. Проверьте корзину и попробуйте снова.')
    } finally {
      setBusy(false)
    }
  }

  function add(id: string, omit: string[] = []) {
    return change(async visit => {
      const current = await api<Dish[]>('menu')
      const dish = current.find(item => item.id === id)
      if (!dish?.available) return
      const cart = await visit.add(dish.id, omit)
      if (dish.category === 'main') setStage(undefined)
      return cart
    })
  }

  function remove(id: Id) {
    if (mine.some(line => line.id === id)) return change(visit => visit.remove(id))
  }

  return {session, snapshot, mine, stage, setStage, busy, error, message, add, remove}
}
