# Review: questions

Each line: question (source) → answer. Answers are filled in the second half. S = server.js, C = calc.js, P = static/invoice.js, L = lib/app.js. BUG = the code contradicts the intent: the step expects the intent, the report names the bug.

## Access and list
- Q1. Without signing in, do `/`, `/invoices` and `/invoices/2` redirect (302) to `/login`? (S:9, S:14, S:19, S:40) → c1, c2, c3
- Q2. Without signing in, do GET, PUT and POST issue on `/api/invoices/2` answer 401 `unauthorized`, and POST `/invoices/new` 302 to `/login`? (S:10, S:27, S:67, S:74, S:89) → c4, c5, c6; POST /invoices/new sent by hand: 302 (--check rejects it as a write)
- Q3. Is the menu item «Счета» shown next to «Главная», and does the home page still greet with «Здравствуйте, Дилноза»? (S:4, S:13-16) → menu s1-1; greeting: no step, output of server.js:15 unchanged by the diff
- Q4. Accountant's list: heading «Счета», columns «Номер», «Клиент», «Итого», «Статус», and button «Новый счёт»? (S:22-23) → s1-1, button s1-2
- Q5. Accountant's list rows by value: `INV-2026-0007`, ООО «Восток», 3 360,00 сум, «Выставлен»; and «Без номера», ИП Каримов, its total, «Черновик»? (S:6-7, S:21; seed.js:11-14) → s1-1; total of ИП Каримов: report
- Q6. Viewer's list: the same four columns and the same rows with values, but no «Новый счёт»? (S:22-23) → s5-2 (columns were missing, added)
- Q7. Is the total in the list the same as the total in the editor of that invoice after saving? (S:21, P:50) → s2-2
- Q8. Does each number / «Без номера» link open its own invoice? (S:21) → s2-3
- Q9. Missing id: page `/invoices/999` gives 404 «Счёт не найден»; GET, PUT and issue in the API give 404 `not_found`? (S:42, S:69, S:79, S:91) → c13, c14, c15, c16
## New draft
- Q10. Does «Новый счёт» create a draft and open it: «Черновик счёта», «Статус: Черновик», empty client, due = today, discount 0? (S:29-36, P:84-88) → s1-2
- Q11. Does a new draft have one line: empty description, quantity 1, empty price, НДС 12%, sum 0,00 сум; discount shown as «—»? (S:33, P:48, P:67-69) → s1-2; dash s2-5
- Q12. Is the new empty draft in the list as «Без номера» with 0,00 сум, «Черновик»? (S:21) → no step: same row code as s1-1; the empty client cell and zero total add no branch
- Q13. Does «Выставить» on a new, never filled draft (button active, nothing changed) refuse with «Заполните счёт полностью и сохраните», leave it a draft and use up no number? (S:93, P:137) → s1-3; number not used up: s3-3 gets 0008
- Q14. Viewer sending POST `/invoices/new`: 403 «Нет доступа», no invoice added? (S:28) → c7, c33 (added)
## Editor view
- Q15. Editor labels and columns: «Клиент», «Срок оплаты», «Позиция», «Кол-во», «Цена, сум», «НДС», «Сумма», «Скидка, %», buttons «Удалить», «Добавить строку», «Сохранить», «Выставить», totals «Сумма», «Скидка», «НДС», «Итого»? (S:43-60, P:58-62) → s1-2, s1-4, s1-6, s2-4, s3-3
- Q16. Does draft 2 open with its stored values: ИП Каримов, today, 10%, Доставка 1 × 49,99 12%, Упаковка 3 × 12,50 0%, line sums 49,99 and 37,50 сум? (P:66-69, P:86-88, P:46) → seed values: same render code read back in s3-2 and s4-3
## Totals (focus)
- Q17. Is every line of the totals block (Сумма, Скидка, НДС, Итого) and the line sum recomputed while typing, before saving, after changing quantity, price, VAT and discount each? (P:44-51, P:71-73, P:101) → s1-6 (qty, price, VAT, discount), s2-3, s2-4, s2-5
- Q18. BUG: discount rounded down to the tiyin where the exact value has a fraction .5 or more: draft 2, 10% of 87,49 = 8,749 → «−8,74 сум» in the editor, not «−8,75 сум»? Page rounds to nearest, server down. (P:28 against C:10) → s2-1
- Q19. BUG: what is seen before saving is what is saved: Скидка and Итого before «Сохранить», right after it, after a reload and in the list are equal? In draft 2 today the page shows total 84,74 and the server 84,75. (P:28, C:10, S:21) → s2-1, s2-2
- Q20. BUG: VAT is charged on the sum after the discount: 1 × 1000,00 at 12% with 10% discount → НДС 108,00, Итого 1 008,00 (code: 120,00 and 1 020,00)? (P:26, P:29, C:7, C:11) → s2-3
- Q21. The same VAT bug from the server: GET `/api/invoices/<id>` of a saved discounted invoice has `vat` on the discounted sum, and not only the page? (C:7, S:70) → same formula, server side shown in the list only for saved invoices; calc.js:7 named in the report with s2-3
- Q22. BUG: mixed VAT and discount, draft 2: НДС is taken only from the 12% line after its share of the discount: 5,40 (code 6,00), Итого 84,15 (code: page 84,74, server 84,75)? (P:26-30, C:4-13; seed.js:13-14) → missing, now s2-4
- Q23. Does VAT with a fraction and no discount round as the code does: 1 × 10,05 at 12% = 1,206 → 1,21, Итого 11,26? The intent names no rounding for VAT. (P:26, C:7) → s2-5 (5.9988 up), s2-4
- Q24. VAT 0% alone gives НДС 0,00 сум, and switching 12% → 0% → 12% changes НДС and Итого at once? (P:73) → s1-6 (0%), s2-3 (to 12%)
- Q25. Discount 0 shows «—», a nonzero one shows a minus and the amount; does Итого go back when the discount returns to 0? (P:48) → s2-5
- Q26. Are two or more lines summed, and does deleting a line lower the totals immediately? (P:27, P:75) → s2-4, s2-5
- Q27. Are large sums formatted with separators and two decimals (999 × 1000,00 = 999 000,00 сум)? (S:6, P:8) → s1-6 (10 489,50)
- Q28. An invalid price while typing (`49,999`): are totals counted as if the price were 0, without `NaN`? (P:21, P:26) → no step; code reading P:26
## Field rules, both sides
- Q29. Empty client, and client of spaces only: «Укажите клиента», nothing saved? (P:106, C:18) → s1-4, c18
- Q30. Due date today is saved; yesterday gives «Срок оплаты не раньше сегодняшнего дня»; an empty date gives the same error? (P:107) → s1-4 yesterday, s1-7 today saved; empty: same condition P:107
- Q31. BUG: does PUT with yesterday's due date (and with no due) get refused and leave the record unchanged? The server never checks `due`. (S:81-84, C:16-29) → missing, now s4-1
- Q32. A draft whose stored due date has already passed: BUG if issuing succeeds without a date refusal; does the server check it? The intent sets the rule on the due date, not explicitly on issuing. (S:93) → s4-1, wording of the intent noted in the report
- Q33. "Today" is UTC on page and server: in Tashkent (UTC+5) from 00:00 to 05:00 yesterday is accepted and is the default; is it in the report? (P:9, S:29) → report
- Q34. Quantity 1 and 999 saved; 0 and 1000 give «Количество от 1 до 999»? (P:111, C:24) → s1-4 (0), s1-5 (1000), s1-7 (999 saved), s2-2 (1 saved)
- Q35. Fractional quantity 1,5 and an empty quantity: the same error, nothing saved? (P:71, P:111) → c28; empty equals 0, s1-4
- Q36. Discount 0 and 50 saved; 51 and −1 give «Скидка от 0 до 50%»; is a fractional 10,5 refused? (P:108, C:19) → s1-4 (51), c20, c21, s1-7 (50 saved), s3-2 (0 saved)
- Q37. Price with a comma and with a dot (`49,99`, `49.99`) is accepted as the same value? (P:21-22) → comma s1-6; dot was missing, now s2-4
- Q38. Price with two decimals (`49,99`) saved, three (`49,999`) refused with «Цена больше нуля, не больше двух знаков после запятой»? (P:21, P:112) → s1-5, s2-2
- Q39. Price 0 and an empty price refused, 0,01 saved? (P:112, C:25) → s1-4 (empty), c29 (0); 0,01 was missing, now s4-3
- Q40. A negative price, letters and `1 000` with a space refused with the same text? (P:21) → same regular expression as s1-5; no separate step
- Q41. Empty description: «Опишите позицию» at that very line (not another one)? (P:110, P:41) → s1-4, c25
- Q42. Several errors at once: is each shown at its own field, and do they disappear after correction and a successful save? (P:40-42, P:119-121) → s1-4, s1-5, s1-7
- Q43. After a refusal on the page: values typed stay, «Сохранить» stays active, nothing is changed on the server after a reload? (P:121) → s1-5 (values stay, saving again possible)
- Q44. Client limited to 120 characters and description to 200 in the field; the API has no such limit (report)? (S:47, P:58) → report
## Lines
- Q45. «Добавить строку» adds a line with quantity 1, empty price, 12%, keeps typed values of the others, and makes the draft changed? (P:102) → s2-4, s4-2
- Q46. At 19 lines the button is active; at 20 it is inactive with «Не больше 20 строк»; are 20 lines saved and still there after a reload? (P:77-78, P:95, C:21) → s4-2, s4-3, c24
- Q47. After deleting one of the 20 lines, is the button active again and the hint gone? (P:75, P:77-78) → s4-4
- Q48. With one line «Удалить» is inactive; with two it is active, and it deletes the clicked line and not its neighbour? (P:74-75) → s1-2, s2-5
- Q49. Typing an invalid price and then adding or deleting another line: the redraw clears the invalid price text (code: empties it) and the shown errors; is that known in the report? (P:53-68) → report
## Saving
- Q50. «Сохранить» is inactive on opening, active after a change to each kind of field (client, date, description, quantity, price, VAT, discount, line added, line deleted)? (P:35, P:70-75, P:99-102) → s1-2, s1-6, s3-5 (client only); each other listener is used, not tried alone
- Q51. Typing a value and putting the old one back leaves «Сохранить» active (the code compares nothing); is that settled as fine or reported against "only when changed"? (P:33-38) → was missing, now in the report
- Q52. After saving: «Черновик сохранён», «Сохранить» inactive, «Выставить» active, the hint gone? (P:128-130) → s1-7
- Q53. After a reload: client, date, discount and every line (description, quantity, price, VAT) keep the saved values? (S:84, P:145) → was missing for client, date and discount, now s3-2; s4-3
- Q54. Is the client saved with outer spaces trimmed? (S:81) → report: not covered
- Q55. Leaving or reloading with unsaved changes: the browser warns; after saving it does not? (P:143) → s3-1; no warning after saving: s2-2
- Q56. While a save request runs, is «Сохранить» inactive, so a double click saves once? (P:122) → s1-7
- Q57. No network or a 500 while saving: no `catch`, no message, «Сохранить» stays inactive; is it reported as not handled? (P:122-124) → report
- Q58. No network while issuing or opening: no message; is it reported? (P:135, P:145) → report
## Issuing
- Q59. With unsaved changes «Выставить» is inactive with «Сначала сохраните»; after saving it is active? (P:36-37) → s1-6, s1-7
- Q60. Dialog «Выставить счёт? После этого его нельзя изменить.»: cancelling leaves a draft without a number, also after a reload? (P:134) → s3-2
- Q61. Confirming gives `INV-2026-0008` (last is 7), title «Счёт INV-2026-0008», status «Выставлен»? (S:95-98, P:84-85) → s3-3
- Q62. Does the next issued invoice get `INV-2026-0009`, with no gap after a refused or cancelled issue? (S:95) → 0008 after 7 and a refused issue: s3-3; 0009: report
- Q63. Issued invoice for the accountant: every field inactive, «Удалить», «Добавить строку», «Сохранить», «Выставить» and «Сначала сохраните» absent, «Только просмотр» not shown; the same after a reload? (P:90-96) → s3-3, s3-5 (loaded again)
- Q64. Issued invoice in the list: its number instead of «Без номера», «Выставлен», the same total as before issuing? (S:21) → s5-2
- Q65. PUT on an issued invoice: 409 `issued`, record read back unchanged? (S:80) → c10, c12
- Q66. Issuing an issued invoice again through the API: 409 `issued`, the number stays and the counter does not move? (S:92) → c11, c12
- Q67. Two tabs, issued in one, edited and saved in the other: «Счёт уже выставлен, изменения не сохранены», then the issued invoice is shown locked with old values? (P:125) → s3-5
- Q68. Two tabs, issued in one, «Выставить» in the other: «Счёт уже выставлен»? The second tab keeps showing a draft (no reload) — in the report? (P:138) → s3-4; stale tab in the report
- Q69. API issue of an incomplete draft: 422 `invalid`, status and number unchanged? (S:93) → s1-3
## Viewer
- Q70. Viewer opening a draft: «Только просмотр», values and totals visible, all fields inactive, no «Удалить», «Добавить строку», «Сохранить», «Выставить»? (P:90-95) → s5-3
- Q71. Viewer opening an issued invoice: «Счёт INV-2026-0007», values visible, locked, without «Только просмотр»? (P:91) → report
- Q72. Viewer's PUT: 403 `forbidden`, record unchanged? (S:75) → c8, c9, s5-1
- Q73. BUG: is the viewer's POST `/api/invoices/<id>/issue` refused, with the draft still a draft without a number? The route has no `canEdit`; use a separate valid draft, because today the call issues it. (S:88-102) → s5-4
- Q74. An accountant's open page whose role or session became the viewer's, then saving: «Нет прав на изменение», nothing saved, button stays inactive? (P:126) → s5-1; not saved: s5-2 shows 190,01, not 190,00
- Q75. An expired session while saving (401): no message at all, only `showErrors({})`; is it reported? (P:127) → report
## API validation (the page cannot reach it)
- Q76. PUT with broken JSON: 400 `bad_json`; the record unchanged? (S:77, L:50) → c17, c32
- Q77. PUT with an empty body `{}`: 422 with `Укажите клиента`, `Скидка от 0 до 50%`, `Добавьте хотя бы одну позицию`? (S:83, C:18-20) → c18, c22, c23
- Q78. PUT with 0 lines: 422 `Добавьте хотя бы одну позицию`; with 21 lines: 422 `Не больше 20 позиций`; with 20: 200? (C:20-21) → c23, c24, s4-3
- Q79. PUT with VAT 5: 422 `НДС 0% или 12%`? (C:26) → c31 (20 instead of 5, same line)
- Q80. PUT with quantity 0, 1000 and 1.5, price 0 and 10.5 tiyin, empty description, discount −1, 51 and 10.5: 422 with the text of that field? (C:19, C:23-25) → c19-c21, c25-c30
- Q81. PUT with sent `total`, `status` or `number`: ignored, the server's own values stay? (S:81) → report: not covered
- Q82. PUT with a `null` line: 500 in the code, not 422; is it in the report? (C:22-23, L:115-117) → report
## Always
- Q83. Double click on «Выставить»: one number used? The button is not blocked during the request; the second request gets 409. (P:133-138, S:92) → no step: confirm is modal; second request 409 c11
- Q84. Client or description with `<b>` or quotes is shown as text in the list and in the editor? (S:21, P:66, P:86) → s1-1
- Q85. A very long client without spaces in the list, and the editor at 360 px: no wrapping or scrolling in the CSS; reported as not handled? (static/style.css:4-9) → report (narrow screen)
- Q86. An empty list shows only headers, without a hint; reported as not handled? (S:20-23) → was missing, now in the report
- Q87. Is the console free of red errors through create, save, issue? (P) → no step: the code settles no console output
- Q88. Back from a new draft does not create a second one; does an unwanted draft stay for good, as there is no deletion? (S:26-37) → report (no deletion)
- Q89. Do toasts disappear after 3 seconds? (P:16) → s1-3, s3-4, s5-1
- Q90. Is the README note about two copies of the formulas true, that is, do the page and `calc.js` give the same numbers on the same input? (README.md, P:25-31, C:4-13) → s2-1, s2-2
## Numbers recomputed (node, functions taken from calc.js and static/invoice.js; tiyin: subtotal, discount, VAT, total)
- invoice 1: 300000, 0, 36000, 336000 on page and server; intent the same.
- draft 2: server 8749, 874, 600, 8475; page 8749, 875, 600, 8474; intent 8749, 874, 540 (539.892), 8415.
- 1 × 1000,00, 12%, discount 10%: code 100000, 10000, 12000, 102000; intent 100000, 10000, 10800, 100800.
- 1 × 1000,00, 12%, discount 50%: code 100000, 50000, 12000, 62000; intent 100000, 50000, 6000, 56000.
- 1 × 49,99, 0%, discount 10% (floor bug without the VAT bug): server 4999, 499, 0, 4500; page 4999, 500, 0, 4499; intent as the server.
- 1 × 10,05, 12%, no discount: 1005, 0, 121 (120.6), 1126 everywhere.

