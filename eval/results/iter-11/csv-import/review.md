# Review of eval-11 (csv-import)

## Questions (written before reading steps.json)

Q1 Intent: page /contacts/import reachable; menu item `Импорт` (server.js:4); title/h1 `Импорт контактов из CSV`, hint text `Файл .csv до 1 МБ, разделитель — запятая. Первая строка:` ... `(phone можно не указывать).` (server.js:19-21) -> s1-3
Q2 `Загрузить` disabled initially, enabled after file chosen (server.js:23, static/import.js:5) -> s1-3 (inactive), s2-2 (active after choosing; was s2-1)
Q3 Happy path: valid file -> `Импортировано: N, пропущено: M` (static/import.js:16), link `К списку контактов` (static/import.js:22) -> s2-2, s2-3
Q4 Imported content read back on /contacts after reload: Cyrillic name exactly, email, phone (server.js:12) -> s7-2 (Cyrillic names, lowercased email, `—` phone)
Q5 Skipped rows listed with reasons: `Строка N: нет имени` (import.js:24), `Строка N: неверный email` (import.js:25), `Строка N: такой email уже есть` (import.js:26), line numbering n=i+2 counting from header and AFTER blank lines are filtered (import.js:7,19) -> s2-2 (rows 5-8), s3-5 (blank-line shift, likely bug)
Q6 Duplicate email against existing contacts (petr@example.com) skipped, case-insensitive (server.js:37, import.js:22) -> s2-2 row 7 PETR@ uppercase
Q7 Duplicate inside the same file: second occurrence skipped (import.js:27) -> s2-2 row 8
Q8 phone column optional: file without phone imports, /contacts shows `—` (import.js:23, server.js:12) -> s3-1, s7-2 (Зарина `—`)
Q9 Header missing email -> `В первой строке нужны колонки name и email` 422 (import.js:13) -> s4-3 (no email), s4-5 (no name, NEW), s4-2 (semicolon)
Q10 Empty file / header-only: `Файл пустой` (import.js:8); header-only -> imported 0 skipped 0, no link (static/import.js:22) -> s4-1, s3-3
Q11 Wrong extension -> `Нужен файл .csv` (server.js:32) (browser accept=.csv filter) -> s4-4
Q12 Size 1 MB exactly allowed, 1 MB+1 -> `Файл больше 1 МБ` 413 (server.js:33) -> s5-3/s5-4 (1048576), s6-1 (1048577)
Q13 Row limit intent 1000: 1000 rows must be accepted, 1001 refused; code MAX_ROWS=500 -> likely bug (import.js:3,14) -> s6-3 (1000), s6-2 (1001), likely bug in report
Q14 Error result shown in red (.error), button re-enabled after error and after success (static/import.js:15,26) -> s4-1, s5-1, s7-1, s2-3
Q15 Busy state `Загружаем…`, button disabled during request (static/import.js:10-11) -> s5-3
Q16 Choosing a new file clears result (static/import.js:5) -> s3-1
Q17 Network error `Не удалось загрузить файл, попробуйте ещё раз` (static/import.js:24) -> s5-1, s5-2
Q18 Not signed in: GET /contacts/import -> 302 /login (server.js:18); POST -> 401 `unauthorized` (server.js:30) -> s1-1 (302), s7-1 (401)
Q19 BOM stripped (import.js:6); blank lines ignored (import.js:7); semicolon separator -> header check fails; quoted fields not handled (import.js:20) -> s3-2, s3-5, s4-2, s3-4
Q20 Re-import same file: all rows `такой email уже есть` (persisted state) -> s2-4
Q21 Header case-insensitive / trimmed (import.js:9) -> s3-1 (`Email,Name`)
Q22 Content-Length absent (chunked) -> readBody limit throws 413 `too_large` (lib/app.js:41,116) -> Not user-visible (browser always sends Content-Length)

## Recompute (node -e, parseCsv from import.js on data.json, files in step order)
mixed 3/4 [Строка 5 нет имени, 6 неверный email, 7 и 8 такой email уже есть]; mixed again 0/7 (rows 2,3,4,7,8 dup, 5 no name, 6 bad email); no-phone 1/0; bom 1/0; header-only 0/0; quoted 0/1 `Строка 2: неверный email` (likely bug, step expects intent 1/0); blank-line 1/1 `Строка 3: неверный email` (code) vs file line 4 (step, likely bug); empty FATAL `Файл пустой`; semicolon and no-email FATAL `В первой строке нужны колонки name и email`; retry 1/0; 1mb (1048576 B) 1/0; 1001 and 1000 rows FATAL `Не больше 500 строк за раз`. Contacts after all: 10 (code), table rows in s7-2 all present.
Live API (no data change): 1mb+1 -> 413 {"error":"Файл больше 1 МБ"}; a.txt -> 422 {"error":"Нужен файл .csv"}; no cookie -> 401 {"error":"unauthorized"}.

## Mutants
- import.js:3/14 500 vs 1000, `-1` dropped: s6-3 fails. `>`->`>=` at 1000: s6-3 fails (after fix).
- server.js:33 `>`->`>=`: s5-4 fails; check removed: s6-1 shows `too_large` -> fails.
- import.js:13 `||`->`&&`: s4-3 fails; `iName<0` removed: survived before (semicolon has both missing) -> added s4-5; `iEmail<0` removed: s4-3 fails.
- import.js:6 BOM strip removed: s3-2 fails. import.js:7 filter removed: s3-5 / s5-4 fail.
- import.js:19 i+1: s2-2 fails. import.js:22 no toLowerCase: s2-2 row 7 fails. import.js:27 seen.add removed: s2-2 row 8 fails.
- static/import.js:17/22 conditions inverted: s3-1 / s2-3, s2-4 fail. finally removed: s2-3, s4-1 fail. onchange clear removed: s3-1 fails.

## Count of things
All expects at most 3 after the change (s2-2: button active, count line, list).

## Critics
- Strict tester: `iName < 0` alone had no step (fixed, s4-5). Upper-case `.CSV` extension not tested (minor, /i in server.js:32).
- Runner: s2-1 was a one-look step before s2-2 on the same file; merged.
- Code auditor: s6-2 quoted `Не больше 1000 строк за раз`, a text no file contains (code formats 500) and an invented message for fixed code; rewritten in words.

## Changes against steps.before-review.json
- s2-1: "Выберите файл contacts-mixed.csv / кнопка стала активной" -> removed, merged into s2-2 (frees a step; same file, same page).
- s2-2: now "Выберите ..., посмотрите на кнопку и нажмите" and expects button active + count + list (3 things).
- s4-5 (new): `contacts-no-name-column.csv` (header `email,phone`) -> `В первой строке нужны колонки name и email`, no `Импортировано` line; kills the `iName < 0` removal mutant (import.js:13). File added to files/ and prepared.
- s6-2: was "Красный текст об ограничении `Не больше 1000 строк за раз`" -> "Красный текст о лимите в 1000 строк за один импорт, строки `Импортировано` нет" (review-guide 4: no invented message for fixed code; import.js:14 formats 500).
