// №1. Проверка связи с API. Заменить тестовый сценарий действиями гостя.
import {renderCart} from '../cart/index.js';
const list = document.querySelector('#items');
try {
  const menu = await (await fetch('/api/menu')).json();
  const response = await fetch('/api/recommend', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({stage:'main',cart:['fish'],likes:['кислое'],budget:1500})
  });
  const result = await response.json();
  for (const {id,reasons} of result.items) {
    const dish = menu.find(item => item.id === id);
    const li = document.createElement('li');
    li.textContent = dish.name + ' · ' + dish.price + ' ₽. ' + reasons.join('. ');
    list.append(li);
  }
  renderCart(document.querySelector('#cart'), {
    menu,guestId:'demo',cart:{lines:[{id:'one',guestId:'demo',dishId:'fish',qty:1,omit:[],unitPrice:890}],myTotal:890,total:890}
  });
} catch {
  list.textContent = 'Не удалось получить учебный пример. Проверьте запуск сервера.';
}
