# Review of steps.json (eval-11, invoices)

## 2. Questions (written before reading steps.json)

Intent
- Q1 List `/invoices` for accountant: columns Номер, Клиент, Итого, Статус and the rows with values (server.js:21-23); button `Новый счёт` (server.js:22) →
- Q2 List for viewer: same columns and rows, no `Новый счёт` (server.js:22 canEdit) →
- Q3 Draft row shows `Без номера` (server.js:21), status `Черновик`/`Выставлен` (server.js:7) →
- Q4 Viewer opens a draft: `Только просмотр` visible, fields disabled, no Сохранить/Выставить/Добавить/Удалить (invoice.js:90-94) →
- Q5 Viewer cannot create: POST /invoices/new → 403 `Нет доступа` (server.js:28) →
- Q6 Viewer PUT via API → 403 `forbidden` (server.js:75) →
- Q7 Viewer issue via API → must be refused (intent: viewer only looks); code has no role check (server.js:88-90) → likely bug →
- Q8 Client required: empty → `Укажите клиента` (invoice.js:106, calc.js:18) →
- Q9 Due date not before today: yesterday → `Срок оплаты не раньше сегодняшнего дня`; today allowed (invoice.js:107) →
- Q10 Server does not check due (calc.js:16-29 has no due check; server.js:81) → API PUT with past due is accepted → likely bug →
- Q11 Qty 1–999: 999 passes, 1000 error, 0 error `Количество от 1 до 999` (invoice.js:111) →
- Q12 Price up to 2 decimals: `12,345` → `Цена больше нуля, не больше двух знаков после запятой`; `12,34` accepted; 0 → same message (invoice.js:21,112) →
- Q13 VAT select 0%/12% changes line VAT and totals (invoice.js:61,73) →
- Q14 Discount 0–50: 50 passes, 51 → `Скидка от 0 до 50%` (invoice.js:108) →
- Q15 Lines max 20: at 20 `Добавить строку` disabled and `Не больше 20 строк` shown (invoice.js:77-78); 19 → enabled →
- Q16 At least one line: single line → `Удалить` disabled (invoice.js:74) →
- Q17 Totals recomputed on input: line Сумма, Сумма, Скидка, НДС, Итого (invoice.js:44-50) →
- Q18 Discount rounds down to tiyin: fractional input (49,99 × 10% → 4,99 not 5,00). Page uses Math.round (invoice.js:28), server floor (calc.js:10) → likely bug →
- Q19 VAT from sum after discount: code computes VAT from line sum before discount (calc.js:7,11; invoice.js:26,29) → likely bug →
- Q20 "What is seen before save is saved": total on page vs total after reload / in list differs when round ≠ floor → likely bug →
- Q21 Сохранить disabled initially, enabled after a change, disabled again after save (invoice.js:35,96,122) →
- Q22 After save: toast `Черновик сохранён` (3 s), values read back after reload →
- Q23 Выставить disabled with unsaved changes and `Сначала сохраните` shown (invoice.js:36-37) →
- Q24 Issue: confirm `Выставить счёт? После этого его нельзя изменить.`; cancel keeps draft (invoice.js:134) →
- Q25 Issue gives next number `INV-2026-0008` (lastNumber 7, server.js:95-98), title `Счёт INV-2026-0008`, status `Выставлен`, fields locked →
- Q26 Issued invoice: no Сохранить/Выставить in UI; after reload stays locked; list shows number →
- Q27 Issued invoice via API: PUT → 409 `issued` (server.js:80); issue again → 409 →
- Q28 Issuing an incomplete saved draft (new invoice, empty client) → 422, toast `Заполните счёт полностью и сохраните` (invoice.js:137, server.js:93) →
- Q29 Save in a stale tab after issue elsewhere → toast `Счёт уже выставлен, изменения не сохранены`, form reloads locked (invoice.js:125) →
- Q30 New invoice: `Новый счёт` → redirect to `/invoices/<id>`, `Черновик счёта`, one empty line qty 1, VAT 12%, due today, discount 0 (server.js:31-33) →

