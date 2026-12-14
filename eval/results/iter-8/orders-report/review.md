# Review questions (written before reading steps)

## Intent
Q1 manager sees menu item `Отчёт по заказам` and opens /reports (title, fields С/По, button Показать) -> s1-3, s2-1
Q2 button `Показать` disabled until both dates set -> s2-1, s2-2, s2-15
Q3 table columns Дата, Номер, Клиент, Сумма for manager; row format (dd.mm.yyyy, sum `150 000 сум`) -> s2-3
Q4 both dates inclusive: order on the "По" date is in the table (code: o.date < to excludes it -> likely bug) -> s2-3, s2-9 (code report.js:11 excludes, likely bug)
Q5 order on the "С" date included; order before С (0990, 2026-11-05) not included -> s2-10
Q6 Итого line: `Итого: N заказов на S сум` with recomputed N and S -> s2-4, s2-10, s2-13
Q7 31 days exactly accepted (e.g. 2026-11-08..2026-12-08) -> s2-10
Q8 32 days refused with `Период не больше 31 дня` -> s2-11
Q9 С after По refused with `Дата «С» позже даты «По»` -> s2-12
Q10 CSV link `Скачать CSV`, file name orders_<from>_<to>.csv -> s2-6
Q11 CSV contents: header `Дата;Номер;Клиент;Сумма`, `;` separator, dd.mm.yyyy, raw sum, same rows as table -> s2-7
Q12 CSV cyrillic in Excel: UTF-8 BOM -> s2-8
Q13 CSV quoting of client `ООО "Ромашка"; филиал` -> `"ООО ""Ромашка""; филиал"` -> s2-7, s2-8
Q14 viewer: no menu item -> s3-1
Q15 viewer direct /reports -> `Нет доступа` + `Отчёт доступен менеджерам.` (403) -> s3-2
Q16 viewer API orders -> 403 {"error":"forbidden"}; csv -> 403 -> s3-3 (csv), s3-4 (json, added); status only body
Q17 no login: /reports -> /login; API -> 401 {"error":"unauthorized"} -> s1-1, s1-2

## Code
Q18 empty period -> `Заказов за период нет`, no table/Итого/CSV link -> s2-15
Q19 API dates missing -> 422 `Укажите обе даты` -> s2-17
Q20 API bad format -> 422 `Неверная дата`; invalid but well-formed date (2026-13-01) slips past the 31-day check (Date.parse NaN) -> s2-18; s2-19 added (likely bug report.js:9-10)
Q21 error after a good result clears table and shows message; good after error clears message -> s2-11, s2-13
Q22 client name with HTML (1008 `<img ...>`) shown as text, no alert -> s2-14
Q23 sort by date then number -> s2-3, s2-13
Q24 admin role also allowed (intent: managers only) -> report: Not settled
Q25 plural `заказов` for 1 -> `Итого: 1 заказов` -> s2-9, s2-13 + report
Q26 fetch without catch / button not disabled while loading -> report: Not handled
Q27 CSV link keeps old period after dates changed without pressing Показать -> report


## Claims checked (file:line)
- s2-3/s2-4/s2-7/s2-9/s2-10 include the По date: intent; code report.js:11 `o.date < to` excludes it (in report).
- money: static/report.js:5; Итого: static/report.js:26; empty: :19; errors: server.js:25-30, report.js:6-10
- CSV: report.js:16-21 (BOM, ;, CRLF, quoting); filename server.js:50
- s2-7 "Ровно 8 строк" -> trailing CRLF may show an empty 9th line: rewritten
- s2-11 had 4 things: rewritten to 2
- s2-16 merged into s2-15 (sync on input, static/report.js:9-10)
- s3-1 "только Главная": nav also has name and Выйти (lib/app.js:24): rewritten
- s1-2 now a request: 401 body server.js:33
