# Review — поиск и фильтры /products

## Questions (written before reading the steps) → step
- Defaults: empty field with placeholder `Поиск по названию`, `Все категории`, checkbox off, no `Сбросить` (server.js:12-15, static/search.js:34) → s1-1
- Full list 8 items, ` — нет в наличии` for stock 0 (static/search.js:42) → s1-2
- Category options order (search.js:1, server.js:8) → s1-3
- Search runs by itself, debounce 300 ms (static/search.js:15) → s2-1, s2-12
- Name only, case-insensitive (search.js:7) → s2-1, s2-3, s2-6
- text.length < 2 boundary: 1 char → s2-4, 2 chars → s2-5
- Hint `Введите минимум 2 символа` shown/hidden (static/search.js:35) → s2-4, s2-5
- Highlight first match, original case (static/search.js:19-25) → s2-2, s2-3, s2-5
- trim (search.js:5, static/search.js:28) → s2-10
- `Ничего не найдено по запросу «…»` (static/search.js:45) → s2-6, s2-11, s3-6
- `Ничего не найдено` without text → unreachable with catalog.js (every category/stock combo non-empty; invalid ?cat= dropped by select) → report
- ё/е → s2-7, s2-8 (report: Not settled)
- Category ALONE with count → was missing (only s3-9 cat+stock, others with q) → now s3-9
- Stock ALONE with count → was missing → now s3-10
- p.stock > 0: 0 hidden, >0 shown under stock filter → s3-1 (0 hidden), s3-10 (LG stock 2 shown)
- URL kept: replaceState params (static/search.js:33) → s2-1, s3-1, s3-2, s3-9, s3-10; read on load (static/search.js:10-12) → s3-3
- Reset clears all, hides button (static/search.js:34,51) → s3-7; reload after reset → s3-8
- Select/checkbox run immediately (static/search.js:49-50) → s3-1, s3-9
- fetch error, stale response race → no handling → report (Not handled)

## Recount (node -e with search.js + catalog.js)
ноутбук→3; НОУТБУК→3; м→8; мо→2 (2 monitors); беспроводная→0; елочная→0; ёлочная→1; 24"→1; "  мышь  "→1; logitech→2; logitech+stock→1 (Мышь); ноутбук+laptops+stock→1 (Lenovo); ноутбук+laptops→2; ноутбук+accessories→1 (Подставка); ноутбук+monitors→0; laptops alone→2 (Lenovo, ASUS); stock alone→6 (Lenovo, Мышь, Samsung, LG, Ёлочная, Подставка). All existing expects match.

## Mutants
- `p.stock > 0` → `>= 0`: s3-1, s3-10 fail. Category filter removed: s3-5, s3-6, s3-9 fail. Stock filter removed: s3-1, s3-10 fail. `< 2` → `< 3`: s2-5 fails. `=== 1` → `>= 1` for hint: s2-5 fails. Debounce removed: s2-12 fails. trim removed: s2-10 fails. toLowerCase removed: s2-3 fails. textContent→innerHTML: s2-11 fails. Reset not clearing cat: s3-7 fails.

## Counts (things per expect)
All ≤ 3. New s3-9: count+list, URL = 2-3. New s3-10: count+list, URL = 2.

## Changes vs steps.before-review.json
- s3-9: was «выберите `Ноутбуки` и отметьте `Только в наличии`» → Lenovo, `?cat=laptops&stock=1`, `Сбросить` видна. Now category alone `Ноутбуки` → `Найдено: 2` (Lenovo, ASUS — нет в наличии), `?cat=laptops`. Why: no filter was picked alone (guide §2); cat+stock is the same && code as s3-2.
- s3-10 (new): `Все категории` + `Только в наличии` alone → `Найдено: 6`, list, `?stock=1`. Why: stock filter alone + `p.stock > 0` shown side (search.js:9).
