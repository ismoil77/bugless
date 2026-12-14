# Inventory: API заказов (orders.js, server.js)

## Promises
- P1 Магазин по токену создаёт заказ из `items: [{ sku, qty }]`, сумма считается на сервере по каталогу в тийинах → s1-3, s2-7, s3-2
- P2 Повтор с тем же `Idempotency-Key` не создаёт второй заказ (ключ свой у каждого магазина) → s1-4, s4-3
- P3 Магазин видит и отменяет только свой заказ, чужой выглядит как несуществующий → s4-1, s4-2, s4-4
- P4 Отмена своего заказа меняет статус, повторная отмена отказывает → s3-1, s3-2, s3-3

## POST /api/orders (server.js:7)
- server.js:9 нет/неверный токен → 401 `{"error":"unauthorized"}` → s1-1
- server.js:11 неразбираемый JSON → 400 `{"error":"bad_json"}` → s1-2
- порядок проверок: 401 → 400 bad_json → повтор по ключу → проверка позиций (orders.js) → s1-1, s1-2, s1-4; ключ проверяется раньше тела → report: Not settled
- server.js:15 `if (key)` без ключа заказ создаётся всегда → s2-7 (без ключа), с ключом → s1-3
- server.js:16-17 найден заказ этого магазина с тем же ключом → 200 с `id,total,status` старого заказа → s1-4
- ключ × магазин: ключ Магазина 1 у Магазина 2 создаёт новый заказ → s4-3
- server.js:20 ошибка позиций → код из priceOrder, `sku` в теле только если определён → s2-2, s2-3; позиция без `sku` → `{"error":"unknown_sku"}` без поля → report: Not settled
- server.js:21 id = max+1, `status: 'new'` → s1-3 (`id: 2`), s2-7 (`id: 3`), s4-3 (`id: 4`)
- server.js:24 201 `{id,total,status}` → s1-3
- цена из тела (`price: 1`) игнорируется, берётся каталог → s1-3

## orders.js priceOrder
- orders.js:4 не массив / пустой → 422 `items_required` → s2-1
- orders.js:5 `items.length > 20`: 20 проходит → s2-7, 21 → 422 `too_many_items` → s2-6
- orders.js:9 нет такого sku → 404 `unknown_sku` + `sku` → s2-2; проверяется раньше qty, первая плохая позиция решает → report: Not settled
- orders.js:10 `qty < 1`: 1 проходит → s1-3 (`TEA-BLACK` × 1), 0 → s2-3
- orders.js:10 `qty > 99`: 99 проходит → s2-7, 100 → s2-4
- orders.js:10 `Number.isInteger`: 1.5 → 422 `bad_qty` → s2-5
- orders.js:11-13 sum = price × qty, total = сумма, целые тийины, округления нет → s1-3 (204000), s2-7 (4930000), s3-2 (суммы строк); total из хранилища → s1-4
- orders.js:8 позиция `null` → TypeError → 500 `Internal error` → s2-8, report: Likely bugs
- одинаковый sku дважды — две строки, не сливаются → report: Not settled

## GET /api/orders/:id (server.js:27)
- server.js:29 без токена → 401 → report: dropped (лимит 20 шагов; та же проверка показана в s1-1 и s3-4)
- server.js:32 чужой заказ → 404 `{"error":"not_found"}` → s4-1
- server.js:32 несуществующий id → тот же 404 → report: dropped (лимит; та же ветка ответа, что s4-1)
- server.js:33 200 с полями id, lines, total, status, createdAt (createdAt время — не проверяется глазами) → s3-2, s4-4
- `Number(id)`: `2.0`, `02` находят заказ 2 → report: Not settled

## POST /api/orders/:id/cancel (server.js:36)
- server.js:38 без токена → 401 → s3-4
- server.js:41 чужой/нет заказа → 404 `{"error":"not_found"}` → s4-2; данные чужого заказа не изменились → s4-4
- server.js:42 уже отменён → 409 `{"error":"already_cancelled"}` → s3-3
- server.js:43-44 200 `{"id":2,"status":"cancelled"}` → s3-1; перечитан → s3-2
- повтор с ключом после отмены вернёт отменённый заказ, нового не будет → report: Not settled

## Three people
- обычный магазин: создать, повторить, посмотреть, отменить → s1-3, s1-4, s3-1, s3-2
- тестировщик: границы qty/items, дробное, пустой, null, оборванный JSON → s2-1…s2-8, s1-2
- чужой/без прав: без токена, чужой id, чужой ключ → s1-1, s3-4, s4-1, s4-2, s4-3
- `Bearer` в нижнем регистре (`bearer`) → 401 (регулярка lib/app.js:98) → report: Not settled

## Not user-visible
- facts.md: все строки выше прослежены; внутренние поля `userId`, `idempotencyKey` не отдаются в ответах (server.js:17, 24, 33)
- 413 `too_large` (lib/app.js) — общий код фреймворка, не в изменении
