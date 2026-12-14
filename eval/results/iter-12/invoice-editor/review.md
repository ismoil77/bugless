# Review: invoice-editor (eval-12)

## Questions (written before reading steps.json)
Q1 List /invoices as accountant: columns Номер/Клиент/Итого/Статус, rows with values, «Без номера» for draft, «Новый счёт» shown (server.js:21-23) — s1-1 (ИП Каримов без итого — Не решено в отчёте)
Q2 List as viewer: same columns/rows, no «Новый счёт» (server.js:22) — s4-1
Q3 Viewer POST /invoices/new → 403 «Нет доступа» (server.js:28) — missing → report (лимит)
Q4 Unsigned: page → /login (server.js:9), API → 401 unauthorized (server.js:10) — API s5-1; страница → report (лимит)
Q5 Missing id: page 404 «Счёт не найден» (server.js:42), API 404 not_found (server.js:69) — страница s1-3; API → report
Q6 «Новый счёт» defaults: empty client, due today, discount 0, one line qty 1, empty price, НДС 12%, «Удалить» disabled, «Сохранить» inactive (server.js:32, invoice.js:74) — s2-1
Q7 Totals recompute live on input; discount rounded DOWN with fractional data (calc.js:10 floor vs invoice.js:28 round — likely bug) — s1-2, s2-5
Q8 VAT computed after discount (intent) vs per-line before discount (calc.js:7, invoice.js:26) — likely bug — s2-5, s2-7, s2-11
Q9 What is seen before save equals what is saved (list total vs editor total; prepared draft #2) — s2-11
Q10 Price with 2 decimals accepted, 3 decimals refused with text (invoice.js:21, calc.js:25); price 0 refused — s2-3/s2-4; цена 0 → report
Q11 Qty 999 ok / 1000 refused; 1 ok / 0 refused (calc.js:24) — 999 s1-6, 1000 s2-3; 0 → report (мутант <1→<0 выживает)
Q12 Discount 50 ok / 51 refused «Скидка от 0 до 50%» (calc.js:19) — s2-5/s2-3
Q13 Client empty → «Укажите клиента» (invoice.js:106) — s2-3
Q14 Due today ok / yesterday refused «Срок оплаты не раньше сегодняшнего дня» (invoice.js:107); server does not check due (calc.js validate) — likely bug via API — s2-3/s2-4; сервер → report Not handled
Q15 Desc empty → «Опишите позицию» (invoice.js:110) — s2-3
Q16 20 lines: «Добавить строку» disabled + hint «Не больше 20 строк»; 19 → enabled (invoice.js:77-78); API 21 lines → 422 «Не больше 20 позиций» (calc.js:21) — s1-4, s1-5, s3-2
Q17 One line: «Удалить» disabled; API 0 lines → 422 (calc.js:20) — s2-1; API 0 строк → report
Q18 «Сохранить» inactive until change, active after, inactive after success, toast «Черновик сохранён» (invoice.js:35,130) — s1-2, s1-6, s2-6
Q19 Saved values after reload (client, line, discount) — s1-7, s2-7
Q20 «Выставить» disabled + «Сначала сохраните» while dirty (invoice.js:36-37) — s2-4, s2-6
Q21 Issue: confirm text, cancel keeps draft; OK → number INV-2026-0008, title «Счёт INV-2026-0008», status «Выставлен», fields locked (invoice.js:84-95, server.js:96) — s2-2, s2-8; Отмена → report
Q22 Issue invalid draft → 422 toast «Заполните счёт полностью и сохраните» (invoice.js:137) — s2-2
Q23 Issued invoice via API PUT → 409 issued; issue again → 409 (server.js:80,91) — s3-1, s2-9
Q24 Viewer opens draft: «Только просмотр», fields disabled, no buttons (invoice.js:91-94); API PUT → 403 forbidden (server.js:75) — s4-2, s4-3
Q25 Viewer POST /api/invoices/:id/issue — no role check (server.js:88-90) — likely bug — s4-4
Q26 Stale tab: save to issued invoice → toast «Счёт уже выставлен, изменения не сохранены» (invoice.js:125) — s2-10
Q27 Server 422 for VAT not 0/12, bad_json 400 (calc.js:26, server.js:77) — report (лимит)

## Recompute (node -e from calc.js + data.json)
- list totals: 1 → 3 360,00 сум; 2 → 84,75 сум; 3 → 200,00 сум
- s1-2 discount 8749×10%: round 875 (page), floor 874 (server/intent −8,74)
- s2-4: 999,99 / 120,00 / 1 119,99 сум
- s2-5: code 499,99 / 120,00 / 620,00; page discount 500,00; intent 560,00 (НДС 60,00)
- s1-6: 10 170,00 сум (19 строк, первая 999)
- sessions in s3/s4 GET → 200; no-session GET → 401 unauthorized; /invoices without session → 302 /login

## Mutants
- discount floor→round: s1-2, s2-5 fail. VAT round→floor: s2-4 (119,99) fails. discount <0→<=0: s1-6 save fails. qty <1→<0: survives (no qty 0 step, report). price <=0→<0: survives (report). MAX_LINES ±1: s1-4/s1-5/s3-2 fail. issue role: s4-4.

## Critics
- tester: viewer POST /invoices/new 403, API 404, 400 bad_json, page redirect without login, qty 0, price 0, Отмена в confirm — no steps (limit 25), in report.
- runner: s1-4, s1-5, s2-1 had 4 things; s2-5 said «Остаться», Chrome's reload dialog has «Отмена».
- auditor: s4-4 expected `403`, a code the issue route never sends (invented for fixed code).

## Changes vs steps.before-review.json
- s1-4: dropped «Итого 200,00 сум» (4 things; same total in s1-1 list).
- s1-5: dropped «Итого 190,00 сум» (4 things; 19 строк reflected in s1-6 total).
- s2-1: dropped title «Черновик счёта» (4 things; checked in s2-9).
- s2-5: «Остаться» → «Отмена» (reload confirm wording).
- s4-4: «Отказ с кодом 403; счёт не выставлен…» → «Запрос отклонён (не 200), номера INV-2026-0009 нет» (server.js:88-93 has no refusal; code not named by intent).