Reading of facts.md: its lines are reached through the questions above by the same file:line; lines with no user effect (S:58, P:13, P:14, P:55) are in the inventory under "Not user-visible".

## Claims: code line and number of things to look at
- s1-1 S:21-23, seed.js, data.json: 3 (heading, columns, rows)
- s1-2 S:33, P:35, P:74, P:84-88: 3
- s1-3 P:134, P:137, S:93: 3
- s1-4 P:106-112: 1 list; s1-5 P:111-112: 1 list
- s1-6 P:36-37, P:44-51: 3; s1-7 P:122, P:130, P:35-36: 3
- s2-1 intent, P:28 differs: 1 list; s2-2 S:21, C:10: 1
- s2-3 intent, P:26 and C:7 differ: 1 list; s2-4 same: 2; s2-5 P:75, P:48: 2
- s3-1 P:143: 3; s3-2 P:134, S:84, P:66-69, P:86-88: 2
- s3-3 S:97-98, P:84-85, P:92-94: 3; s3-4 P:138: 1; s3-5 P:125, P:145: 3
- s4-1 intent, S:81-84 and S:93 differ: 1 list; s4-2 P:77-78: 3; s4-3 P:68, P:95: 3; s4-4 P:75-78: 3
- s5-1 P:126, S:75: 1; s5-2 S:21-23: 3; s5-3 P:91-94: 3; s5-4 intent, S:88 has no canEdit: 2

