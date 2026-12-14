# Review — questions written before reading steps.json

Q1 Manager sees menu item `Отчёт по заказам` (server.js:5) —
Q2 Viewer: no menu item; direct /reports → 403 `Нет доступа` + `Отчёт доступен менеджерам.` (server.js:16) —
Q3 Not signed in /reports → redirect to /login (server.js:15) —
Q4 API without sign-in → 401 `{"error":"unauthorized"}` (server.js:33) —
Q5 API as viewer → 403 `{"error":"forbidden"}` (server.js:34); CSV as viewer the same (server.js:46) —
Q6 Defaults: both dates empty, `Показать` disabled; one date → still disabled; both → enabled (server.js:18, static/report.js:8) —
Q7 Main path 01.12–08.12: columns Дата/Номер/Клиент/Сумма, rows with values, sorted date+no (report.js:11, static:21-25) —
Q8 End date inclusive (intent): order 1007 of 08.12 must be in the table — code `o.date < to` excludes it (report.js:11) → likely bug —
Q9 Итого `Итого: N заказов на X сум`, money ru-RU grouping (static:5,27) —
Q10 31 days allowed exactly (11.11? → 08.11–08.12) and 32 refused `Период не больше 31 дня` (report.js:9-10) —
Q11 from > to → `Дата «С» позже даты «По»` (report.js:8) —
Q12 from == to (one day, inclusive) → orders of that day (intent); code shows none —
Q13 Empty period → `Заказов за период нет`, no total, no CSV link (static:19) —
Q14 API without from → 422 `Укажите обе даты` (report.js:6) —
Q15 API bad format → 422 `Неверная дата` (report.js:7) —
Q16 CSV: BOM, `;`, header row, quoted client `"ООО ""Ромашка""; филиал"`, dd.mm.yyyy, Cyrillic in Excel, filename orders_<from>_<to>.csv (report.js:15-20, server.js:51) —
Q17 CSV holds the same orders as table incl. end date (intent) —
Q18 CSV with bad period → 422 JSON (server.js:50) —
Q19 Error then success: error text cleared (static:18); success then error: table cleared (static:16) —
Q20 Fallback `Ошибка` unreachable (MESSAGES covers all errors) → Not user-visible —
Q21 Admin allowed by canReport (server.js:4), intent says managers only; no admin in seed → report —
Q22 Plural `заказов` for 1..4 → Not settled —
Q23 Same value again (press Показать twice) → same table, not doubled (static:16 out cleared) —

## Recompute (node -e with report.js select on data.json)
01.12–08.12 → 1001..1006, sum 2 906 500 (code); inclusive would be 7 orders, 2 982 500
08.11–08.12 (31 days) → 6 rows (code); 07.11–08.12 (32) → range_too_long
07.12–07.12 → [] (code); inclusive: 1005, 1006

## Answers (after reading steps.json)
Q1 s3-1 · Q2 s2-1, s2-2 · Q3 s1-1 · Q4 s1-2 (CSV), s3-14 (JSON 401 → `Ошибка`) · Q5 s2-3 · Q6 s3-1, s3-2, s3-13
Q7 s3-3 · Q8 s3-3, s3-4, s3-6 + Likely bug report.js:11 · Q9 s3-4 · Q10 s3-9 (31) / s3-10 (32) · Q11 s3-11, s3-17
Q12 s3-7 (intent, bug) · Q13 s3-8 · Q14 s3-16 · Q15 s3-15 · Q16 s3-5, s3-6 · Q17 s3-6 · Q18 s3-17
Q19 s3-10 (table cleared), s3-12 (error cleared) · Q20 actually reachable via 401 → s3-14 · Q21 report · Q22 report · Q23 missing → added s3-18

## Mutants
`from > to`→`>=`: s3-7/s3-8 fail · `days > 31`→`>=`: s3-9 fails · days without +1: s3-10 fails · `!from||!to`→`&&`: s3-16 fails (bad_date) · regex removed: s3-15 fails · `o.date >= from`→`>`: s3-3 fails (1001/1002) · `!data.count` removed: s3-8 fails · cell quoting removed: s3-6 fails · out not cleared: s3-10, s3-18 fail · err not cleared: s3-12 fails

## Claim checks
- s3-12 WRONG: after s3-11 (С 08.12, По 01.12) changing only «С» to 01.12 gives 01.12–01.12 (one day), not the 7-row period it claims. Fixed: both dates set to 01.12–08.12.
- s3-5: «четыре отдельные колонки» depends on Excel locale (no `sep=;`, report.js:20) — qualified with Russian regional settings, Not settled line added.
- Numbers recomputed: node -e select(): 01.12–08.12 code 6 rows/2 906 500, intent 7 rows/2 982 500; 08.11–08.12 = 31 days OK, 07.11–08.12 range_too_long; 07.12 intent 1005+1006 = 312 000; 09.12 → [] .
- `(2982500).toLocaleString('ru-RU')` → "2 982 500" (nbsp).
- --check warning s3-3 "5 things": false — columns + one `- ` list of rows = 2 things.

## Changes vs steps.before-review.json
- s3-12: do «Поменяйте «С» на 01.12.2026, нажмите «Показать»» → «Поменяйте «С» на 01.12.2026 и «По» на 08.12.2026, нажмите «Показать»» (state after s3-11 had По=01.12; expect of 7 rows was unreachable even per intent).
- s3-5: do now says Excel with Russian regional settings (column split is locale-dependent, report.js:20).
- s3-18 added after s3-12: same dates, «Показать» again → one table of 7 rows and one `Итого` (Q23, static/report.js:16).
