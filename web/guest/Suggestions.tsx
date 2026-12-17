import {Garnish} from './Garnish'
import {useEffect, useRef, useState} from 'react'
import {api, type Dish, type Stage, type Suggestions as Result} from '../api'
import {rubles} from '../cart/Cart'

const stages: [Stage, string][] = [['start','До заказа'], ['main','К основному'], ['dessert','К десерту']]

interface Props {
  menu: Dish[]
  stage: Stage
  setStage: (stage: Stage) => void
  personal: string[]
  budget: string
  limit: number
  adult: boolean
  peanut: boolean
  enabled: boolean
  toggle: () => void
  disabled: boolean
  add: (id: string) => void
}

export function Suggestions({menu, stage, setStage, personal, budget, limit, adult, peanut,
  enabled, toggle, disabled, add}: Props) {
  const [result, setResult] = useState<Result>()
  const [failed, setFailed] = useState(false)
  const rail = useRef<HTMLDivElement>(null)
  const body = JSON.stringify({cart: personal, stage, budget: budget === '' ? null : Number(budget),
    limit, enabled, adult, likes: ['кислое'], allergies: peanut ? ['арахис'] : []})

  useEffect(() => {
    setResult(undefined)
    setFailed(false)
    if (rail.current) rail.current.scrollLeft = 0
  }, [body])

  useEffect(() => {
    const controller = new AbortController()
    const {signal} = controller
    api<Result>('recommend', {method: 'POST', signal, headers: {'Content-Type': 'application/json'}, body})
      .then(data => {
        if (!signal.aborted) {
          setResult(data)
          setFailed(false)
        }
      })
      .catch(() => { if (!signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [body, menu])

  function scroll(direction: number) {
    const strip = rail.current
    if (strip?.firstElementChild) strip.scrollBy({left: direction * strip.firstElementChild.clientWidth})
  }

  const items = result?.items.flatMap(({id, reasons}) => {
    const dish = menu.find(d => d.id === id)
    return dish?.available ? [{dish, reasons}] : []
  }) ?? []

  return <section className="suggestions" aria-label="Для вас">
    <div className="heading">
      <h2>Для вас
        <svg width="35" height="35" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
          <path d="M14 5Q15 18 27 19 15 21 14 34 12 21 1 19 12 18 14 5ZM28 0Q29 7 35 8 29 9 28 16 27 9 21 8 27 7 28 0Z"/>
        </svg>
      </h2>
      <button className="toggle" role="switch" aria-checked={enabled} onClick={toggle}>Советы</button>
    </div>
    {enabled && <>
      <div className="stagebar">
        <nav aria-label="Этап заказа">{stages.map(([id, name]) =>
          <button key={id} aria-pressed={id === stage} onClick={() => setStage(id)}>{name}</button>)}</nav>
        {!failed && items.length > 2 && <div className="arrows">
          {[-1, 1].map(n => <button key={n} onClick={() => scroll(n)}
            aria-label={n < 0 ? 'Предыдущий совет' : 'Следующий совет'}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor"
              strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 10h12m-5-5 5 5-5 5" transform={n < 0 ? 'rotate(180 10 10)' : undefined}/>
            </svg>
          </button>)}
        </div>}
      </div>
      {failed ? <p role="alert">Не удалось загрузить советы. Повторяем запрос…</p>
        : !result ? <p role="status">Подбираем блюда…</p>
        : !items.length ? <p role="status">Подходящих дополнений нет. Можно продолжить выбор в меню.</p>
        : <div className="rail" ref={rail}>
          {items.map(({dish, reasons}) =>
            <article key={dish.id} className="suggestion" data-dish={dish.id}>
              <div className="description">
                {dish.photo ? <img src={dish.photo} alt=""/> : <Garnish id={dish.id}/>}
                <h3>{dish.name}</h3>
                <p>{reasons.join('. ').replaceAll(' ₽', '\u00a0₽')}</p>
              </div>
              <div className="offer">
                <strong>{rubles(dish.price)}</strong>
                <button disabled={disabled} onClick={() => add(dish.id)}
                  aria-label={'Добавить ' + dish.name + ' за ' + rubles(dish.price)}>
                  <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor"
                    strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M2 8h12M8 2v12"/></svg>
                  Добавить
                </button>
              </div>
            </article>)}
        </div>}
    </>}
  </section>
}
