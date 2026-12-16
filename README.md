# MenuMate

Стартовый проект команды из пяти человек для [кейса №20 «Своё Шеф»](https://xn--26-dlcmzyoo.xn--p1ai/#kejs-20).

**Капитан** начинает с [CAPTAIN.md](CAPTAIN.md). Участник получает одну папку роли от капитана. Положи её целиком в этот каталог рядом с package.json. Открой MenuMate в Codex и вставь текст из PROMPT.md своей папки. Пример пути — `MenuMate/role-01-frontend/ROLE.md`.

[Контекст и API](CONTEXT.md) · [Инструкция для веток](WORKFLOW.md)

| Папка | Роль | Ветка | Разрешённые пути |
|---|---|---|---|
| `role-01-frontend` | №1 · Гостевое меню и корзина | `feat/guest` | `web/index.html`, `web/theme.css`, `web/guest/`, `web/cart/` |
| `role-02-backend` | №2 · Сервер и столики | `feat/api` | `server/` кроме `server/admin/`, `package.json`, `package-lock.json`, `tests/api*`, `docs/integration.md` |
| `role-03-qwen` | №3 · Рекомендации и Qwen | `feat/engine` | `engine/`, `data/`, `tests/recommend*`, `docs/rules.md` |
| `role-04-admin` | №4 · Панель ресторана | `feat/admin` | `web/admin/`, `server/admin/`, `tests/admin*` |
| `role-05-qa` | №5 · QA и интеграция | `feat/qa` | `tests/flow*`, `tests/e2e/`, `docs/qa.md` |

## Локальный запуск

Из папки с package.json, Node.js 22+ и npm. Для стартовой версии достаточно двух команд, внешних пакетов нет.

```bash
npm test
npm start
```

[Гостевой пример](http://127.0.0.1:3000/?table=7) · [Ресторан](http://127.0.0.1:3000/admin/) · [Меню](http://127.0.0.1:3000/api/menu) · [Правила](http://127.0.0.1:3000/api/rules)

Ожидаемый результат на старте — 9 тестов, форель и рекомендации с морсом на первом месте, панель просмотра учебного меню. Страницы показывают, как соединяются модули. Гостевой экран передаёт тестовую корзину. Статус функций и договорённости по API собраны в [CONTEXT.md](CONTEXT.md).