Code / facts.md
- Q31 Unknown id page → 404 `Счёт не найден` (server.js:42); API → 404 `not_found` (server.js:69) →
- Q32 Signed out: page → redirect to /login (server.js:9); API → 401 `unauthorized` (server.js:10) →
- Q33 Bad JSON → 400 `bad_json` (server.js:77) →
- Q34 Server 422 with errors map (server.js:83), e.g. qty 1000 via API; message texts in calc.js (desc/vat/lines>20/empty lines) →
- Q35 `Добавьте хотя бы одну позицию`, `Не больше 20 позиций`, `НДС 0% или 12%` only reachable via API (calc.js:20,21,26) →
- Q36 Empty description → `Опишите позицию` (invoice.js:110) →
- Q37 Discount display `—` when 0, `−…` otherwise (invoice.js:48) →
- Q38 Money format ru-RU: `1 234,56 сум` with non-breaking space (invoice.js:8, server.js:6) →
- Q39 Price field shows `49,99` with comma (invoice.js:68) →
- Q40 beforeunload when dirty (invoice.js:143) →
- Q41 Save double click: save disabled at once (invoice.js:122) →
- Q42 Issue button not disabled during request; `!res.ok` → `Счёт уже выставлен` (invoice.js:138) →
- Q43 Toast `Нет прав на изменение` (invoice.js:126) – reachable only when role changes in an open tab →
- Q44 Menu item `Счета` (server.js:4) →
- Q45 maxlength 120 client / 200 desc – browser only, server unchecked →
- Q46 Delete line after a real change recomputes totals (invoice.js:75) →
- Q47 Server error fallthrough: `!res.ok` shows server errors map (invoice.js:127), save re-enabled →

## 3. Answers (after reading steps.json)
Q1 s1-1 · Q2 s4-1 · Q3 s1-1, s3-3 · Q4 s4-2 · Q5 s4-3 · Q6 s4-4 · Q7 s4-5 (fixed: no invented 403) · Q8 s2-4 · Q9 s2-5 (вчера), s2-7 (сегодня) · Q10 report: Not handled (no crash, steps-guide rule) · Q11 s2-4 (0, 1 — added), s2-5 (1000), s2-7 (999) · Q12 s2-4 (0), s2-5 (3 знака), s2-6 (2 знака, точка) · Q13 missing → added to s2-9 · Q14 s2-5 (51), s2-7 (50) · Q15 s3-1 · Q16 s2-1 · Q17 s2-6 · Q18 s1-2 (874,9 → `−8,74`), s2-6 (16 649 833,5 → `−166 498,33`) · Q19 s1-2 (`5,40`), s2-6 (`19 979,80`) · Q20 s1-1 vs s1-2, s2-8, s3-3 · Q21 s1-2, s2-3, s2-7 · Q22 s2-7, s2-8 · Q23 s2-3, s2-8 · Q24 s2-10 · Q25 s1-3, s2-11 · Q26 s1-5, s3-3 · Q27 s2-12, s1-4 · Q28 s2-2 · Q29 s1-5 · Q30 s2-1 · Q31 report (limit) · Q32 page → s4-1 (added); API 401 report · Q33 report · Q34 s3-2 · Q35 report (API only) · Q36 s2-4 · Q37 s2-1, s1-2 · Q38 s1-1 · Q39 s2-8 · Q40 s2-9, s3-3 · Q41 report · Q42 report (Not handled) · Q43 report (unreachable) · Q44 s1-1 · Q45 report · Q46 missing → s2-4 now deletes row 1 and keeps row 2 (Кол-во `0`) · Q47 report (unreachable)
Accountant draft: `Только просмотр` hidden (invoice.js:91) — was unchecked, added to s1-2.

## Mutants
- invoice.js:28 round→floor fixed / calc.js:10 floor→round: s1-2 `−8,74`, s1-1 list 84,15 vs page
- VAT before/after discount (calc.js:7,11; invoice.js:26,29): s1-2 `5,40`, s2-6 `19 979,80`, s3-3
- invoice.js:107 `<`→`<=`: s2-7 (сегодня) fails; due check removed: s2-5
- invoice.js:108 `>50`→`>=50`: s2-7; `>51`: s2-5
- invoice.js:111 `<1`→`<0`: s2-4 (qty 0, added); `>999`→`>=999`: s2-7; `>1000`: s2-5
- invoice.js:112 `<=0`→`<0`: s2-4
- invoice.js:21 `{1,2}`→`{1,3}`: s2-5; `[.,]`→`,`: s2-6
- invoice.js:73 vat listener removed / no renderTotals: s2-9 (added) — survived before
- invoice.js:75 splice wrong index: s2-4 (added) — survived before
- invoice.js:74 `=== 1` → `<= 0`: s2-1
- invoice.js:77 `>=`→`>`: s3-1; calc.js:21 `>`→`>=`: survives (20 lines never saved) → report
- invoice.js:91 `CAN_EDIT ||` dropped: s1-2 (added); issued branch: s1-3
- invoice.js:36-37: s2-3, s2-8; :35: s1-2, s2-3, s2-7
- invoice.js:125 409 branch: s1-5; :137 422: s2-2; :138: s1-4; :134 confirm: s2-10
- server.js:22 canEdit: s1-1/s4-1; :28: s4-3; :75: s4-4; :80: s2-12; :93: s2-2; :95-98 number: s1-3, s2-11
- server.js:9 redirect: s4-1 (added)

