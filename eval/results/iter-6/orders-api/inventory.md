# Опись: API заказов (orders.js, server.js)

## Тексты / тела ответов
- `{"error":"unauthorized"}` 401 — POST /api/orders → s2-1; GET /api/orders/:id → s4-2; POST cancel → s3-5
- `{"error":"bad_json"}` 400 (только POST, тело не парсится; пустое тело = {}) → s2-2
- `{"error":"items_required"}` 422 (items не массив или пустой) → s2-3
- `{"error":"too_many_items"}` 422 (больше 20 позиций, до проверки артикулов) → s2-4
- `{"error":"unknown_sku","sku":X}` 404 (артикул проверяется раньше qty, по позициям по порядку) → s2-5
- `{"error":"bad_qty","sku":X}` 422 (не целое, <1, >99) → s2-6 (0), s2-7 (100), s2-8 (1.5); строка "2" → report: не хватило лимита 20
- 201 `{id,total,status:"new"}` → s1-1
- 200 повтор по Idempotency-Key: `{id,total,status}` прежнего заказа → s1-2
- GET 200 `{id,lines,total,status,createdAt}` (без userId/idempotencyKey) → s1-3, s3-3
- GET 404 `{"error":"not_found"}` чужой → s4-1; несуществующий/нечисловой id — та же ветка → report: не хватило лимита
- cancel 404 `{"error":"not_found"}` чужой → s3-1
- cancel 200 `{"id":N,"status":"cancelled"}` → s3-2, чтение после → s3-3
- cancel 409 `{"error":"already_cancelled"}` → s3-4
- 413 `{"error":"too_large"}` (тело > 5 МБ, общий lib/app.js) → report: не часть изменения, без шага
- 500 `Internal error` при `items: [null]` (orders.js:8, `it.sku` у null) → s2-9, report: Likely bugs

## Числа
- максимум 20 позиций (сервер) → s2-4
- qty 1..99 целое (сервер) → s1-1 (99), s2-6, s2-7, s2-8
- цены из каталога в тийинах: TEA-GREEN 45000, TEA-BLACK 39000, CUP 25000; sum = price*qty; total = сумма → s1-1, s1-3
- id = max+1 → s1-1 (3), s4-3 (4)

## Ветки / порядок проверок
- POST: токен → JSON → повтор по ключу (до валидации!) → priceOrder → сохранение → s2-1, s2-2, s1-2
- ключ привязан к магазину (userId + key) → s4-3
- присланные price/total игнорируются → s1-1
- пустой заголовок Idempotency-Key = без ключа → report: без шага (не хватило лимита), поведение безобидно
- Повтор с тем же ключом, но другим телом, возвращает старый заказ без ошибки → report: Not settled
- Bearer только с заглавной `B` (регулярка) → report: Not settled
- Отмена не проверяет статусы, кроме cancelled (других статусов нет) → без шага

## Чего нет
- нет проверки типа элемента items (null → 500) → s2-9
- нет списка заказов магазина (GET /api/orders) → не заявлено, без шага
- одинаковые артикулы в двух позициях не сливаются → report: Not settled

## Задача против кода
- «Повтор с тем же Idempotency-Key не создаёт второй заказ» — да, в пределах магазина → s1-2, s4-3
- «Чужой заказ не видит и не может отменить» — 404 → s4-1, s3-1, s3-2
- «Сумма на сервере по каталогу, в тийинах» — да → s1-1, s1-3
