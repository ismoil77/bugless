# Inventory: CSV import

## Promises
- P1 Страница /contacts/import: выбрать файл, «Загрузить», видно сколько импортировано и какие строки пропущены и почему → s1-1, s1-2, s2-1
- P2 Файл до 1 МБ, колонки name, email, phone необязательна → s3-6, s3-7, s2-2, s1-4
- P3 Строки с ошибками пропускаются, остальные импортируются; существующий email не дублируется → s2-1, s1-3
- P4 До 1000 строк за один импорт → s3-8, s3-9 (code: 500, likely bug)

## Texts
- server.js:4 menu `Импорт` → s1-1
- server.js:19 tab title `Импорт контактов` → not shown in a step (tab title), Not user-visible enough; covered by s1-1 page open
- server.js:20 `Импорт контактов из CSV` → s1-1
- server.js:21 hint `Файл .csv до 1 МБ, разделитель — запятая. Первая строка:` + `(phone можно не указывать).` → s1-1
- server.js:23 `Загрузить` disabled initially → s1-1
- server.js:32 `Нужен файл .csv` → s3-1; upper-case `.CSV` passes (regex /i) → s1-4/s1-5
- server.js:33 `Файл больше 1 МБ` (> MAX_BYTES, 1048576 allowed, 1048577 not) → s3-6, s3-7
- import.js:8 `Файл пустой` → s3-2
- import.js:13 `В первой строке нужны колонки name и email` → s3-3 (separator `;`), s3-4 (no header), s3-10 (name есть, email нет: ловит `||`→`&&`)
- import.js:14 `Не больше ${MAX_ROWS} строк за раз`, MAX_ROWS=500 vs task 1000 → s3-8, s3-9 → report: Likely bugs
- import.js:24 `Строка ${n}: нет имени` → s2-1
- import.js:25 `Строка ${n}: неверный email` (empty, no dot, quoted comma) → s2-1, s2-2
- import.js:26 `Строка ${n}: такой email уже есть` (existing, case-insensitive, within file) → s1-3, s2-1
- static/import.js:11 `Загружаем…` → s1-5
- static/import.js:16 `Импортировано: ${out.imported}, пропущено: ${out.skipped.length}` → s1-2, s1-3, s3-5
- static/import.js:22 `К списку контактов` only if imported > 0 → s1-2 (shown), s1-3 / s3-5 (absent), s5-1 (click)
- static/import.js:24 `Не удалось загрузить файл, попробуйте ещё раз` → s4-1
- server.js:30 401 `unauthorized` shown raw on page → s6-1, report: Not settled
- server.js:18 GET page without session → 302 /login → s6-1

## Branches / states
- go.disabled initially true → s1-1; enabled after file chosen → s1-4; disabled while busy → s1-5; enabled after success → s1-2; after error → s3-1, s4-1
- file onchange clears result → s1-4
- file stays selected after upload, retry works → s1-3, s4-2
- double click: button disabled synchronously → s1-5, s5-1 (each once)
- BOM stripped (import.js:6) → s1-4/s1-5
- header case-insensitive, any column order (import.js:9) → s1-4/s1-5 (email,name,phone)
- no phone column → phone '' shown `—` → s2-2, s5-1
- trim and lowercase of name/email (import.js:21-22) → s1-2, s5-1 (`oleg@example.com`)
- blank lines filtered before numbering (import.js:7,19): line numbers shift → s2-2 → report: Likely bugs
- quoted field with comma split (import.js:20) → s2-1 (Строка 8) → report: Not settled
- header only → 0/0, no list, no link → s3-5
- res.ok false → error in red → s3-1..s3-6
- fetch reject → catch → s4-1
- names via esc() on /contacts → s5-2
- Imported content read back → s5-1

## Same value again / defaults / ids
- same file twice → s1-3
- defaults of the page → s1-1
- someone else's / missing id: no ids in this feature (contacts are shared, no owner) → report: n/a
- sign-in missing → s6-1

## Not handled in code
- Windows-1251 file decoded as UTF-8 (server.js:36) → report: Not handled
- no media query / wrapping for 360 px (static/style.css) → report: Not handled
- phone not validated, no length limit on name → report: Not handled

## Not user-visible
- server.js:7 MAX_BYTES constant (covered via 413 message)
- import.js:19 `n = i + 2` (covered via line numbers in s2-1, s2-2)
- import.js:23 iPhone >= 0 (covered s2-2)
- static/import.js:9 `if (!f)` unreachable: button disabled without file
- static/import.js:13 fetch POST URL, static/import.js:19 li.textContent (covered by lists)
