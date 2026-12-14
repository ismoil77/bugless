# Inventory: API заказов

## Promises
- P1 Магазин по токену создаёт заказ из позиций, сумма считается на сервере по каталогу в тийинах → s1-1, s1-2
- P2 Повтор с тем же `Idempotency-Key` не создаёт второй заказ → s2-1, s2-2, s5-5
- P3 Чужой заказ магазин не видит и не может отменить → s4-1, s4-4, s4-5
- P4 Свой заказ можно отменить → s5-1, s5-2

## Branches and codes
- server.js:9 POST без токена `401 {"error":"unauthorized"}` → s3-1; неверный токен → s3-2; без `Bearer` (lib/app.js tokenUser regex) → s3-3
- server.js:11 `400` `bad_json` → s3-4
- server.js:15 `if (key)`: есть ключ → s1-1; нет ключа → s1-3
- server.js:17 `if (prev)`: повтор `200` (не 201) → s2-1; другой состав с тем же ключом → s2-2; ключ другого магазина → s2-3; после отмены → s5-5
- server.js:15-20 ключ проверяется до проверки тела, неудачный запрос ключ не сохраняет → s2-4, s2-5
- server.js:20 `if (priced.error)`, поле `sku` только если задано → s3-8 (есть), s3-9 (нет)
- server.js:24 `201 {id,total,status}` → s1-1
- server.js:33 GET `200 {id,lines,total,status,createdAt}` → s1-2
- server.js:29 GET без токена → s4-3
- server.js:32 `if (!o || o.userId !== user.id)` `404` `not_found`: чужой → s4-1, несуществующий → s4-2, свой → s1-2
- server.js:38 cancel без токена → s5-4
- server.js:41 cancel `404` `not_found` (чужой) → s4-4; данные не изменились → s4-5
- server.js:42 `409` `already_cancelled` → s5-3
- server.js:44 `200 {id,status:"cancelled"}` → s5-1; перечитано → s5-2
- orders.js:4 `items_required`: не массив → s3-5; пустой → s2-4
- orders.js:5 `items.length > 20` `too_many_items`: 20 → s3-6, 21 → s3-7
- orders.js:9 `unknown_sku` (артикул раньше количества) → s3-8
- orders.js:10 `bad_qty`: `qty < 1` 0 → s3-10, 1 → s2-5/s3-6; `qty > 99` 99 → s3-11, 100 → s3-12; не целое 1.5 → s3-13; строка → s3-14
- orders.js:8 позиция `null` → TypeError, 500 → s3-15, report: Likely bugs
- orders.js:11-13 цена и итог из каталога, подставные `price`/`total` игнорируются → s1-1; строки заказа → s1-2
- lib/app.js:46 тело больше 5 МБ → 413 `too_large` → report: Not handled (не часть изменения, общий код)

## Numbers
- 20 позиций максимум (сервер) → s3-6, s3-7; qty 1..99 (сервер) → s3-10..s3-12; цены целые тийины, округления нет → s1-1

## Not there
- Нет проверки, что повтор с ключом совпадает по телу → s2-2, report: Not settled
- Повтор отдаёт `200`, а не `201` → s2-1, report: Not settled
- Нет запрета повторяющихся `sku` в одном заказе → report: Not settled
- Отмена возможна в любом статусе, кроме `cancelled` → report: Not settled
- Артикул сравнивается точно, с учётом регистра (`cup` не найдётся) → report: Not settled
- `GET /api/orders/1.0` находит заказ 1 (`Number(id)`) → report: Not settled

## Not user-visible
- server.js:21 поля `idempotencyKey`, `createdAt`, `userId` в записи — внутреннее хранение (`createdAt` виден в GET → s1-2, дата в формате ISO)
