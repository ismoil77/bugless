# Inventory

## Promises
- P1 POST /api/orders создаёт заказ, сумма по ценам каталога в тийинах, цена клиента игнорируется → s2-1, s2-8
- P2 Повтор с тем же `Idempotency-Key` не создаёт второй заказ (ключ — в пределах магазина) → s2-2, s3-2
- P3 GET /api/orders/:id отдаёт только свой заказ → s2-3, s2-8, s3-1
- P4 Отмена только своего заказа, повторная отмена отклоняется → s2-5, s2-7, s2-9, s3-1

## POST /api/orders (server.js:7, orders.js)
- server.js:9 401 `{"error":"unauthorized"}` без токена → s1-1
- server.js:11 400 `bad_json` на неверный JSON → s1-2
- server.js:15/17 `if (key)` / `if (prev)`: тот же ключ → 200 с прежним заказом → s2-2; успешное создание без ключа (key=false) → report: dropped (лимит 20)
- ключ ищется по `userId` — у другого магазина тот же ключ создаёт новый заказ → s3-2
- server.js:20 `if (priced.error)` с `sku` в теле → s1-5..s1-8
- server.js:24 201 `{id,total,status}` → s2-1
- orders.js:4 422 `items_required` (пустой список) → s1-3
- orders.js:5 `items.length > 20`: 21 → `too_many_items` s1-4; 20 разрешено → s3-2
- orders.js:9 404 `unknown_sku` + sku → s1-5
- orders.js:10 `it.qty < 1`: 0 → s1-6; 1 разрешено → s2-1 (TEA-BLACK ×1)
- orders.js:10 `it.qty > 99`: 100 → s1-7; 99 разрешено → s2-1 (CUP ×99)
- orders.js:10 `Number.isInteger`: 1.5 → s1-8
- orders.js:8 `it.sku` при `null` позиции → TypeError → 500 `Internal error` → s1-9, report: Likely bugs
- порядок проверок: sku до qty (unknown_sku раньше bad_qty) → report: Not settled
- лишние поля (`price`) игнорируются, цена из каталога → s2-1
- нет округлений: price*qty целые → s2-1
- одинаковый sku несколькими строками не склеивается → s3-2 (20 строк CUP), report: Not settled
- тот же ключ с другим телом возвращает старый заказ без сравнения тела → report: Not settled
- гонка: load/save не атомарны (server.js:13-23), параллельные запросы с одним ключом → два заказа → report: Not handled

## GET /api/orders/:id (server.js:27)
- server.js:29 401 → s2-4
- server.js:32 чужой → 404 `not_found` → s2-3
- server.js:32 несуществующий id → 404 → report: dropped (лимит 20, та же ветка ответа)
- 200 с lines/total/status/createdAt → s2-8, s3-1

## POST /api/orders/:id/cancel (server.js:36)
- server.js:38 401 → s2-6
- server.js:41 чужой/несуществующий → 404 `not_found` → s2-5
- server.js:42 409 `already_cancelled` → s2-9
- 200 `{id,status:"cancelled"}` → s2-7; чтение назад → s2-8; чужой не изменился → s3-1

## Not user-visible
- (нет)
