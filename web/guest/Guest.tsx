import {useRef, useState} from 'react'
import {api, type Dish} from '../api'
import {Cart, rubles} from '../cart/Cart'
import {Suggestions, useSuggestions} from './Suggestions'
import {useOrder} from './useOrder'
import {usePreferences} from './usePreferences'
import {Budget} from './Budget'
import {DishMatch} from './DishMatch'
import {Photo} from './Photo'
import {Icon} from './Icon'
import {Overlay} from './Overlay'
import {PreferenceList, allergyNames, allergyWarning, normalize, removableConflict, withInput} from './Allergies'

const categories = {
  main: 'Горячее', starter: 'Закуски', side: 'Гарниры',
  drink: 'Напитки', dessert: 'Десерты', wine: 'Вино'
}

type Tab = 'all' | 'personal' | 'profile'
type Panel = {type: 'cart'} | {type: 'dish', id: string, omit: string[]}

export function Guest({table, username}: {table: string, username: string}) {
  const {session, snapshot, mine, stage, setStage, busy, error, message, add, remove} = useOrder(table)
  const preferences = usePreferences(session)
  const {allergies = [], tastes = [], hidden = [], budget = ''} = preferences ?? {}
  const limit = budget === '' ? null : Number(budget)

  const [showTips, setShowTips] = useState(true)
  const [adult, setAdult] = useState(false)
  const [excludeText, setExcludeText] = useState('')
  const exclude = withInput([], excludeText)
  const [draft, setDraft] = useState('')
  const [tasteDraft, setTasteDraft] = useState('')
  const [tab, setTab] = useState<Tab>('personal')
  const personal = tab === 'personal'
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [panel, setPanel] = useState<Panel>()
  const [ai, setAi] = useState<{query:string, ids?:string[], failed?:boolean}>()
  const pending = useRef<AbortController | null>(null)
  function resetSearch(value:string) {
    pending.current?.abort()
    setAi(undefined)
    setQuery(value)
  }
  async function ask() {
    if (!query.trim()) return
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setCategory('')
    setAi({query})
    try {
      const result = await api<{ids:string[]}>('search', {method:'POST',
        signal:controller.signal, headers:{'Content-Type':'application/json'},
        body: JSON.stringify({query:query.trim(), adult})})
      if (!controller.signal.aborted) setAi({query, ids: result.ids})
    } catch {
      if (!controller.signal.aborted) setAi({query, failed:true})
    }
  }
  const preview = panel?.type === 'dish' ? panel.id : ''
  const body = JSON.stringify({
    cart: mine.flatMap(line => Array<string>(line.qty).fill(line.dishId)),
    stage, budget: limit, limit: 3, enabled: showTips, adult,
    likes: tastes, allergies, hidden, exclude
  })
  const data = useSuggestions(preferences && personal && showTips ? snapshot?.menu : undefined, body)
  const detail = useSuggestions(preferences && preview && showTips ? snapshot?.menu : undefined, body, preview)

  if (!snapshot || !session || !preferences) return error ? <p role="alert">{error}</p> : <p role="status">Загружаем меню и заказ…</p>

  const {menu, cart} = snapshot
  const {update} = preferences
  const eligible = menu.filter(d => adult || !(d.alcohol || d.category === 'wine'))
  const catalog = eligible.filter(d => !hidden.includes(d.id))
  const matchesTaste = (dish: Dish) => dish.tags.some(tag => tastes.includes(normalize(tag)))
  const visible = personal ? catalog.filter(d => d.available && !allergyWarning(d, exclude) &&
    (limit === null || d.price <= limit - cart.myTotal) &&
    !allergyWarning(d, allergies))
    .sort((a,b) => Number(matchesTaste(b)) - Number(matchesTaste(a))) : catalog
  const groups = ['', ...new Set(visible.map(d => d.category))]
  const current = groups.includes(category) ? category : ''
  const search = normalize(query).replaceAll('ё', 'е')
  const smart = ai?.ids
  const results = smart ? smart.flatMap(id => visible.filter(d => d.id===id && d.available &&
    !allergyWarning(d, allergies) && !allergyWarning(d, exclude) && (!current || d.category===current)))
    : visible.filter(dish => (!current || dish.category === current) &&
    (!search || [dish.name, ...dish.ingredients, ...dish.tags].some(value =>
      normalize(value).replaceAll('ё', 'е').includes(search))))
  const selected = panel?.type === 'dish' ? eligible.find(d => d.id === panel.id) : undefined
  const disabled = busy || !!error
  const conflict = (dish: Dish) => !!allergyWarning(dish, allergies)
  const canRequest = (dish: Dish, omit: string[]) => !conflict(dish) ||
    (removableConflict(dish, allergies) && allergyNames(dish, allergies).every(name => omit.map(normalize).includes(name)))
  const warning = (dish: Dish) => !dish.available ? 'Закончилось'
    : !dish.confirmed ? 'Состав не подтверждён' : allergyWarning(dish, allergies)
  const alert = error || message || preferences.warning
  const notice = alert && <p className="notice" role="alert">{alert}</p>

  function commitDrafts(kind?: 'taste' | 'allergy') {
    const addTastes = kind !== 'allergy' && tasteDraft
    const addAllergies = kind !== 'taste' && draft
    if (!addTastes && !addAllergies) return
    update({
      tastes: addTastes ? withInput(tastes, tasteDraft) : tastes,
      allergies: addAllergies ? withInput(allergies, draft) : allergies
    })
    if (addTastes) setTasteDraft('')
    if (addAllergies) setDraft('')
  }

  async function order(id: string, omit: string[] = []) {
    const dish = menu.find(item => item.id === id)
    if (!dish || hidden.includes(id) || !canRequest(dish, omit)) return
    if (!await add(id, omit)) return
    setPanel(previous => previous === panel ? undefined : previous)
    if (dish.category === 'main') window.scrollTo({top: 0})
  }

  function navigate(next: Tab) {
    if (tab === 'profile') commitDrafts()
    setTab(next)
    resetSearch('')
    setCategory('')
    window.scrollTo({top:0})
  }

  function dislike(id: string) {
    update({hidden: [...new Set([...hidden, id])]})
    if (panel?.type === 'dish' && panel.id === id) setPanel(undefined)
  }

  const profile = {allergies, tastes}
  const recommendations = {data, stage, setStage, disabled, add: order, profile, dislike}
  const quantity = mine.reduce((sum, line) => sum + line.qty, 0)
  const brand = <span className="wordmark">По<em>Вкусу</em></span>
  return <>
    <header>
      <div><h1>{brand}</h1><small>Столик {table} · Демо</small></div>
      <Budget budget={budget} spent={cart.myTotal} onChange={budget => update({budget})}/>
      <button className="basket" aria-label={'Мой заказ · ' + rubles(cart.myTotal)}
        aria-haspopup="dialog" onClick={() => {if (tab === 'profile') commitDrafts(); setPanel({type:'cart'})}}>
        <Icon name="bag"/>
        {quantity > 0 && <span key={quantity}>{quantity}</span>}
      </button>
    </header>
    <nav className="dock" aria-label="Навигация">
      <button aria-current={tab === 'all' ? 'page' : undefined} onClick={() => navigate('all')}>
        <Icon name="menu"/>Всё меню
      </button>
      <button aria-current={personal ? 'page' : undefined} onClick={() => navigate('personal')}>
        <Icon name="star"/>Рекомендации
      </button>
      <button aria-current={tab === 'profile' ? 'page' : undefined} onClick={() => navigate('profile')}>
        <Icon name="user"/>Профиль
      </button>
    </nav>
    {!panel && notice}
    {tab === 'profile' ? <section className="preferences">
        <h2>Профиль</h2>
        <p className="handle">@{username}</p>
        <small className="storage-note">Бюджет, вкусы и аллергии сохраняются в этом браузере.</small>
        <PreferenceList kind="taste" menu={menu} values={tastes} draft={tasteDraft} onDraft={setTasteDraft}
          onChange={tastes => update({tastes})} onAdd={() => commitDrafts('taste')}/>
        <PreferenceList kind="allergy" menu={menu} values={allergies} draft={draft} onDraft={setDraft}
          onChange={allergies => update({allergies})} onAdd={() => commitDrafts('allergy')}/>
        <div className="preference-list"><label htmlFor="excluded">Что исключить из советов?</label>
        <div className="preference-entry"><input id="excluded" type="text" placeholder="Например, клюква" value={excludeText}
          onChange={event => setExcludeText(event.target.value)}/></div></div>
        <label>Мне есть 18 лет <input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)}/></label>
        <button className="primary" onClick={() => navigate('personal')}>К рекомендациям <Icon name="arrow"/></button>
        <section className="dislikes">
          <h3>Скрытые блюда</h3>
          {!hidden.length && <p>Здесь появятся блюда, которым вы поставили дизлайк.</p>}
          {hidden.map(id => {
            const dish = menu.find(item => item.id === id)
            return <div key={id} className="line">
              {dish && <Photo dish={dish}/>}
              <div>{dish?.name ?? id}</div>
              <button aria-label={'Вернуть ' + (dish?.name ?? id)}
                onClick={() => update({hidden:hidden.filter(item => item !== id)})}>Вернуть</button>
            </div>
          })}
        </section>
      </section> : <>
    {personal ? !search && <Suggestions {...recommendations} hidden={!showTips} toggle={() => setShowTips(!showTips)}/>
      : <h2 className="catalog-title">Всё меню</h2>}
    <div className="menu-search">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
      </svg>
      <input type="search" aria-label="Поиск по меню" placeholder="Блюдо, вкус или вопрос" maxLength={180} onKeyDown={e=>{if(e.key==="Enter" && query.trim()) ask()}}
        value={query} onChange={event => resetSearch(event.target.value)} enterKeyHint="search"/>
      <button className="ask" disabled={!search || (!!ai && !ai.ids && !ai.failed)} onClick={ask}>Спросить ИИ</button>
    </div>
    {ai && <div className="assistant-result"><strong>«{ai.query}»</strong><p className="ai-answer" role="status">{ai.failed ? 'ИИ недоступен. Работает обычный поиск.' :
      !ai.ids ? 'ИИ ищет в меню…' : results.length ? 'ИИ нашёл в меню' : 'ИИ не нашёл подходящих блюд'}</p></div>}
    <nav className="categories" key={tab} aria-label="Категории меню">
      {groups.map(group => {
        const known = Object.hasOwn(categories, group) ? group as keyof typeof categories : undefined
        return <button key={group} aria-pressed={current === group} onClick={event => {
          setCategory(group)
          event.currentTarget.scrollIntoView({block:'nearest', inline:'nearest'})
          window.scrollTo({top:0})
        }}>
          {known ? categories[known] : group || 'Все'}
        </button>
      })}
    </nav>
    <section aria-label="Меню">
      {!results.length && (!ai || ai.failed) && <p role="status">{search ? 'Ничего не найдено. Измените запрос или категорию.' : personal ? 'Нет блюд с учётом бюджета и ограничений. Откройте «Всё меню».' : 'Нет блюд для показа. Проверьте скрытые блюда в профиле.'}</p>}
      <div className="dishes" key={tab + current}>
        {results.map((dish, index) => {
          const count = mine.filter(line => line.dishId === dish.id).reduce((sum,line) => sum + line.qty, 0)
          return <article key={dish.id} className="dish" data-dish={dish.id}>
            <div className="cover">
              <Photo dish={dish} eager={index < 4}/>
              <DishMatch dish={dish} profile={profile}/>
            </div>
            {count > 0 && <span key={count} className="added"><Icon name="check"/>В заказе · {count}</span>}
            <h3><button className="open-dish" aria-haspopup="dialog"
              onClick={() => setPanel({type:'dish', id:dish.id, omit:[]})}>{dish.name}</button></h3>
            {warning(dish) && (!dish.confirmed || !dish.available) ? <p className="warning">{warning(dish)}</p> : null}
            <div className="offer">
              <strong>{rubles(dish.price)}</strong>
              <button className="dislike" aria-label={'Дизлайк · ' + dish.name} onClick={() => dislike(dish.id)}>
                <Icon name="dislike"/>
              </button>
              <button className="plus" disabled={disabled || !dish.available || (conflict(dish) && !removableConflict(dish, allergies))}
                aria-label={'Добавить ' + dish.name} onClick={() => conflict(dish) ? setPanel({type:"dish",id:dish.id,omit:[]}) : order(dish.id)}><Icon name="plus"/></button>
            </div>
          </article>
        })}
      </div>
    </section>
    <footer>Учебное меню · Фотографии для примера</footer>

    </>}
    {panel && <Overlay title={selected?.name ?? 'Заказ'} close={() => setPanel(undefined)}>
      {panel.type === 'cart' && <Cart cart={cart} menu={menu} guestId={session.guestId} allergies={allergies}
        disabled={disabled} onRemove={remove} budget={budget} close={() => setPanel(undefined)}/>}
      {panel.type === 'dish' && selected && <>
        <div className="cover">
          <Photo dish={selected} eager/>
          <DishMatch dish={selected} profile={profile}/>
        </div>
        <div className="details">
          <div className="heading"><h2>{selected.name}</h2><strong>{rubles(selected.price)}</strong></div>
          {!!selected.ingredients.length && <p>Состав · {selected.ingredients.join(', ')}</p>}
          {!!selected.allergens.length && <p>Аллергены · {selected.allergens.join(', ')}</p>}
          {warning(selected) && <p className="warning">{warning(selected)}</p>}
          {conflict(selected) && <p>Уточните состав у персонала. Удаление ингредиента не снимает риск аллергии.</p>}
          {selected.removable.map(item => {
            const removed = panel.omit.includes(item)
            return <button key={item} className="omit" aria-pressed={removed} onClick={() => setPanel({...panel,
              omit: removed ? panel.omit.filter(name => item !== name) : [...panel.omit, item]
            })}>
              <Icon name={removed ? 'check' : 'close'}/>{removed ? 'Убрать из блюда · ' : 'Убрать '}{item}
            </button>
          })}
          <button className="add-order" disabled={disabled || !selected.available || !canRequest(selected,panel.omit)}
            onClick={() => order(selected.id, panel.omit)}><Icon name="plus"/>{conflict(selected) ? "В корзину для уточнения" : "Добавить в заказ"}</button>
          <button className="dislike hide-dish" onClick={() => dislike(selected.id)}>
            <Icon name="dislike"/>Скрыть блюдо
          </button>
          {showTips && selected.available && <Suggestions {...recommendations} data={detail} exclude={selected.id}/>}
        </div>
      </>}
      {notice}
    </Overlay>}
  </>
}