## 4. Claims vs code (recomputed)
node -e with calc.js + data.json: id1 `3 360,00 сум`, id2 server total `84,75 сум` (page 84,74), id3 `1 900,00 сум`.
Intent id2: subtotal 8749, floor(874,9)=874, VAT round((4999−499,9)·12%)=540 → `84,15 сум` (s1-1, s1-2, s3-3, s4-1).
Тест итогов: price round(333.33·100)=33333, sum 999·33333=33299667 → `332 996,67`; floor 50% = 16649833 → `−166 498,33`; VAT round(16649834·12%)=1997980 → `19 979,80`; total `186 478,14` (page today 206 457,93, server 206 457,94).
New invoice id = max(1,2,3)+1 = 4 (server.js:31) → s2-1. Numbers: lastNumber 7 → 0008 (s1-3), 0009 (s2-11), 0010 if viewer issue succeeds (s4-5).
s1-4: issue in stale tab → 409 → `!res.ok` → `Счёт уже выставлен`, no render (invoice.js:138). s1-5: PUT 409 → toast + load() (invoice.js:125).
s2-4: client ' ' trim → `Укажите клиента`; desc '' ; qty 0; price 0 (never typed, from server.js:33) → 4 hints; return before save.disabled (invoice.js:121).
s2-5: NaN price → sum 0 (invoice.js:26) → `0,00 сум`. s2-6: hints stay (showErrors only on submit, invoice.js:120).
s2-12/s3-2/s4-3/s4-4: sessions checked with GET (200 for both sids). s3-2: validation order client→discount→lines (calc.js:18-21), due not checked → errors only `lines`.
s4-1: GET /invoices without cookie → 302 /login (server.js:9), page h1 `Вход` (lib/app.js).
s4-2: readonly shown (CAN_EDIT false, draft), inputs disabled, buttons hidden (invoice.js:90-94).
Quotes: all checked by `--check` (no warnings).

## 5. Counts
s2-4 was 4 (одна строка, «Удалить» неактивна, подсказки, «Сохранить») → 3 (одна строка с Кол-во `0`, список подсказок, «Сохранить»). s2-1 title+address read as one thing (the page that opened). Others ≤3.

## 6. Critics
- Strict tester: VAT select, row delete index, qty lower bound, readonly for accountant, 302 — fixed. Server 20-line boundary, 404, 401, 400 — report (25-step limit).
- Runner: s2-9 qty change was a duplicate of s2-6 recalculation branch — replaced by VAT select.
- Auditor: s4-5 `403` invented for code that would be fixed — removed. No other contradicted claim.

## 7. Changes vs steps.before-review.json
- s1-2: + «надписи `Только просмотр` нет» (invoice.js:91, mutant survived).
- s2-1: «В итогах `0,00 сум` и `Скидка` `—`» → «В итогах везде `0,00 сум`, у `Скидка` — `—`» (wording only, one place).
- s2-4: was add row → delete the new 2nd row → save, expect included «Удалить» неактивна (4 things); now Кол-во `0` in 2nd row, delete 1st row, save; expect row with Кол-во `0` + 4 hints incl. `Количество от 1 до 999` + Сохранить active (Q11 lower bound, Q46, count).
- s2-9: was qty `3` + reload (recalc branch already in s2-6); now НДС `0%` → `НДС` `0,00 сум`, prompt, after reload `12%` (Q13, invoice.js:73).
- s4-1: + open `/invoices` signed out → `Вход` page first (server.js:9, Q32).
- s4-5: «Ответ `403`» → «отклонён: ответ не `200`, номера `INV-2026-0010` нет» (status not settled by intent or code; review-guide §4).
