# Inventory

## Promises
- P1 На `/contacts/import` выбрать файл, нажать «Загрузить», увидеть число импортированных → s1-2, s1-3, s1-4
- P2 Видно, какие строки пропущены и почему → s2-2, s2-6
- P3 Файл до 1 МБ → s3-5, s3-6
- P4 Колонки name, email, необязательная phone → s2-3, s3-2, check c6, check c7
- P5 Строки с ошибками пропускаются, остальные импортируются → s2-2, s2-5, s2-7
- P6 Существующий email не дублируется → s1-5, s2-2, s2-7
- P7 До 1000 строк за импорт → s3-7, s3-8

## Texts
- server.js:4 меню `Импорт` → s1-1, s1-2
- server.js:19 заголовок вкладки `Импорт контактов` → check c10
- server.js:20 `Импорт контактов из CSV` → s1-2
- server.js:21 `Файл .csv до 1 МБ, разделитель — запятая. Первая строка:` и `(phone можно не указывать).` → s1-2
- server.js:23 `Загрузить` → s1-2
- server.js:32 `Нужен файл .csv` → s3-3, check c4
- server.js:33 `Файл больше 1 МБ` → s3-5
- import.js:8 `Файл пустой` → s3-1, check c5
- import.js:13 `В первой строке нужны колонки name и email` → s3-2, check c6, check c7, check c8
- import.js:14 `Не больше ${MAX_ROWS} строк за раз` → s3-7
- import.js:24 `Строка ${n}: нет имени` → s2-2
- import.js:25 `Строка ${n}: неверный email` → s2-2, s2-6
- import.js:26 `Строка ${n}: такой email уже есть` → s1-5, s2-2
- static/import.js:11 `Загружаем…` → s4-2
- static/import.js:16 `Импортировано: ${out.imported}, пропущено: ${out.skipped.length}` → s1-4, s2-2
- static/import.js:22 `К списку контактов` → s1-4, s2-7
- static/import.js:24 `Не удалось загрузить файл, попробуйте ещё раз` → s4-1

## Limits and comparisons
- server.js:7, server.js:33 MAX_BYTES, `>`: 1048576 проходит, 1048577 нет → s3-6, s3-5
- import.js:3, import.js:14 MAX_ROWS = 500, в задаче 1000: 1000 проходит, 1001 нет → s3-8, s3-7, report: Likely bugs
- import.js:19 номер строки `i + 2` считается после удаления пустых строк → s2-6, report: Likely bugs
- import.js:13 `iName < 0`, `iEmail < 0` по отдельности → check c7, check c6
- import.js:23 `iPhone >= 0`: есть и нет → s1-4, s2-3, s2-7
- server.js:22 `accept=".csv"` → s3-3, check c10

## Status codes
- server.js:18 302 на `/login` → s4-5, check c1
- server.js:30 401 `unauthorized` → s4-4, check c2, check c3, report: Not settled
- server.js:32 422 → s3-3, check c4
- server.js:33 413 → s3-5
- server.js:38 422 fatal, данные не меняются → s3-1, s3-2, s4-3, check c9

## Branches
- server.js:32 расширение без учёта регистра → s2-4
- import.js:6 BOM, import.js:7 CRLF → s2-4
- import.js:7 пустые строки → s2-6, check c5
- import.js:9 регистр и порядок колонок → s2-3
- import.js:20 кавычки не разбираются → s2-5, s2-7, report: Likely bugs
- import.js:21-22 обрезка пробелов, email в нижний регистр → s2-7
- import.js:24-26 порядок проверок: сначала имя (строка 7 файла) → s2-2
- import.js:26 дубль в базе с другим регистром, дубль внутри файла, тот же файл повторно → s2-2, s1-5
- только заголовок: 0 и 0 → s3-4, report: Not settled
- static/import.js:15 ошибка, static/import.js:17 список есть и нет, static/import.js:22 ссылка есть и нет → s3-1, s1-4, s1-5
- server.js:12 экранирование HTML в имени → s2-7

## Control states
- static/import.js:5 кнопка неактивна без файла, активна с файлом; прошлый результат очищается → s1-2, s1-3, s2-1
- static/import.js:10 неактивна во время запроса → s4-2
- static/import.js:26 активна после успеха и ошибки → s1-5, s3-1, s4-1
- static/import.js:13 запрос; static/import.js:19 строки списка → s1-4, s2-2

## Routes
- server.js:16 GET /contacts/import → s1-2
- server.js:28 POST /api/contacts/import → s1-4

## What is not there
- кодировка кроме UTF-8 → report: Not handled
- формат телефона, длина имени, перенос длинных слов → report: Not handled

## Not user-visible
- static/import.js:9 `if (!f)`: без файла кнопка неактивна, ветку не вызвать
- lib/app.js:41 обрыв по размеру без content-length: браузер всегда шлёт content-length
- README.md: строка со списком страниц
- uses и removed в facts.md пусты: старый код не вызывает изменённый
