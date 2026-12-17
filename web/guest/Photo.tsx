import {useState} from 'react'
import type {Dish} from '../api'
import {Garnish} from './Garnish'

// Учебные снимки хранятся в сборке. Источники указаны в photos/SOURCES.md.
const photos = import.meta.glob<string>('./photos/*.webp', {eager: true, import: 'default'})

export function Photo({dish, eager = false}: {dish: Dish, eager?: boolean}) {
  const [failed, setFailed] = useState('')
  const src = dish.photo || photos['./photos/' + dish.id + '.webp']
  return src && failed !== src
    ? <img src={src} alt="" width="1100" height="860" loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(src)}/>
    : <Garnish id={dish.id}/>
}
