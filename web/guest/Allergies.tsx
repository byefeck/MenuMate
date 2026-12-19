import {useRef} from 'react'
import type {Dish} from '../api'
import {Icon} from './Icon'

export const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')

export function withInput(values: string[], input: string) {
  return [...new Set([...values, ...input.split(/[,;\n]+/).map(normalize).filter(Boolean)])]
}

function terms(dish: Dish) {
  const values = [...dish.ingredients, ...dish.allergens].map(normalize)
  // Те же два совпадения, что и в engine/normalization.py.
  if (values.includes('арахисовая паста') || values.includes('арахисовый соус')) values.push('арахис')
  return values
}

export function removableConflict(dish: Dish, allergies: string[]) {
  if (!dish.confirmed) return false
  const ingredients = terms(dish)
  const conflicts = allergies.filter(name => ingredients.includes(name))
  const removable = dish.removable.map(normalize)
  return conflicts.length > 0 && conflicts.every(name => removable.includes(name))
}

export function allergyNames(dish: Dish, allergies: string[]) {
  const ingredients = terms(dish)
  return allergies.filter(name => ingredients.includes(name))
}

export function allergyWarning(dish: Dish, allergies: string[]) {
  if (!allergies.length) return ''
  if (!dish.confirmed) return 'Состав не подтверждён'
  const matches = allergyNames(dish, allergies)
  return matches.length ? 'Аллергия на ' + matches.join(', ') : ''
}

interface Props {
  kind: 'taste' | 'allergy'
  menu: Dish[]
  values: string[]
  draft: string
  onDraft: (value: string) => void
  onChange: (values: string[]) => void
  onAdd: () => void
}

export function PreferenceList({kind, menu, values, draft, onDraft, onChange, onAdd}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const isTaste = kind === 'taste'
  const options = new Set(menu.flatMap(isTaste ? dish => dish.tags.map(normalize) : terms))
  const unmatched = values.filter(item => !options.has(item))
  const tags = isTaste ? unmatched : values
  const noun = isTaste ? 'вкус' : 'аллерген'
  const remove = (name: string) => onChange(values.filter(value => value !== name))
  return <form className="preference-list" onSubmit={event => {
    event.preventDefault()
    onAdd()
    input.current?.focus()
  }}>
    <label htmlFor={kind + '-input'}>{isTaste ? 'Любимые вкусы' : 'На что у вас аллергия?'}</label>
    <div className="preference-entry">
      <input id={kind + '-input'} ref={input} value={draft} type="text" list={kind + '-options'}
        autoComplete="off" placeholder={isTaste ? 'Например, сладкое, кислое' : 'Например, молоко, рыба'}
        aria-describedby={kind + '-help'}
        onChange={event => onDraft(event.target.value)}/>
      <datalist id={kind + '-options'}>
        {[...options].filter(item => !values.includes(item)).sort().map(item => <option key={item} value={item}/>)}
      </datalist>
      <button type="submit" disabled={!draft.replace(/[,;\s]/g, '')} aria-label={'Добавить ' + noun}><Icon name="plus"/></button>
    </div>
    <small id={kind + '-help'}>{isTaste ? 'Выберите несколько вкусов или введите их через запятую.'
      : 'Введите один продукт или несколько через запятую. Уточните состав у персонала.'}</small>
    {isTaste && <div className="tastes" role="group" aria-label="Вкусы из меню">
      {[...options].map(name => {
        const selected = values.includes(name)
        return <button key={name} type="button" aria-pressed={selected}
          onClick={() => selected ? remove(name) : onChange([...values, name])}>
          {selected && <Icon name="check"/>}{name}
        </button>
      })}
    </div>}
    {tags.length > 0 && <div className="preference-tags">
      {tags.map(name => <button key={name} type="button" aria-label={'Удалить ' + noun + ' ' + name}
        onClick={() => remove(name)}>
        {name}<Icon name="close"/>
      </button>)}
    </div>}
    {unmatched.length > 0 && <p className="warning" role="status">
      Нет точного совпадения в меню — {unmatched.join(', ')}. Проверьте название.
    </p>}
  </form>
}
