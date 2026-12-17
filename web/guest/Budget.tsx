import {rubles} from '../cart/Cart'

interface Props {
  budget: string
  spent: number
  onChange: (value: string) => void
}

export function Budget({budget, spent, onChange}: Props) {
  const remaining = Number(budget) - spent
  const over = !!budget && remaining < 0
  const label = !budget ? 'Бюджет' : over ? 'Перерасход' : 'Осталось'
  const amount = budget ? rubles(Math.abs(remaining)) : 'Без лимита'

  return <>
    <button className="budget" popoverTarget="budget-edit" data-over={over}
      aria-label={label + ' ' + amount + '. Изменить бюджет'} title="Изменить бюджет">
      <span>{label}</span>
      <strong key={amount}>{amount}</strong>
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
