# Review questions (written before reading steps)

## Intent
Q1 manager: menu shows «Отчёт по заказам» (server.js:5, lib/app.js:23) -> s1-1
Q2 viewer: menu has no «Отчёт по заказам», only «Главная» -> s2-1
Q3 viewer opens /reports by URL: h1 «Нет доступа», «Отчёт доступен менеджерам.» (server.js:16) -> s2-2
Q4 viewer API /api/reports/orders -> 403 {"error":"forbidden"} (server.js:33) -> s2-4 (added)
Q5 viewer CSV /api/reports/orders.csv -> 403 forbidden (server.js:33) -> s2-3 (now request, shows 403)
Q6 not signed in: /reports -> /login (server.js:15); API -> 401 {"error":"unauthorized"} (server.js:32) -> s3-1, s3-2, s3-3 (added)
Q7 admin role also allowed by canReport (server.js:4), intent says only managers -> report (no admin user in data) -> report (Likely bug, no admin user, data not changed)
Q8 main path: table columns Дата/Номер/Клиент/Сумма, rows with values, money format `toLocaleString ru-RU + сум` (static/report.js:5,22-26) -> s1-4
Q9 «Итого: N заказов на X сум» (static/report.js:28) -> s1-5
Q10 end date inclusive: code uses `o.date < to` (report.js:12) -> likely bug; step with an order on the «По» date -> s1-4, s1-5, s1-7 (expect 1007, bug in report)
Q11 single-day period (from == to) -> always empty by bug -> s1-9
Q12 start date inclusive (o.date >= from) -> s1-4 (1001/1002 on 01.12), s1-15
Q13 31 days allowed (exactly at limit) -> s1-11 (06.11-06.12 = 31)
Q14 32 days refused `Период не больше 31 дня` (report.js:10) -> s1-14 (05.11-06.12 = 32)
Q15 from > to `Дата «С» позже даты «По»` (report.js:8) -> s1-12
Q16 dates_required `Укажите обе даты`: browser blocks (button disabled until both set, static/report.js:8); API without dates -> 422 -> s1-2, s1-3, s1-16
Q17 bad_date `Неверная дата` only via API (regex) -> s1-17
Q18 empty period `Заказов за период нет`, no table, no total, no CSV link (static/report.js:20) -> s1-10 (rewritten as list: 4 things -> 2)
Q19 after error: old table removed (out cleared) (static/report.js:17) -> s1-12, s1-14
Q20 CSV: file name orders_<from>_<to>.csv (server.js:50) -> s1-5
Q21 CSV: header Дата;Номер;Клиент;Сумма, `;` separator, dd.mm.yyyy dates, raw sums (report.js:19-20) -> s1-6, s1-7
Q22 CSV: BOM so Excel shows Cyrillic (report.js:21) -> s1-6
Q23 CSV: client with quotes and `;` quoted (`"ООО ""Ромашка""; филиал"`) (report.js:16) -> s1-6
Q24 CSV: same rows as table (end date also excluded) -> s1-7
Q25 CSV for refused range via API -> 422 JSON -> s1-17
Q26 client with HTML (`<img ...>`) shown as text (textContent) -> s1-15
Q27 sort by date then number -> missing: data pre-sorted, mutation not caught -> report
Q28 button «Показать» disabled until both dates filled -> s1-3
## Not in code
Q29 no catch on fetch / non-JSON -> report -> report
Q30 button not disabled during request -> report -> report, s1-13
Q31 «Итого: 1 заказов» no plural forms -> report (Not settled) -> report, s1-11/s1-15 state code text
Q32 CSV link keeps old period if dates changed after «Показать» -> report (Not settled) -> s1-8 (code: link keeps shown period; matches "те же заказы")

## Claims checked against code
- money: (1000).toLocaleString('ru-RU') = `1 000`, 150000 -> `150 000` (static/report.js:5)
- s1-5 sum 7 orders = 2 982 500 (intent); code gives 6 / 2 906 500 (report.js:12)
- s1-11 1001-1004 = 2 594 500; s1-9 1005+1006 = 312 000
- Date.parse('2026-11-00') = NaN -> days NaN, limit skipped; API returns all 9 orders (curl, 200)
- CSV bytes: BOM EF BB BF, `;`, CRLF, `"ООО ""Ромашка""; филиал"`, 1007 missing (curl)
- s1-8: second download of same name -> browser adds (1): expect rewritten
## Fixes
- s1-8 filename, s1-9 exact Итого text, s1-10 split into list, s1-16/17 request with 422, s1-18 intent-only refusal, s2-3/s3-2 request with status, s2-4/s3-3 added
