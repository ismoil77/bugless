# Опись: API заказов (server.js, orders.js)

Шаблоны: api.md, payment.md, permissions.md (auth.md — частично: только токен).

## Тексты / тела ответов
- POST/GET/cancel без или с неверным токеном → 401 `{"error":"unauthorized"}` (server.js:8,27,36) → s5-1
- Неверный JSON → 400 `{"error":"bad_json"}` (server.js:10) → s2-1
- Пустое тело → `{}` → items_required (lib/app.js:46) → отчёт: та же ветка, что s2-2
- items не массив / пустой → 422 `{"error":"items_required"}` (orders.js:4) → s2-2
- items > 20 → 422 `{"error":"too_many_items"}` (orders.js:5) → s2-3
- Неизвестный sku → 404 `{"error":"unknown_sku","sku":...}` (orders.js:9) → s2-4
- Позиция без sku → 404 `{"error":"unknown_sku"}` без поля sku (server.js:19) → отчёт (лимит шагов)
- qty не целое / <1 / >99 → 422 `{"error":"bad_qty","sku":...}` (orders.js:10) → s2-5 (100); 0 и 1.5 — та же строка кода → отчёт
- Порядок: sku проверяется раньше qty, позиции по порядку, первая ошибка возвращается → отчёт
- Создание → 201 `{id,total,status:"new"}` (server.js:22) → s1-1
- Повтор с тем же ключом → 200 с прежним заказом (server.js:15-16) → s1-1
- GET свой → 200 `{id,lines,total,status,createdAt}` (server.js:31) → s3-3, s4-3
- GET чужой/нет → 404 `{"error":"not_found"}` (server.js:30) → s4-1
- cancel свой → 200 `{id,status:"cancelled"}` (server.js:43) → s3-1
- cancel повторно → 409 `{"error":"already_cancelled"}` (server.js:41) → s3-2
- cancel чужой/нет → 404 `{"error":"not_found"}` (server.js:40) → s4-2
- Тело > 5 МБ → 413 `{"error":"too_large"}` (lib/app.js:105) → отчёт: такое тело не положить в шаг

## Числа
- до 20 позиций, qty 1..99 (orders.js:5,10) → s2-3, s2-5
- Цена из каталога, сумма = price × qty, в тийинах; цена клиента игнорируется (orders.js:11) → s1-1, s3-3
- id = max + 1 (server.js:20) → s1-1 (2), s4-4 (3)

## Ветки / поведение
- Ключ идемпотентности — в рамках магазина (server.js:15) → s4-4
- Тот же ключ + другой состав → прежний заказ, без ошибки (server.js:15) → s1-2, отчёт «Не решено»
- Ключ проверяется до проверки тела (server.js:14-17) → s1-2
- Пустой Idempotency-Key = без ключа (server.js:14) → отчёт
- Отмена чужого не меняет его статус → s4-3
- Number(id): `1.0`, `01`, `0x1` находят заказ 1 (server.js:29,40) → отчёт «Не решено»
- Одинаковый sku в двух позициях — две строки, лимит 99 на строку (orders.js:7-12) → отчёт «Не решено»

## Расхождения / поломки
- Позиция `null` → TypeError на `it.sku` → 500 `Internal error` (orders.js:8) → s2-6, отчёт «Вероятный баг»

## Чего нет
- Нет списка заказов GET /api/orders — задача не просит → нет шага
- Нет проверки Content-Type → отчёт не нужен (задача молчит)
