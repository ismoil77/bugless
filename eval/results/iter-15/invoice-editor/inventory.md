# Stock list

## Promises
- P1 list with number, client, total, status → s1-1, s5-2
- P2 accountant creates and edits, viewer only looks (every route) → s1-2, s5-1, s5-2, s5-3, s5-4 (likely bug: issue has no role check)
- P3 client required → s1-4; due not before today → s1-4 (page), s4-1 (likely bug: server has no check on PUT or on issue)
- P4 qty 1–999, price two decimals, VAT 0/12, discount 0–50 → s1-4, s1-5, s1-6
- P5 1 to 20 lines → s1-2, s4-2, s4-3, s4-4
- P6 totals at once while typing → s1-6, s2-4, s2-5; discount rounded down → s2-1 (likely bug); VAT after discount → s2-3, s2-4 (likely bug)
- P7 what is seen before saving is what is saved → s2-1, s2-2, s3-2
- P8 «Сохранить» active only with changes → s1-2, s1-7
- P9 number in sequence, invoice closed in UI and API → s3-3, s3-5, check c10
- P10 save before issuing → s1-6

## Texts
- server.js:4, 23 menu `Счета`, columns `Номер` `Клиент` `Итого` `Статус` → s1-1
- server.js:6 / static/invoice.js:8 money format, `сум` → s1-6
- server.js:7, 21 `Черновик`, `Выставлен`, `Без номера` → s1-1
- server.js:22 `Новый счёт` → s1-2, absent for viewer s5-2
- server.js:28 `Нет доступа` → check c7
- server.js:42 `Не найдено`, `Счёт не найден` → check c13
- server.js:43, 44 `Счёт`, `Статус:` → s1-3
- server.js:45 `Только просмотр` → s5-3; viewer on an issued invoice does not get it → report: Not settled
- server.js:48, 49, 52, 55 labels `Срок оплаты`, `Позиция`, `Кол-во`, `Цена, сум`, `НДС`, `Сумма`, `Скидка, %`, `Скидка` → s1-4, s1-5, s2-4
- server.js:51 `Добавить строку`, `Не больше 20 строк` → s4-2
- server.js:59, 60 `Сохранить`, `Выставить`, `Сначала сохраните` → s1-6
- server.js:98 number INV-year-0008 → s3-3
- calc.js:18, 19, 23, 24, 25 `Укажите клиента`, `Скидка от 0 до 50%`, `Опишите позицию`, `Количество от 1 до 999`, `Цена больше нуля, не больше двух знаков после запятой` → s1-4
- calc.js:20 `Добавьте хотя бы одну позицию` (page cannot reach it) → check c23
- calc.js:21 `Не больше ${MAX_LINES} позиций` (page cannot reach it) → check c24
- calc.js:26 `НДС 0% или 12%` (page cannot reach it) → check c31
- static/invoice.js:62 `Удалить` → s2-5
- static/invoice.js:84 `Счёт ${inv.number}`, `Черновик счёта` → s3-3, s1-2
- static/invoice.js:107 `Срок оплаты не раньше сегодняшнего дня` → s1-4
- static/invoice.js:125 `Счёт уже выставлен, изменения не сохранены` → s3-5
- static/invoice.js:126 `Нет прав на изменение` → s5-1
- static/invoice.js:130 `Черновик сохранён` → s1-7
- static/invoice.js:134 `Выставить счёт? После этого его нельзя изменить.` → s1-3, cancel s3-2
- static/invoice.js:137 `Заполните счёт полностью и сохраните` → s1-3
- static/invoice.js:138 `Счёт уже выставлен` → s3-4

## Numbers, boundaries, rounding
- server.js:47, static/invoice.js:58 maxlength 120 / 200, browser only → report: Not handled
- server.js:52, calc.js:19 discount: 0 → s2-5, s3-2, 50 → s1-6, 51 → s1-4, -1 → check c20
- static/invoice.js:59, calc.js:24 qty: 1 → s2-1, 999 → s1-6, 0 → s1-4, 1000 → s1-5
- calc.js:25 price: 0 → check c29, empty → s1-4, 0,01 → s4-3, three decimals → s1-5
- calc.js:2, 21, static/invoice.js:74, 77, 78 lines: one line cannot be deleted → s1-2; 19, 20 → s4-2, s4-4; 21 → check c24
- calc.js:7, static/invoice.js:26 VAT to nearest per line: 5.9988 up → s2-5; after discount 5.3989 up, 1.0832 down → s2-4; rule not in the task → report: Not settled
- calc.js:10 floor against static/invoice.js:28 round → s2-1, s2-2
- static/invoice.js:21, 22, 68 price with a comma → s1-6, with a dot → s2-4, shown with two decimals → s1-6, s4-3
- server.js:29 default due is today by UTC → s1-2; night hours → report: Not settled
- static/invoice.js:16 toast 3000 ms → s1-3

## Combinations
- discount × VAT: 50/0 s1-6; 10/0 s2-1; 10/12 s2-3; 10/12+0 s2-4; 0/12+0 s2-5
- role × status: accountant draft s1-2; accountant issued s3-3; viewer draft s5-3; viewer issued → report: Not settled

## Statuses and branches
- server.js:9 302 → check c1, check c2, check c3 (POST /invoices/new uses the same helper; tried by hand, answers 302)
- server.js:10 401 → check c4, check c5, check c6
- server.js:75 403 → check c8, check c9, s5-1; server.js:28 → check c7, check c33
- server.js:77 400 → check c17
- server.js:69, 79, 91 404 → check c14, check c15, check c16
- server.js:80, 92 409 → check c10, check c11, s3-4, s3-5
- server.js:83 422 → checks of every field, then check c32
- server.js:93 422 → s1-3
- server.js:88 issue without a role check → s5-4 (likely bug)
- server.js:36 302 to the new invoice → s1-2
- server.js:81 client of spaces refused → check c18; trimming of a saved client → report: Not covered

## Control states
- static/invoice.js:35, 36, 37, 122 save, issue, hint → s1-2, s1-6, s1-7
- static/invoice.js:41 errors shown and cleared → s1-4, s1-5
- static/invoice.js:46–50 totals block, `—` with no discount → s2-5
- static/invoice.js:66–69, 86–88 saved values shown again → s3-2, s4-3
- static/invoice.js:91–95 locked view → s3-3, s5-3
- static/invoice.js:143 beforeunload → s3-1
- escaping of the client in the list → s1-1

## Not there
- static/invoice.js:123, 135, 145 no catch, 401 silent; calc.js:22 null line gives 500; style.css no narrow screen rules → report: Not handled

## Not user-visible
- static/invoice.js:13, 14 toast element; static/invoice.js:55 table clearing loop; server.js:58 slice for the date; server.js:13 home page moved to the shared helper, same answer
