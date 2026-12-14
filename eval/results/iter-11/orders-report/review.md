# Review of steps.json (eval-11, orders report)

## Questions (written before reading steps.json)

Intent
Q1. Manager logs in, menu shows «Отчёт по заказам» link; page /reports opens with «С», «По», «Показать». (server.js:5, :18)
Q2. Viewer: no menu item; direct /reports shows «Нет доступа» + «Отчёт доступен менеджерам.» with 403. (server.js:5, :16)
Q3. Signed out: /reports redirects to /login (302). (server.js:15)
Q4. API refusals: /api/reports/orders and .csv as viewer -> 403 {"error":"forbidden"}; signed out -> 401 {"error":"unauthorized"}. (server.js:33-34)
Q5. «Показать» disabled until both dates filled; enabled after both. (static/report.js:8, server.js:18)
Q6. Main path: 01.12.2026–08.12.2026 table columns Дата/Номер/Клиент/Сумма with every row (date dd.mm.yyyy, no, client, sum with "сум" and ru-RU separators). Inclusive end: 1007 of 08.12 must be in. (report.js:11 -> bug: `o.date < to`)
Q7. «Итого: N заказов на X сум» with correct count/sum (intent: 7 orders, 2 982 500 сум). (static/report.js:27)
Q8. Single-day period (С = По) includes that day (inclusive both ends). Code returns none -> bug. (report.js:11)
Q9. Empty period -> «Заказов за период нет», no table/total/link. (static/report.js:19)
Q10. 31-day limit: 31 days allowed (e.g. 08.11–08.12), 32 days refused with «Период не больше 31 дня». (report.js:10)
Q11. С > По -> «Дата «С» позже даты «По»», old table removed. (report.js:8, static/report.js:16-17)
Q12. Error then success: error text cleared (static/report.js:18).
Q13. dates_required/bad_date: unreachable from page (button disabled, type=date); via API 422 with message. (report.js:6-7, server.js:41)
Q14. CSV: link «Скачать CSV» after table; filename orders_<from>_<to>.csv; separator ;, BOM -> Excel Cyrillic ok; header Дата;Номер;Клиент;Сумма; rows same as table (incl. 1007 per intent). (report.js:19-22, server.js:51)
Q15. CSV quoting: client `ООО "Ромашка"; филиал` stays one cell, read back exactly. (report.js:16)
Q16. CSV refusals: viewer 403, 422 for bad range (server.js:47-50).
Q17. Plural «1 заказов» — code has no plural forms (static/report.js:27) -> report.
Q18. No catch on fetch (static/report.js:14) -> Not handled.
Q19. canReport also lets role admin in, intent says managers only (server.js:4) -> Not settled / report.
Q20. Sorting by date+no (report.js:11) -> rows order visible.
Q21. Invalid calendar date 2026-02-30 passes regex, returns rows (report.js:7) -> Not handled.
Q22. Reload: page form is empty after reload (no state kept) — nothing promised; not needed.

## Answers (after reading steps.json)
Q1 s1-1, s1-2 (server.js:5, :19, :18). Q2 s5-1, s5-2 (server.js:16, lib/app.js:23 filter m.show). Q3 s6-1 (server.js:15). Q4 csv: s5-3 403, s6-2 401; JSON route 401 via page: s4-1 (`Ошибка`, static/report.js:17). JSON route 403 not stepped: same guard() (server.js:31-36) as s5-3.
Q5 s1-2, s1-3, s1-4, s1-10 (static/report.js:8). Q6 s1-5 (intent: 7 rows incl. 1007 -> code bug report.js:11). Q7 s1-6. Q8 s2-1. Q9 s2-6. Q10 s2-4 (31 d), s2-5 (32 d). Q11 s2-2. Q12 s2-3. Q13 s3-2, s3-3. Q14 s1-7, s1-8, s1-9. Q15 s1-8, s1-9. Q16 s3-1, s5-3. Q17 report. Q18 report. Q19 report. Q20 s1-5 but survives (data already sorted) -> report. Q21 report (claim corrected). Q22 n/a.

## Recompute (node -e with select() from report.js, data.json)
- 01.12–08.12 code: 1001..1006, 2 906 500; intent (<= to): 7, 2 982 500 -> s1-5/s1-6 expect intent (bug).
- 01.12–01.12 code: 0; intent 2, 2 450 000 -> s2-1. 01.12–02.12: 2, 2 450 000 both -> s2-3.
- 05.11–05.12 days=31 allowed; code 4 / 2 500 500; intent 5 / 2 599 500 -> s2-4. 05.11–06.12 -> range_too_long -> s2-5.
- 10.12–14.12 -> 0 rows -> s2-6. csv() 1002 line `01.12.2026;1002;"ООО ""Ромашка""; филиал";2300000` -> s1-9 ok.
- Date.parse('2026-02-30') = 1772409600000 (not NaN); Date.parse('2026-13-01') = NaN -> 01.01–13-01 returns 8 rows (limit bypass).

## Mutants
- `days > MAX_DAYS` -> `>=`: s2-4 fails. MAX_DAYS 30: s2-4; 32: s2-5. `from > to` -> `>=`: s2-1. `o.date >= from` -> `>`: s2-4 (0990 missing). Quote doubling removed: s1-9. BOM removed: s1-8. sync only enabling: s1-10. err not cleared: s2-3. count==0 branch removed: s2-6. Sort removed: survives (data in order) -> report.

## Counts
- s2-4 before: no error + first row + last row + total = 4 -> now: no error, rows list (one table), total = 3.
- others ≤ 3 (s1-8: headers, cell 1002, row count = 3; s1-9: 3 lines of one file = 1; s2-6: 3).

## Critics
- Tester: sort survives (report); API-only limit bypass via NaN date (report, no step: not a crash, intent refusal text unknown).
- Runner: s1-10 said «Вернитесь на страницу отчёта» though the page never left; s3-1 left the report tab and s4-1 sent the person back -> s3 now in a new tab, s4-1 returns to the kept tab. s1-8 column split depends on Excel locale.
- Auditor: report.txt said `report.js:12` (filter is report.js:11) and that 2026-02-30 gives NaN (it does not; 2026-13-01 does). Inventory line refs server.js:20/21/49 -> 19/18/51/50.

## Changes vs steps.before-review.json
- s2-4 expect: 4 things -> 3 (no error; first/last row as one list; Итого line). Same values.
- s1-8 do: + «с русскими региональными настройками (разделитель списка `;`)» — split by `;` depends on locale, code has no `sep=`.
- s1-10 do: «Вернитесь на страницу отчёта и очистите» -> «На той же странице отчёта очистите» (download does not leave the page, server.js:51 attachment).
- s3-1 do: open in a new tab, keep the report tab; s4-1 do: return to the kept report tab, sign out from the export tab (no back-and-forth).
- report.txt: bug line report.js:12 -> :11; Not handled date line corrected (NaN for 2026-13-01, limit bypass, 8 rows); Not settled + sort untestable, + Excel locale.
