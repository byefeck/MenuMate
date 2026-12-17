import {useEffect, useState} from 'react'
import type {Session} from '../cart/session'

interface Preferences {
  username?: string
  budget: string
  hidden: string[]
  tastes: string[]
  allergies: string[]
}

const defaults: Preferences = {budget: '1500', hidden: [], tastes: ['кислое'], allergies: []}

function isList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function save(key: string, values: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(values))
    return ''
  } catch {
    return 'Не удалось сохранить настройки. При следующем входе проверьте бюджет, вкусы и аллергии.'
  }
}

function read(key: string, oldKey: string) {
  try {
    const stored = localStorage.getItem(key)
    const raw = stored ?? sessionStorage.getItem(oldKey)
    if (raw === null) return {key, values: defaults, warning: ''}
    const saved = JSON.parse(raw)
    // Переносим прежний выбор одного вкуса из открытой вкладки.
    const tastes = stored === null ? [saved.taste] : saved.tastes
    if (isList(tastes) && isList(saved.allergies)) {
      // Пустая строка означает «Без лимита». В старых профилях бюджета ещё нет.
      const budget = typeof saved.budget === 'string' && /^\d{0,7}$/.test(saved.budget)
        ? saved.budget : defaults.budget
      const username = typeof saved.username === 'string' ? saved.username.trim() : undefined
      const hidden = isList(saved.hidden) ? saved.hidden : []
      const values: Preferences = {username, budget, hidden, tastes, allergies: saved.allergies}
      const warning = stored === null ? save(key, values) : ''
      if (stored === null && !warning) sessionStorage.removeItem(oldKey)
      return {key, values, warning}
    }
  } catch {
    // Браузер может запретить доступ к хранилищу.
  }
  return {key, values: defaults, warning: 'Не удалось прочитать настройки. Проверьте бюджет, вкусы и аллергии.'}
}

export function usePreferences(session?: Session) {
  // guestId может измениться при новом визите. В браузере храним выбор отдельно для каждого ресторана.
  const key = session && 'menumate:preferences:restaurant:' + session.restaurantId
  const [profile, setProfile] = useState<ReturnType<typeof read>>()
  useEffect(() => {
    if (!key || !session) return
    const oldKey = 'menumate:preferences:' + session.guestId
    setProfile(read(key, oldKey))
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setProfile(read(key, oldKey))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key, session])

  if (!key || profile?.key !== key) return
  const update = (change: Partial<Preferences>) => {
    const values = {...profile.values, ...change}
    setProfile({key, values, warning: save(key, values)})
  }
  return {...profile.values, warning: profile.warning, update}
}
