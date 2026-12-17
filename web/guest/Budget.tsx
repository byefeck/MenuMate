import {rubles} from '../cart/Cart'

interface Props {
  budget: string
  spent: number
  onChange: (value: string) => void
}

export function Budget({budget, spent, onChange}: Props) {
  const remaining = Number(budget) - spent
  const over = !!budget && remaining < 0
  const percent = Number(budget) > 0 ? Math.max(0, 100 * remaining / Number(budget)) : 0
  const label = !budget ? 'Бюджет' : over ? 'Перерасход' : 'Осталось'
  const amount = budget ? rubles(Math.abs(remaining)) : 'Без лимита'

  return <>
    <button className="budget" popoverTarget="budget-edit" data-over={over}
      aria-label={label + ' ' + amount + '. Изменить бюджет'} title="Изменить бюджет">
      <svg viewBox="0 0 84 84" fill="none" strokeWidth="5" aria-hidden="true">
        <circle cx="42" cy="42" r="39" className="track"/>
        <circle cx="42" cy="42" r="39" className="arc" transform="rotate(-90 42 42)"
          pathLength="100" strokeDasharray="100" strokeDashoffset={100 - percent}
          strokeLinecap={percent ? 'round' : 'butt'}/>
      </svg>
      <span>{label}</span>
      <strong key={amount} className={amount.length > 7 ? 'compact' : undefined}>{amount}</strong>
      <svg className="pencil" viewBox="0 0 16 16" stroke="currentColor" fill="none"
        strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 14l1-4 8-8 3 3-8 8zM9 4l3 3"/>
      </svg>
    </button>
    <div id="budget-edit" popover="auto" onToggle={event => {
      if (event.newState === 'open') event.currentTarget.querySelector('input')?.select()
    }}>
      <label htmlFor="budget-value">Личный бюджет, ₽</label>
      <input id="budget-value" type="text" inputMode="numeric" placeholder="Без лимита"
        aria-describedby="budget-hint" value={budget}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
          }
        }}
        onChange={event => onChange(event.target.value.replace(/\D/g,'').slice(0,7))}/>
      <button popoverTarget="budget-edit" popoverTargetAction="hide">Готово</button>
      <small id="budget-hint">Оставьте поле пустым, чтобы снять лимит.</small>
    </div>
  </>
}