## Recount (node, functions from calc.js and static/invoice.js; tiyin: subtotal, discount, VAT, total)
- s1-6 | intent 1048950 524475 0 524475 | page 1048950 524475 0 524475 | server 1048950 524475 0 524475
- s2-1 | intent 4999 499 0 4500 | page 4999 500 0 4499 | server 4999 499 0 4500
- s2-3 | intent 100000 10000 10800 100800 | page 100000 10000 12000 102000 | server 100000 10000 12000 102000
- s2-4 | intent 9752 975 648 9425 | page 9752 975 720 9497 | server 9752 975 720 9497
- s2-5 | intent 8749 0 600 9349 | page 8749 0 600 9349 | server 8749 0 600 9349
- s4-4 | intent 19000 0 0 19000 | page 19000 0 0 19000 | server 19000 0 0 19000
- s4-3 | intent 19001 0 0 19001 | page 19001 0 0 19001 | server 19001 0 0 19001
- s1-1 inv1 | intent 300000 0 36000 336000 | page 300000 0 36000 336000 | server 300000 0 36000 336000

## Mutants
- discount floor/round: s2-1. VAT base before/after discount: s2-3. VAT discount applied to all lines, or 0% line taxed: s2-4. VAT floor instead of round: s2-5 (5,99), s2-4. VAT ceil: s2-4 (6,49).
- qty < 1, > 999: s1-4/s2-2, s1-5/s1-7. discount > 50, < 0: s1-4/s1-7, c20/s3-2. price <= 0: c29/s4-3. two decimals: s1-5. lines 20: s4-2, s4-3, c24.
- date < to <=: s1-7 saves today. Date not stored: s3-2. Cancel ignored: s3-2. canEdit removed on PUT: c8, s5-1. issued check removed: c10, c11, s3-4, s3-5.
- survives: trimming of the client; number and status taken from the body (both in the report).

