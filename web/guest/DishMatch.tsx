import type {Dish} from '../api'
import {allergyWarning, normalize, removableConflict} from './Allergies'

export interface MatchProfile {
  allergies: string[]
  tastes: string[]
}

export function DishMatch({dish, profile}: {dish: Dish, profile: MatchProfile}) {
  if (!dish.available || !dish.confirmed) return null
  const {allergies, tastes} = profile
  if (allergyWarning(dish, allergies)) {
    return <span className="dish-match" data-tone="red">{removableConflict(dish, allergies) ? 'Можно убрать' : 'Аллерген'}</span>
  }
  if (tastes.length && !dish.tags.some(tag => tastes.includes(normalize(tag)))) {
    return <span className="dish-match" data-tone="yellow">Другой вкус</span>
  }
  return <span className="dish-match" data-tone="green">Совпадает</span>
}
