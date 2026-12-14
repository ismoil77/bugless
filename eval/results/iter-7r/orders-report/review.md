# Review questions (written before reading steps)

## Intent
Q1. Manager opens /reports: heading, fields «С», «По», button «Показать» disabled until both dates filled. -> s1-1, s1-2 (server.js:17 button disabled; static/report.js:9)
Q2. Main path: period → table with columns Дата, Номер, Клиент, Сумма; rows and values named. -> s1-3 (static/report.js:21-25)
Q3. «Итого» line text and numbers (count + sum, format `N сум`). -> s1-3b (static/report.js:27, money :5)
Q4. End date inclusive: order dated exactly on «По» is in the table (code excludes it: report.js:11 `o.date < to`). -> s1-3, s2-1, s2-2 — code contradicts (report.js:11 `o.date < to`), in report Likely bugs
Q5. Start date inclusive: order dated exactly on «С» is in. -> s2-6, s2-2 (report.js:11 `>= from`)
Q6. from == to (single day) shows that day's orders. -> s2-1 (bug: code gives empty)
Q7. 31 days exactly accepted (e.g. 2026-12-01..2026-12-31). -> s2-2 (report.js:9-10: 31 days)
Q8. 32 days refused with `Период не больше 31 дня`. -> s2-3 (report.js:10, server.js:28)
Q9. «С» after «По» → `Дата «С» позже даты «По»`. -> s2-4, s3-3 (report.js:8)
Q10. Empty period → `Заказов за период нет`, no table/Итого/CSV link. -> s2-5 (static/report.js:19)
Q11. Error after a shown table: table removed, message shown; success afterwards clears the message. -> s2-3 clears, s2-5 err cleared (static/report.js:16-18)
Q12. «Скачать CSV» link: file name orders_<from>_<to>.csv. -> s1-4, s1-7 (server.js:50)
Q13. CSV: separator `;`, header Дата;Номер;Клиент;Сумма, dates dd.mm.yyyy, BOM so Excel shows Cyrillic. -> s1-5, s1-6 (report.js:19-21 BOM, `;`); Excel locale → report Not settled
Q14. CSV quoting: client `ООО "Ромашка"; филиал` stays one cell. -> s1-5 (report.js:16)
Q15. CSV has same rows as table (incl. end date). -> s1-6
Q16. Menu item «Отчёт по заказам» visible to manager. -> s1-1 (server.js:5, lib/app.js layout)
Q17. Viewer: no menu item. -> s4-1
Q18. Viewer opens /reports directly: 403 page `Нет доступа` / `Отчёт доступен менеджерам.` -> s4-2 (server.js:16)
Q19. API refusals: viewer → 403 {"error":"forbidden"}; no session → 401 {"error":"unauthorized"} (orders and orders.csv). -> s4-3 403, s5-2 401 (server.js:32-33)
Q20. Unauthenticated /reports → redirect /login. -> s5-1 (server.js:15)
Q21. API 422 dates_required (unreachable from UI). -> s3-1 (report.js:6)
Q22. API 422 bad_date (regex) and invalid calendar date 2026-02-30 / 2026-13-01 (passes: Date.parse NaN → NaN>31 false). -> s3-2 regex; calendar date → report Not handled (report.js:7-9)
Q23. Role admin also allowed (server.js:4) — intent says managers only; no admin in data. -> report Not settled (server.js:4)
Q24. HTML in client name (order 1008) rendered as text (textContent). -> s2-6 (textContent, static/report.js:24)
Q25. Plural «Итого: 1 заказов» (static/report.js:27 fixed word). -> report Not settled; visible in s2-1, s2-6
Q26. Money format ru-RU thousands separator. -> s1-3 (toLocaleString ru-RU = "2 906 500")
Q27. No catch on fetch / non-JSON response (static/report.js:14-15). -> report Not handled
Q28. CSV formula injection (=,+,-,@) not escaped (report.js:16). -> report Not handled (added)

## Fixes
- s1-5: added Excel locale condition (separator `;` only splits columns with ru list separator).
- s1-7: browser may rename a repeated download (`(1)`); expect now checks the dates in the file name, not the exact name.
- report: added CSV formula injection (Not handled) and Excel separator/locale (Not settled).
