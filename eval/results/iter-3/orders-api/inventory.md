# Опись изменения (server.js, orders.js)

## Ответы POST /api/orders (порядок проверок)
- Нет/неверный токен → 401 `{"error":"unauthorized"}` (server.js:8-9) → s3-1 (на GET; та же функция tokenUser)
- Неверный JSON → 400 `{"error":"bad_json"}` (server.js:10-11) → s2-1
- Пустое тело → `{}` → items_required (lib/app.js json) → report: не отдельный шаг, та же ветка что s2-2
- Idempotency-Key есть и найден заказ этого магазина → 200 с тем же `{id,total,status}`, проверка ДО валидации тела (server.js:15-18) → s1-2
- Ключ ищется только среди заказов того же магазина → s3-5
- Пустой заголовок `Idempotency-Key:` → ключа нет, каждый раз новый заказ → report: Не решено
- Повтор с тем же ключом и другим телом → возвращается старый заказ без ошибки → report: Не решено
- items не массив или пуст → 422 `{"error":"items_required"}` (orders.js:4) → s2-2
- Больше 20 позиций → 422 `{"error":"too_many_items"}` (orders.js:5) → s2-3; ровно 20 допустимо → report: граница 20 без шага (лимит шагов)
- sku нет в каталоге → 404 `{"error":"unknown_sku","sku":...}` (orders.js:9) → s2-4
- Позиция без sku → 404 `{"error":"unknown_sku"}` без поля sku (server.js:20) → report: без шага (лимит шагов)
- sku проверяется раньше qty, ошибка по первой плохой позиции → s2-5 (первая позиция верна, ошибка по второй)
- sku регистрозависим (`tea-green` → unknown_sku) → report: Не решено
- qty не целое / <1 / >99 → 422 `{"error":"bad_qty","sku":...}` (orders.js:10) → s2-5 (99 ок, 100 нет), s2-6 (0); дробное 1.5 и строка "2" — та же проверка Number.isInteger → report: без шага
- Позиция null → TypeError → 500 `Internal error` (orders.js:8, `it.sku`) → s2-7, report: Вероятный баг
- Сумма = цена каталога × qty, присланные price/total игнорируются → s1-1, s1-3
- Новый заказ → 201 `{id,total,status:"new"}`, id = max+1 (server.js:21-24) → s1-1, s3-5
- Тело > 5 МБ → 413 `{"error":"too_large"}` (lib/app.js) → report: без шага (кнопкой не отправить)
- Повторяющийся sku в позициях → две строки → report: Не решено

## GET /api/orders/:id
- Без токена → 401 → s3-1
- Нет заказа или чужой → 404 `{"error":"not_found"}` (server.js:31-32) → s3-2
- Свой → 200 `{id,lines,total,status,createdAt}` → s1-3, s3-4
- id через Number(): `1.0`, `01`, `0x1` находят заказ 1 → report: Не решено

## POST /api/orders/:id/cancel
- Без токена → 401 → report: та же tokenUser, что s3-1
- Нет/чужой → 404 `{"error":"not_found"}` → s3-3, данные не изменились → s3-4
- Уже отменён → 409 `{"error":"already_cancelled"}` → s1-4
- Успех → 200 `{"id":..,"status":"cancelled"}` → s1-4

## Прочее
- Токен также принимается session id из /api/login (bearerUser, не часть изменения) → report: без шага
- Нет списка заказов (GET /api/orders) — в задаче не было → без шага
- Нет пагинации, нет UI → шаблоны list/mobile неприменимы
