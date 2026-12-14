# Inventory — поиск и фильтры в /products

## Promises
- P1 Строка поиска по каталогу, совпадение подсвечивается → s2-1, s2-2, s2-3
- P2 Фильтры: категория и «Только в наличии», вместе с поиском; кнопка «Сбросить» → s3-1, s3-2, s3-4, s3-5, s3-6, s3-7
- P3 Поиск запускается сам, без кнопки (через 300 мс после ввода) → s2-1, s2-12
- P4 Фильтры сохраняются в адресе, ссылкой можно поделиться → s2-1, s3-1, s3-2, s3-3, s3-8

## Texts
- `Поиск по названию` (placeholder, server.js:12) → s1-1
- `Все категории` (server.js:13) → s1-1, s1-3, s3-7
- `Ноутбуки`, `Аксессуары`, `Мониторы` (search.js:1) → s1-3, s3-2, s3-5, s3-6
- `Только в наличии` (server.js:14) → s1-1, s3-1
- `Сбросить`, hidden when the address has no params (server.js:15, static/search.js:34) → s1-1, s2-2, s3-6, s3-7
- `Введите минимум 2 символа` only when trimmed text has 1 char (static/search.js:35) → s2-4, s2-5
- ` — нет в наличии` after names with stock 0 (static/search.js:42) → s1-2, s3-4
- `Найдено: N` (static/search.js:45) → s1-2, s2-1, s2-4, s2-5, s2-8, s2-9, s2-10, s2-12, s3-1
- Ничего не найдено по запросу «…» (static/search.js:45) → s2-6, s2-7, s2-11, s3-6
- `Ничего не найдено` (no text, empty list) → report: unreachable with the fixed catalog (every category has items in stock)

## Branches and numbers
- Search by name only, `includes`, case-insensitive (search.js:7) → s2-1, s2-3; description not searched → s2-6
- No ё/е normalisation: `елочная` does not find `Ёлочная` → s2-7 (and `ёлочная` finds it → s2-8); report: Not settled
- `text.length < 2` → no text filter (search.js:7): 1 char → s2-4, 2 chars → s2-5
- trim of the query (search.js:5, static/search.js:28) → s2-10
- special characters taken literally (`24"`, no SQL) → s2-9; HTML in the query shown as text (textContent) → s2-11
- `p.stock > 0` (search.js:9): stock 0 hidden → s3-1, s3-10; stock 2 shown (LG) → s3-10; stock alone → s3-10; stock = 1 not in data → report
- category filter `p.category === cat` → alone s3-9; with query s3-2, s3-5, s3-6
- Combinations q × cat × stock: q+stock → s3-1; q+cat+stock → s3-2; q+cat → s3-4; q+other cat → s3-5; q+cat with no match → s3-6; cat alone → s3-9; stock alone → s3-10 (cat+stock without q dropped: same && code as s3-2)
- highlight `mark()` only for >= 2 chars, first occurrence, original case kept (static/search.js:19-25) → s2-2, s2-3, s2-4, s2-5
- debounce `setTimeout 300 ms` on input; select/checkbox run at once → s2-12, s3-1
- `history.replaceState` (static/search.js:33): params q, cat, stock=1; no params → `/products` → s2-1, s3-1, s3-2, s3-8
- read params on load: `q.value`, `cat.value`, `stock.checked = stock === '1'` (static/search.js:10-12) → s3-3, s3-8
- Reset: `q.value = ''`, `cat.value = ''`, `stock.checked = false`, run() (static/search.js:51) → s3-7
- `if (text)`, `if (cat.value)`, `if (stock.checked)` → s2-1, s3-2, s3-9, s3-10
- `items.length ? …` → s1-2, s2-6
- GET /api/products, no login (README) → used by the page in every step; Network → s2-12
- Defaults of the page → s1-1, s1-2

## Not there
- No `catch` around fetch/res.json (static/search.js:36-37) → report: Not handled
- No guard against an older response arriving after a newer one (no AbortController / sequence) → report: Not handled
- No `overflow-wrap` for a long query in the count line (static/style.css) → report: Not handled
- No media query for narrow screens → report: Not settled
- `replaceState`: Back does not step through filter states → report: Not settled
- Unknown `?cat=foo` in the address: select has no such option, gets dropped by the next run → report: Not settled
- Empty result because of the category, but the text names only the query (`… по запросу «ноутбук»`) → s3-6, report: Not settled

## Not user-visible
- `i < 0` in mark (static/search.js:20): internal branch, covered via highlight steps s2-2/s2-6
