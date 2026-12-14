# Опись изменения (server.js, orders.js)

## POST /api/orders
- Нет/неверный `Authorization: Bearer` → 401 `{"error":"unauthorized"}` (server.js:9) → s2-1; неверный токен — то же ветвление tokenUser → report: Dropped (лимит)
- Неверный JSON → 400 `{"error":"bad_json"}` (server.js:11) → s2-2; тело `null` тоже даёт bad_json → report: Not settled
- Пустое тело → `{}` → 422 items_required (lib/app.js:46) → report: Not settled (покрыто веткой s2-3)
- Idempotency-Key проверяется до валидации, только среди заказов этого магазина (server.js:15-18) → s1-2
- Повтор с тем же ключом → 200 (не 201) с прежним id/total/status, состав тела игнорируется → s1-2, report: Not settled
- Тот же ключ у другого магазина создаёт новый заказ → report: Dropped (лимит)
- Порядок проверок: токен → JSON → ключ → items → (по позициям) sku → qty
- items не массив / пустой → 422 `{"error":"items_required"}` (orders.js:4) → s2-3
- items > 20 → 422 `{"error":"too_many_items"}` (orders.js:5) → s2-4; ровно 20 — допустимо → report: Dropped
- Неизвестный sku → 404 `{"error":"unknown_sku","sku":X}` (orders.js:9) → s2-5; sku проверяется до qty → s2-5
- Позиция без sku → 404 `{"error":"unknown_sku"}` без поля sku (server.js:20) → report: Not settled
- qty не целое / <1 / >99 → 422 `{"error":"bad_qty","sku":X}` (orders.js:10) → s2-6 (99 ок, 100 нет); 0, 1.5, "2" → report: Dropped
- Позиция `null` → TypeError → 500 `Internal error` (orders.js:8) → s2-7, report: Likely bugs
- Один sku в нескольких строках по 99 — лимит 99 на артикул обходится → report: Not settled
- Цена из каталога, клиентская `price` игнорируется, сумма в тийинах (orders.js:11-13) → s1-1
- Успех → 201 `{"id","total","status":"new"}`, id = max+1 (server.js:21-24) → s1-1
- Тело > 5 МБ → 413 `{"error":"too_large"}` (lib/app.js:111) → report: Dropped (не часть изменения)

## GET /api/orders/:id
- 401 `{"error":"unauthorized"}` (server.js:29) → report: та же ветка, что s2-1
- Чужой или несуществующий → 404 `{"error":"not_found"}` (server.js:32) → s4-1
- Свой → 200 `{id, lines[{sku,qty,price,sum}], total, status, createdAt}` (server.js:33) → s1-3
- id через Number(): `2.0`, `02` находят заказ 2 → report: Not settled

## POST /api/orders/:id/cancel
- 401 (server.js:38) → report: та же ветка, что s2-1
- Чужой/нет → 404 `{"error":"not_found"}` (server.js:41) → s4-2; заказ не изменился → s4-3
- Уже отменён → 409 `{"error":"already_cancelled"}` (server.js:42) → s3-3
- Успех → 200 `{"id","status":"cancelled"}` (server.js:44) → s3-1; чтение после → s3-2

## Чего нет
- Нет списка заказов магазина (GET /api/orders) — не заявлено
- Нет ограничения длины Idempotency-Key, нет срока жизни ключа → report: Not settled
- Нет проверки, что повтор с ключом пришёл с тем же телом → report: Not settled

## Задача против кода
- «Повтор с тем же Idempotency-Key не создаёт второй заказ» — так (s1-2)
- «Чужой заказ не видит и не может отменить» — так (s4-1..s4-3)
- «Сумма по ценам каталога в тийинах» — так (s1-1)
