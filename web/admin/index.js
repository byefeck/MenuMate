// №4. Пока доступно только чтение.
const status = document.querySelector('#status');
try {
  const rules = await (await fetch('/api/rules')).json();
  const menu = await (await fetch('/api/menu')).json();
  status.textContent = 'Учебное меню · Только просмотр · Лимит рекомендаций ' + rules.limit;
  for (const dish of menu) {
    const li = document.createElement('li');
    li.textContent = dish.name + ' · ' + (dish.available ? 'В наличии' : 'Закончилось');
    document.querySelector('#items').append(li);
  }
} catch {
  status.textContent = 'Не удалось получить меню.';
}
