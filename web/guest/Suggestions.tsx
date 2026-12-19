import {useEffect, useRef, useState} from 'react'
import {api, type Dish, type Stage, type Suggestions as Result} from '../api'
import {rubles} from '../cart/Cart'
import {Photo} from './Photo'
import {DishMatch, type MatchProfile} from './DishMatch'
import {Icon} from './Icon'

const stages: [Stage, string][] = [['start','До заказа'], ['main','К основному'], ['dessert','К десерту']]

export function useSuggestions(menu: Dish[] | undefined, body: string, preview = '') {
  const key = preview + ':' + body
  const [response, setResponse] = useState<{body: string, result?: Result}>()
  useEffect(() => {
    if (!menu) return
    const controller = new AbortController()
    const {signal} = controller
    api<Result>(preview ? 'recommend?preview=' + encodeURIComponent(preview) : 'recommend', {method: 'POST', signal, headers: {'Content-Type': 'application/json'}, body})
      .then(result => { if (!signal.aborted) setResponse({body:key, result}) })
      .catch(() => { if (!signal.aborted) setResponse({body:key}) })
    return () => controller.abort()
  }, [body, menu, preview, key])

  const current = response?.body === key ? response : undefined
  const items = current?.result?.items.flatMap(({id, reasons}) => {
    const dish = menu?.find(item => item.id === id)
    return dish?.available ? [{dish, reasons}] : []
  }) ?? []
  return {items, loading: !current, failed: !!current && !current.result}
}

interface Props {
  profile: MatchProfile
  data: ReturnType<typeof useSuggestions>
  stage: Stage
  setStage: (stage: Stage) => void
  disabled: boolean
  add: (id: string) => void
  dislike: (id: string) => void
  exclude?: string
  hidden?: boolean
  toggle?: () => void
}

export function Suggestions({data, stage, setStage, disabled, add, exclude, profile, dislike, hidden, toggle}: Props) {
  if (hidden) return <button className="restore" onClick={toggle}><Icon name="star"/>Показать советы</button>
  const items = data.items.filter(item => item.dish.id !== exclude)
  if (exclude && !items.length) return null
  return <section className="suggestions" aria-label="Для вас" aria-roledescription="карусель">
    <div className="heading">
      <h2><Icon name="star"/>{exclude ? "К этому блюду" : "Для вас"}</h2>
      {!exclude && <select aria-label="Этап заказа" value={stage} onChange={event => setStage(event.target.value as Stage)}>
        {stages.map(([id, name]) =>
          <option key={id} value={id}>{name}</option>)}
      </select>}
      {toggle && <button className="hide-tips" onClick={toggle}>Скрыть</button>}
    </div>
    {data.failed ? <p role="alert">Не удалось загрузить советы. Повторяем запрос…</p>
      : data.loading ? <p role="status">Подбираем блюда…</p>
      : !items.length ? <p role="status">Подходящих дополнений нет. Можно продолжить выбор в меню.</p>
      : <Drum key={stage + ':' + items.map(item => item.dish.id).join(',')}
          items={items} add={add} disabled={disabled} profile={profile} dislike={dislike}/>}
  </section>
}

interface DrumProps extends Pick<Props, 'add' | 'disabled' | 'profile' | 'dislike'> {
  items: Props['data']['items']
}

function Drum({items, add, disabled, profile, dislike}: DrumProps) {
  const [index, setIndex] = useState(0)
  const start = useRef<{x: number, step: number} | null>(null)
  const lastWheel = useRef(-Infinity)
  const count = items.length
  const rotate = (step: number) => setIndex(i => (i + step + count) % count)
  const active = items[index].dish

  return <div className="drum" onKeyDown={event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    if ((event.target as Element).closest('.plus,.dislike')) {
      event.currentTarget.querySelector<HTMLButtonElement>('.arrows button:last-child')?.focus({preventScroll:true})
    }
    rotate(event.key === 'ArrowLeft' ? -1 : 1)
  }}>
    {count > 1 && <div className="arrows">
      <button aria-label="Предыдущий совет" onClick={() => rotate(-1)}><Icon name="arrow"/></button>
      <span aria-live="polite" aria-atomic="true">
        <span className="sr-only">{active.name}, совет </span>{index + 1} / {count}
      </span>
      <button aria-label="Следующий совет" onClick={() => rotate(1)}><Icon name="arrow"/></button>
    </div>}
    <div className="reel" data-count={count}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('button')) return
        const side = (event.target as Element).closest('article')?.dataset.side
        start.current = {x:event.clientX, step:side === 'prev' ? -1 : side === 'next' ? 1 : 0}
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerCancel={() => { start.current = null }}
      onPointerUp={event => {
        if (start.current === null || !event.isPrimary) return
        const {x, step} = start.current
        const distance = event.clientX - x
        start.current = null
        if (Math.abs(distance) > 32) rotate(distance < 0 ? 1 : -1)
        else if (step) rotate(step)
      }}
      onWheel={event => {
        if (event.ctrlKey || Math.abs(event.deltaX) < Math.max(12, Math.abs(event.deltaY))) return
        if (event.timeStamp - lastWheel.current > 350) rotate(Math.sign(event.deltaX))
        lastWheel.current = event.timeStamp
      }}>
      {items.map(({dish, reasons}, i) => {
        const offset = (i - index + count) % count
        const side = offset === 0 ? 'active' : offset === 1 ? 'next' : offset === count - 1 ? 'prev' : 'hidden'
        return <article key={dish.id} className="suggestion" data-side={side} data-dish={dish.id}
          aria-hidden={i !== index}>
          <Photo dish={dish}/>
          <div className="suggestion-body">
            {dish.confirmed ? <DishMatch dish={dish} profile={profile}/>
              : <small className="warning">Состав не подтверждён</small>}
            <h3>{dish.name}</h3>
            <p>{reasons.join('. ').replaceAll(' ₽', '\u00a0₽')}</p>
            <div className="offer">
              <strong>{rubles(dish.price)}</strong>
              {i === index && <button className="dislike" onClick={() => dislike(dish.id)}
                aria-label={'Скрыть из рекомендаций · ' + dish.name}><Icon name="dislike"/></button>}
              {i === index && <button className="plus" disabled={disabled} onClick={() => add(dish.id)}
                aria-label={'Добавить ' + dish.name + ' за ' + rubles(dish.price)}><Icon name="plus"/></button>}
            </div>
          </div>
        </article>
      })}
    </div>
  </div>
}
