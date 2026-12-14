# Опись изменения: API заказов

Шаблоны: api.md, payment.md, permissions.md (auth.md частично: только Bearer-токен).

## Тексты и коды ответов
- POST /api/orders без/с неверным токеном → 401 `{"error":"unauthorized"}` (server.js:9) → s2-6
- POST битый JSON → 400 `{"error":"bad_json"}` (server.js:11; lib/app.js:50) → s2-4
- POST пустое тело → `{}` (lib/app.js:49) → 422 items_required → report: не покрыто (лимит шагов)
- POST повтор с тем же Idempotency-Key → 200 `{id,total,status}` прежнего заказа (server.js:15-17) → s1-2
- POST items не массив / пустой → 422 `{"error":"items_required"}` (orders.js:4) → report: не покрыто (лимит шагов)
- POST items > 20 → 422 `{"error":"too_many_items"}` (orders.js:5) → s2-3
- POST неизвестный sku → 404 `{"error":"unknown_sku","sku":...}` (orders.js:9) → s2-2
- POST qty не целое / <1 / >99 → 422 `{"error":"bad_qty","sku":...}` (orders.js:10) → s2-1 (100); 0 и 1.5 → report
- POST успех → 201 `{id,total,status:"new"}` (server.js:24) → s1-1
- POST элемент items = null → TypeError orders.js:8 → 500 `Internal error` (lib/app.js:117) → s2-5, report: Likely bugs
- GET /api/orders/:id без токена → 401 (server.js:29) → report: не покрыто (тот же tokenUser, проверен в s2-6)
- GET свой → 200 `{id,lines,total,status,createdAt}` (server.js:33) → s1-3, s3-2, s4-3
- GET чужой → 404 `{"error":"not_found"}` (server.js:32) → s4-1
- GET несуществующий → 404 not_found (server.js:32, та же строка) → report: не покрыто (лимит)
- cancel без токена → 401 (server.js:38) → report: не покрыто
- cancel чужой/несуществующий → 404 not_found (server.js:41) → s4-2
- cancel уже отменённый → 409 `{"error":"already_cancelled"}` (server.js:42) → s3-3
- cancel успех → 200 `{"id":..,"status":"cancelled"}` (server.js:44) → s3-1

## Порядок проверок
- POST: токен → JSON → ключ повтора → items/длина → по каждой позиции sku, потом qty → s2-2 (sku TEA-WHITE с qty 0 даёт unknown_sku)
- Ключ проверяется ДО валидации тела: повтор с тем же ключом и другим телом вернёт старый заказ 200 → report: Not settled
- Ключ ищется только среди заказов этого магазина (server.js:16) → s5-1

## Числа
- items: 1..20 (сервер) → s2-3 (21); 20 → report
- qty: целое 1..99 (сервер) → s1-1 (99), s2-1 (100); 0, 1.5, "2" → report
- сумма = цена каталога × qty, в тийинах, цена из тела игнорируется (orders.js:11,13) → s1-1, s1-3
- id = max+1 (server.js:21) → ожидаемые id в шагах: подготовленный заказ 1, s1-1 → 2, s5-1 → 3
- лимит тела 5 МБ → 413 too_large (lib/app.js:41,116) → report: не покрыто

## Чего нет
- Нет проверки, что элемент items — объект (orders.js:7-10) → s2-5 / Likely bugs
- Нет списка заказов магазина (только GET по id) → report не нужен, задача не требует
- Повторяющийся sku в items даёт две строки, не сливается → report: Not settled
- Нет проверки статуса кроме cancelled (других статусов нет) → —

## Задача против кода
- «Повтор с тем же Idempotency-Key не создаёт второй заказ» → совпадает (s1-2, s5-1 id 3)
- «Чужой заказ не видит и не может отменить» → совпадает, 404 (s4-1, s4-2, s4-3)
- «Сумма на сервере по ценам каталога» → совпадает (s1-1)
