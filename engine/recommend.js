import {defaultRules} from './rules.js';

// Демонстрационные данные используют нормализованные русские идентификаторы.
export function recommend(menu, input = {}, rules = defaultRules) {
  const {stages} = rules;
  const {
    stage = 'start', cart = [], budget = null, adult = false, enabled = true,
    allergies = [], exclude = [], likes = [], dislikes = [], hidden = [], limit = 5
  } = input;
  const ids = new Map(menu.map(d => [d.id, d]));
  if (!Object.hasOwn(stages, stage) || !Number.isInteger(limit) || limit < 1 || limit > 5 ||
      ![cart, allergies, exclude, likes, dislikes, hidden].every(a =>
        Array.isArray(a) && a.every(s => typeof s === 'string')) ||
      cart.some(id => !ids.has(id)) || ![enabled, adult].every(b => typeof b === 'boolean') ||
      (budget !== null && (!Number.isSafeInteger(budget) || budget < 0))) {
    throw new TypeError('Некорректные параметры рекомендаций');
  }
  const spent = cart.reduce((total, id) => total + ids.get(id).price, 0);
  const remaining = budget === null ? null : budget - spent;
  const items = [];
  if (enabled) for (const dish of menu) {
    if (!dish.available || !stages[stage].includes(dish.category) ||
        hidden.includes(dish.id) || cart.includes(dish.id) ||
        ((dish.alcohol || dish.category === 'wine') && !adult) ||
        (remaining !== null && dish.price > remaining)) continue;
    if ((allergies.length || exclude.length) && !dish.confirmed) continue;
    const facts = [...dish.ingredients, ...dish.allergens, ...dish.tags, dish.category, dish.id];
    if ([...allergies, ...exclude].some(v => facts.includes(v))) continue;
    const pair = dish.pairs.find(id => cart.includes(id));
    const taste = dish.tags.find(tag => likes.includes(tag));
    const mismatch = dislikes.find(v => facts.includes(v));
    if (mismatch) continue;
    const reasons = [];
    if (pair) reasons.push('Сочетается с блюдом «' + ids.get(pair).name + '»');
    if (taste) reasons.push('Ваш вкус — ' + taste);
    if (!reasons.length) reasons.push({
      start: 'Подойдёт для начала заказа', main: 'Можно добавить к основному блюду',
      dessert: 'Подойдёт к завершению заказа'
    }[stage]);
    if (remaining !== null) reasons.push('После добавления останется ' + (remaining - dish.price) + ' ₽');
    items.push({id: dish.id, reasons, score: (pair ? 2 : 0) + (taste ? 1 : 0)});
  }
  items.sort((a,b) => b.score - a.score);
  return {remaining, status: !enabled ? 'off' : items.length ? 'ok' : 'empty', items: items.slice(0, Math.min(limit, rules.limit))};
}
