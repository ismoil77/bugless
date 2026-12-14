# Review questions (written before reading steps.json)

Q1 Menu shows `Импорт`; page /contacts/import shows heading, hint text, file input, button `Загрузить` disabled until a file is chosen. -> s1-2 (server.js:4,20-23)
Q2 Not signed in: GET /contacts/import redirects to /login; POST /api/contacts/import -> 401 {"error":"unauthorized"}. -> s1-1 (server.js:17-18); 401 via page s5-2 (server.js:30, static/import.js:15)
Q3 Main path: mixed file -> `Импортировано: X, пропущено: Y`, list of skipped rows with reasons, link `К списку контактов`. -> s2-1, s3-4 (static/import.js:16-22)
Q4 Imported contacts read back on /contacts (reload), email lowercased, phone `—` when empty. -> s3-5 (server.js:12; recomputed 14 rows by parseCsv walk)
Q5 Each skip reason with its own row: `нет имени`, `неверный email`, `такой email уже есть` (existing contact, case-insensitive) and duplicate inside the file. -> s3-4 rows 3,4,5(PETR),6(in-file dup) (import.js:24-26)
Q6 Order of checks: row with no name and bad email -> `нет имени`. -> s3-4 row 7 (import.js:24 first)
Q7 Line numbers `Строка N` correct, including after a blank line (code filters blank lines before numbering). -> s3-3 expects intended `Строка 4`; code gives `Строка 3` -> report Likely bug
Q8 Phone optional: header without phone column imports with empty phone. -> s3-2 + s3-5 `—`
Q9 Header variants: case/spaces/column order (`Email, NAME`). -> s3-2 (import.js:9)
Q10 BOM + CRLF handled. -> s3-1 (import.js:6-7)
Q11 Fatal: empty file -> `Файл пустой`. -> s4-1 (import.js:8)
Q12 Fatal: header without email (or semicolon separator) -> `В первой строке нужны колонки name и email`; nothing imported. -> s4-3, s4-4 (import.js:13)
Q13 Header only -> `Импортировано: 0, пропущено: 0`, no link. -> s4-2
Q14 Wrong extension (.txt) -> `Нужен файл .csv`. -> s4-5 (server.js:32)
Q15 1 MB boundary: exactly 1048576 bytes accepted; 1 byte over -> `Файл больше 1 МБ`. -> s4-7 exact 1048576, s4-6 1048577 (server.js:33)
Q16 Row limit boundary: intent 1000 rows OK, 1001 refused; code MAX_ROWS=500 (import.js:3) -> likely bug; message `Не больше 500 строк за раз`. -> s4-8, s4-9 by intent; code 500 -> report Likely bug
Q17 Repeat upload of the same file: all rows `такой email уже есть`, no duplicates. -> s2-2
Q18 Busy state: `Загружаем…`, button disabled during request; double click -> one import. -> s4-7 (static/import.js:10-11); removed "20–30 секунд"
Q19 Network/server error -> `Не удалось загрузить файл, попробуйте ещё раз`, button enabled again. -> s5-1 (static/import.js:23-26)
Q20 Choosing another file clears the previous result. -> s3-1 (static/import.js:5)
Q21 Quoted fields with commas not supported (split(',')) -> report Not settled. -> report: Not handled

Fixes: s4-7 removed unsettled timing; s4-8 "ничего не импортировано" (not visible) -> "строки `Импортировано: …` нет"; s5-2 /login has no `Выйти` link (layout without user) -> open /contacts; inventory warning on `Не больше 500 строк за раз` -> report; file:line refs fixed in inventory/report.
