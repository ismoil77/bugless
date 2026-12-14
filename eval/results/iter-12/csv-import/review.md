# Review: CSV import

## Questions (written before reading steps)
Q1 Intent: page /contacts/import, menu item `Импорт`, title/h1 `Импорт контактов из CSV`, hint text (server.js:4,19-21)
Q2 Default state: `Загрузить` disabled before a file is chosen; enabled after choosing (static/import.js:5, server.js:23)
Q3 Main path: good file -> `Импортировано: N, пропущено: 0`, link `К списку контактов` (static/import.js:16,22)
Q4 Imported content read back on /contacts: Cyrillic names, emails lowercased+trimmed, phone or `—` (import.js:22-24, server.js:12)
Q5 Phone optional: file without phone column -> phone empty -> `—` (import.js:23 iPhone>=0 false)
Q6 Skipped rows: each reason `Строка N: нет имени` / `неверный email` / `такой email уже есть` with line numbers (n=i+2, empty lines filtered -> numbering shifts) (import.js:19-26)
Q7 Dedup vs existing contacts, case-insensitive (PETR@ vs petr@) and duplicate inside the file (import.js:16,26)
Q8 Same file again exactly -> all rows `такой email уже есть`, imported 0, no link (static/import.js:22 false branch)
Q9 Fatal: empty file `Файл пустой` (import.js:8)
Q10 Fatal: header without name/email (no-header, semicolon) `В первой строке нужны колонки name и email` (import.js:13), each its own input
Q11 Row limit: intent 1000; code MAX_ROWS=500 (import.js:3) -> 1000 rows must import (likely bug), 1001 refused
Q12 Size limit: exactly 1 MB accepted, 1 MB+1 -> `Файл больше 1 МБ` (server.js:33 `>`)
Q13 Non-.csv filename -> `Нужен файл .csv` (server.js:32); browser accept=.csv filter; case-insensitive .CSV accepted
Q14 BOM + column order + CRLF (BOM-EXCEL.CSV) (import.js:6,7,10)
Q15 Without sign-in: GET page -> /login (server.js:18); POST API -> 401 `unauthorized` (server.js:30)
Q16 Busy state `Загружаем…`, button disabled during request, enabled after success and error (static/import.js:10-11,26)
Q17 Network failure -> `Не удалось загрузить файл, попробуйте ещё раз`, button active again (static/import.js:24)
Q18 Choosing a new file clears result (static/import.js:5 result.textContent='')
Q19 Reload after import: contacts persisted (db.save) - read back on /contacts after reload
Q20 XSS name shown as text in skipped/contacts list (esc / textContent)
Q21 Quoted field with comma not supported -> row skipped `неверный email` (import.js:20 split(','))

## Answers (step ids)
Q1 s1-1 (tab title `Импорт контактов` only in <title>, no step; s1-1 already has 3 things) | Q2 s1-1, s1-4 | Q3 s1-2 | Q4 s5-1 | Q5 s2-2, s5-1 (Тимур `—`) | Q6 s2-1, s2-2 | Q7 s2-1 (rows 6, 7) | Q8 s1-3 | Q9 s3-2 | Q10 s3-3, s3-4, s3-10 (new) | Q11 s3-8, s3-9 | Q12 s3-6, s3-7 | Q13 s3-1, s1-5 (.CSV) | Q14 s1-5 | Q15 s6-1 | Q16 s1-5 | Q17 s4-1, s4-2 | Q18 s1-4 | Q19 s5-1 (server-rendered /contacts) | Q20 s5-2 | Q21 s2-1 (Строка 8)

## Mutants
- `iName < 0 || iEmail < 0` -> `&&`: semicolon and no-header miss both columns, so it SURVIVED -> added s3-10 (no-email.csv, header name,phone).
- `> MAX_BYTES` -> `>=`: s3-7 fails. MAX_BYTES±1: s3-6/s3-7.
- MAX_ROWS (500, intent 1000): s3-8 fails today (likely bug), s3-9 for 1001.
- n = i+2 ±1: s2-1 numbers. seen.add removed: s2-1 row 7. toLowerCase removed: s2-1 row 6 (PETR@). /i removed: s1-5 (BOM-EXCEL.CSV). BOM strip removed: s1-5 (header `﻿email`). onchange clear removed: s1-4. disabled while busy removed: s1-5. catch removed: s4-1. `if (out.imported)` removed: s1-3/s3-5.
- `iPhone >= 0` -> `> 0`: survives (no file has phone as the first column); harmless, noted only.

## Recompute (node -e with parseCsv over the files in step order, from seed data)
contacts-good 3/0; again 0/3 (Строка 2,3,4 уже есть); BOM-EXCEL.CSV 1/0; bad-rows 2/6 (3 нет имени; 4,5 неверный; 6,7 уже есть; 8 неверный); gap-line 2/1 but code says `Строка 4` (step expects 5 per intent, likely bug in report); empty `Файл пустой`; semicolon/no-header/no-email fatal header; header-only 0/0; exactly-1mb 1048576 B 10/0; rows-1000 and rows-1001 fatal `Не больше 500 строк за раз` today; offline 1/0. Imported contacts match s5-1 rows (Нигора Юсупова added).

## Checker
`warning: step s5-1: expect looks like 6 things`: recounted by hand: column names + one `- ` list of rows of one table = 2 things. Kept.

## Changes against steps.before-review.json
- s3-9: was "Красным сообщение о пределе в 1000 строк (`Не больше 1000 строк за раз`), ничего не импортировано"; now the refusal in words without a quoted text: the message for the fixed code is a guess (review-guide §4), the code today says `Не больше 500 строк за раз` (import.js:3,14).
- s3-10 (new, after s3-4) + prepared `no-email.csv`: header with name but without email; the only step that catches `||`->`&&` in import.js:13.
- s5-1: added row `Нигора Юсупова` `nigora@example.com` `—` (imported in s2-2, read back like the other files).
