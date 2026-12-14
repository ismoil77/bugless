# Опись: API заказов (server.js, orders.js)

Шаблоны: api.md, payment.md, permissions.md.

## POST /api/orders (server.js:7-24, orders.js)
Порядок проверок: токен → JSON → Idempotency-Key (до проверки позиций) → items → число позиций → по каждой позиции sku, затем qty.
- Нет/неверный токен → 401 `{"error":"unauthorized"}` (server.js:9) → s2-1
- Битый JSON → 400 `{"error":"bad_json"}` (server.js:11) → s2-2
- Пустое тело → `{}` → 422 items_required (lib/app.js json) → report: тот же return, что s2-3
- items не массив или пустой → 422 `{"error":"items_required"}` (orders.js:4) → s2-3
- items > 20 → 422 `{"error":"too_many_items"}` (orders.js:5); ровно 20 проходит → s2-4, s3-1
- sku нет в каталоге → 404 `{"error":"unknown_sku","sku":...}` (orders.js:9) → s2-5
- Позиция без sku → 404 `{"error":"unknown_sku"}` без поля sku (server.js:20 отбрасывает undefined) → report: Не решено
- sku сравнивается с учётом регистра (`tea-green` не найдётся) → report: Не решено
- qty не целое / <1 / >99 → 422 `{"error":"bad_qty","sku":...}` (orders.js:10): 0 → s2-6, 100 → s2-7, 1.5 → s2-8; 99 проходит → s3-1; строка "2" — та же ветка Number.isInteger → report
- sku проверяется раньше qty → report (порядок, отдельного шага нет)
- Позиция `null` → TypeError на `it.sku` (orders.js:8) → 500 `Internal error` → s2-9, report: Вероятный баг
- Цена из каталога, цена клиента игнорируется; sum = price*qty, total = сумма, в тийинах → s1-1, s5-4
- Успех → 201 `{id,total,status:"new"}`; id = max+1 → s1-1
- Повтор с тем же Idempotency-Key у того же магазина → 200 с прежними id/total/status, второй заказ не создаётся → s1-2
- Ключ ищется только среди заказов этого магазина (userId) → s5-3
- Тот же ключ с другим телом → прежний заказ, тело не сравнивается (server.js:15-17) → report: Не решено
- Пустой заголовок Idempotency-Key = без ключа → report
- Тело > 5 МБ → 413 `{"error":"too_large"}` (lib/app.js, общий код) → report

## GET /api/orders/:id (server.js:26-33)
- Нет/неверный токен → 401 → report: не вошло в 20 шагов (та же tokenUser, что s2-1 и s4-4)
- Нет заказа или чужой → 404 `{"error":"not_found"}` одинаково → s5-1 (чужой); несуществующий id — та же строка → report
- Успех → 200 `{id,lines,total,status,createdAt}`, lines: sku, qty, price, sum → s5-4, s4-2
- id через Number(): `1.0`, `01` открывают заказ 1 → report: Не решено

## POST /api/orders/:id/cancel (server.js:35-46)
- Нет токена → 401 → s4-4
- Нет заказа или чужой → 404 `{"error":"not_found"}` → s5-2; заказ остался `new` → s5-4
- Уже отменён → 409 `{"error":"already_cancelled"}` → s4-3
- Успех → 200 `{"id":..,"status":"cancelled"}` → s4-1; GET после → status cancelled → s4-2

## Чего нет
- Нет списка заказов, нет UI — только API.
- Нет проверки лишних полей (price в позиции молча игнорируется) → s1-1
