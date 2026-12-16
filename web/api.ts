export type Stage = 'start' | 'main' | 'dessert'

export interface Dish {
  id: string
  name: string
  price: number
  category: string
  available: boolean
  confirmed: boolean
  alcohol: boolean
  ingredients: string[]
  allergens: string[]
  removable: string[]
  tags: string[]
  pairs: string[]
  photo: string | null
}

export interface Suggestions {
  status: 'ok' | 'empty' | 'off'
  remaining: number | null
  items: {id: string; reasons: string[]; score: number}[]
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api/' + path, {cache: 'no-store', ...init})
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(typeof error?.detail === 'string' ? error.detail : 'Не удалось выполнить запрос')
  }
  return response.json()
}
