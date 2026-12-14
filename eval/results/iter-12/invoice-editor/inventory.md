# Inventory

## Promises
- P1 Бухгалтер создаёт и правит черновик, зритель только смотрит (UI и API) → s1-1, s2-1, s4-1, s4-2, s4-3, s4-4
- P2 Итоги на лету: сумма, скидка вниз до тийина, НДС от суммы после скидки, итого; что видно, то и сохраняется → s1-2, s2-4, s2-5, s2-7, s2-11
- P3 «Сохранить» только при изменениях; «Выставить» только после сохранения, номер INV-2026-0008 по порядку → s2-4, s2-6, s2-8
- P4 Выставленный счёт нельзя менять ни в UI, ни через API → s2-8, s2-10, s3-1

## Texts
- Меню `Счета`, заголовок `Счета`, колонки `Номер` `Клиент` `Итого` `Статус` (server.js:4,23) → s1-1
- `Без номера` (server.js:21), статусы `Черновик` / `Выставлен` (server.js:7, invoice.js:85) → s1-1, s2-2, s2-8
- `Новый счёт` есть у бухгалтера, нет у зрителя (server.js:22) → s1-1, s4-1
- `сум`, формат ru-RU с 2 знаками (server.js:6, invoice.js:8) → s1-1, s2-4
- `Нет доступа` 403 на POST /invoices/new для зрителя (server.js:28) → report: Not covered (step limit)
- `Не найдено` / `Счёт не найден` (server.js:42) → s1-3
- `Счёт` (заголовок вкладки, server.js:43) → s1-3 (в сравнении с `Не найдено`), иначе Not user-visible
- Подпись Статус: (server.js:44) → s2-2
- `Только просмотр` у зрителя на черновике (server.js:45, invoice.js:91) → s4-2; скрыт у зрителя на выставленном → report: Not settled
- Подписи `Клиент`, `Срок оплаты`, `Позиция`, `Кол-во`, Цена, сум, `НДС`, `Сумма`, Скидка, %, `Скидка` (server.js:47-55) → s2-1, s2-4
- `Добавить строку`, `Не больше 20 строк` (server.js:51, invoice.js:77-78) → s1-4, s1-5
- `Удалить` неактивна при одной строке (invoice.js:62,74) → s2-1, s1-5
- `Сохранить` (server.js:59) → s1-2, s1-6, s2-6
- `Выставить`, `Сначала сохраните` (server.js:60, invoice.js:36-37) → s2-4, s2-6
- `Укажите клиента` (calc.js:18, invoice.js:106) → s2-3
- `Срок оплаты не раньше сегодняшнего дня` (invoice.js:107) → s2-3
- `Скидка от 0 до 50%` (calc.js:19, invoice.js:108) → s2-3
- `Добавьте хотя бы одну позицию` (calc.js:20) → report: Not covered (only via API, step limit)
- `Не больше ${MAX_LINES} позиций` (calc.js:21) → s3-2
- `Опишите позицию` → s2-3
- `Количество от 1 до 999` → s2-3; 999 допустимо → s1-6
- `Цена больше нуля, не больше двух знаков после запятой` → s2-3
- `НДС 0% или 12%` (calc.js:26) → report: Not covered (only API, select gives 0/12)
- `Счёт ${inv.number}` → s2-8; `Черновик счёта` → s2-1, s2-9
- `Счёт уже выставлен, изменения не сохранены` (invoice.js:125) → s2-10
- `Нет прав на изменение` (invoice.js:126) → report: Not covered (viewer never sees the save button)
- `Черновик сохранён` (invoice.js:130), toast 3000 ms (invoice.js:16) → s1-6, s2-6
- `Выставить счёт? После этого его нельзя изменить.` (invoice.js:134) → s2-2
- `Заполните счёт полностью и сохраните` (invoice.js:137) → s2-2
- `Счёт уже выставлен` (invoice.js:138) → s2-9