## Critics
- Tester: missing were mixed VAT with a discount, PUT with a past date, values after a reload, price 0,01, price with a dot, columns for the viewer, read-back after c7.
- Person: s5-1 spoke of "the second tab", closed in s4-1; now "a new tab". Old s4-1 and the new PUT check are one step to stay at 25.
- Auditor: 403 in s5-4 was a guess about fixed code; the intent settles only the refusal.

## Changes against steps.before-review.json
- s1-2: added total 0,00 (Q11).
- s2-4: discount 0 → stays 10, price 10,03 → 10.03; totals 97,52 / — / 7,20 / 104,72 → 97,52 / −9,75 / 6,48 / 94,25 (Q22, Q37; P:26, C:7).
- s2-5: also sets discount 0; same totals (Q25).
- s3-2: sets the date to tomorrow, reloads, lists the saved values (Q53; S:84).
- s4-1: also sends a past date to the API and expects the stored date to stay (Q31; S:81-84).
- s4-3: price 10 → 0,01, total 200,00 → 190,01 (Q39; C:25).
- s5-1, s5-2: "second tab" → "new tab"; s5-2 names the columns (Q6), total 200,00 → 190,01.
- s5-4: expected 403 → "not 200" (S:88-93).
- checks.json: c33 added (Q14).

## Warnings of --check
- s1-1 and s5-2 "6 things": the four column names are values of one kind (S:23, one table header) and count as one; with the heading or the missing button and the list of rows it is 3.
- s2-4, if named: the line sums and the totals are one list of money values (P:46-50).
