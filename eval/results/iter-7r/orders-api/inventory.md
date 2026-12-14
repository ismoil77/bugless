# Опись: API заказов (server.js, orders.js)

Шаблоны: api.md, payment.md, permissions.md.

## POST /api/orders (server.js:7-25, orders.js)
- нет/неверный токен → 401 `{"error":"unauthorized"}` (server.js:9) → s2-1
- неверный JSON → 400 `{"error":"bad_json"}` (server.js:11) → s2-2
- пустое тело → `{}` → items_required (lib/app.js:52) → отчёт: покрыто той же веткой, что s2-3
- тело `null` (JSON) → 400 bad_json → отчёт: та же ветка, что s2-2
- Idempotency-Key проверяется до валидации тела, в пределах одного магазина (server.js:15-17), ответ 200 → s1-2, s4-1
- тот же ключ с другим телом → 200 старый заказ, без ошибки конфликта → отчёт: Не решено
- пустой Idempotency-Key → считается отсутствующим, каждый раз новый заказ → отчёт: Не решено
- повтор с ключом после отмены → 200 со `status: cancelled` → отчёт: Не решено (шага нет из-за лимита)
- items не массив или пустой → 422 items_required (orders.js:4) → s2-3
- items > 20 → 422 too_many_items (orders.js:5); проверка до товаров → s2-4
- неизвестный sku → 404 `{"error":"unknown_sku","sku":...}` (orders.js:9) → s2-5
- sku отсутствует → 404 `{"error":"unknown_sku"}` без поля sku (server.js:20) → отчёт: шаг не влез
- порядок: по позициям подряд, в позиции сначала sku, потом qty → отчёт
- qty: целое 1..99 (orders.js:10): 99 ок → s1-1; 0 → s2-6; 100 → s2-7; 1.5 → s2-8; строка "2" → отчёт: шаг не влез (та же ветка)
- позиция null → TypeError → 500 `Internal error` (orders.js:8) → s2-9, отчёт: Вероятный баг
- цена из запроса игнорируется, сумма = price каталога × qty, целые тийины → s1-1, s1-3
- один sku в нескольких позициях принимается, обходит лимит 99 → отчёт: Не решено
- ответ 201 `{"id","total","status":"new"}`; id = max+1 (server.js:21,24) → s1-1, s4-1
- тело > 5 МБ → 413 too_large (lib/app.js:44,105) → отчёт: шага нет
- нет остатков/склада → отчёт: Не обработано (payment.md)

## GET /api/orders/:id (server.js:27-34)
- нет токена/неверный → 401 (server.js:29) → s3-3
- чужой или несуществующий → 404 `{"error":"not_found"}` (server.js:32) → s3-1
- свой → 200 {id, lines[sku,qty,price,sum], total, status, createdAt}, без названия товара → s1-3, s3-6
- id через Number(): `2.0`, `2e0` находят заказ 2 → отчёт: Не решено

## POST /api/orders/:id/cancel (server.js:36-47)
- нет токена → 401 (server.js:38) → s3-4
- чужой/несуществующий → 404 not_found (server.js:41) → s3-2
- уже отменён → 409 `{"error":"already_cancelled"}` (server.js:42) → s3-7
- успех → 200 `{"id":2,"status":"cancelled"}` → s3-5; чтение после → s3-6
- чужой заказ после попытки отмены остаётся new (чтение Магазином 2) → отчёт: шаг не влез в 20