## Numbers and boundaries
- Скидка 0..50 целое (calc.js:19, invoice.js:108): 50 ok → s2-5, 51 error → s2-3
- Кол-во 1..999 (calc.js:24): 999 ok → s1-6, 1000 error → s2-3
- Цена > 0, до 2 знаков (invoice.js:21-22): `333,33` ok → s2-4, `333,333` error → s2-3; цена `0` → report: Not covered (same message)
- Строк ≤ 20 (calc.js:21, invoice.js:77): 20 add disabled → s1-4, 19 → s1-5, 21 via API → s3-2; ≥1 (invoice.js:74) → s2-1
- Клиент maxlength 120, позиция maxlength 200 → report: Not covered (browser limit, no server check)
- Скидка floor в calc.js:10, но round в invoice.js:28 → s1-2 (87,49 × 10% = 8,749), s2-5 (499,995) → report: Likely bugs
- НДС считается от суммы строки до скидки (calc.js:7,11, invoice.js:26,29) → s2-5, s2-7, s2-11 → report: Likely bugs
- НДС per-line Math.round (calc.js:7): 4999 × 12% = 599,88 → 600 → s1-2 indirectly; mixed rates after discount → report: Not settled
- Номер `INV-${год}-${0000}` по lastNumber (server.js:95-98): 7 → 8 → s2-8

## Branches and codes
- Без входа: страница → 302 /login (server.js:9) → report: Not covered (step limit); API 401 `{"error":"unauthorized"}` (server.js:10) → s5-1
- PUT 403 forbidden (server.js:75) → s4-3
- PUT 400 bad_json (server.js:77) → report: Not covered (step limit)
- PUT/GET/issue 404 not_found (server.js:69,79,91) → s1-3 (страница); API 404 → report: Not covered
- PUT 409 issued (server.js:80) → s3-1, s2-10; issue 409 (server.js:92) → s2-9
- PUT 422 invalid + errors (server.js:83) → s3-2
- issue 422 invalid по сохранённым данным (server.js:93) → s2-2
- issue без проверки роли (server.js:88-102) → s4-4 (ожидается отказ без выдуманного кода) → report: Likely bugs
- PUT не проверяет срок оплаты (calc.js:16-29) → report: Not handled
- Клиент обрезается на сервере (server.js:81) → report: Not covered
- dirty: save disabled initially, enabled on input, disabled during request, after success; enabled after 422 (invoice.js:35,122,127) → s1-2, s2-3, s2-6
- dirty не сбрасывается, если вернуть исходное значение → report: Not settled
- beforeunload при dirty (invoice.js:143) → s2-5
- confirm перед выставлением, отмена (invoice.js:134) → s2-2 (OK); Отмена → report: Not covered
- locked: issued или не CAN_EDIT → поля disabled, кнопки hidden (invoice.js:90-95) → s2-8, s4-2
- Скидка `—` при 0 (invoice.js:48) → s2-4
- fetch без catch (invoice.js:123,135,145) → report: Not handled
- Кнопка «Выставить» не блокируется на время запроса (invoice.js:133) → report: Not handled
- Сегодня по UTC (invoice.js:9, server.js:29, seed.js:3) → report: Not settled

## Not user-visible
- `.slice(0, 10)` (server.js:29) — дата ISO для поля по умолчанию, видна как `14.12.2026` в s2-1
- `while (table.rows.length > 1)` (invoice.js:55) — очистка таблицы перед перерисовкой
- `el.className = 'toast'` / `el.textContent = text` (invoice.js:13-14) — механика тоста
- `fetch GET` (invoice.js:145) — загрузка счёта при открытии
- `res.status === 403` (invoice.js:126) — см. `Нет прав на изменение`
- `toFixed(2).replace('.', ',')` (invoice.js:68) — показ цены `333,33` в s2-7
- `lines` в ответе API с полями `sum`/`vatSum` сохраняются обратно в data.json при следующем PUT — внутреннее
