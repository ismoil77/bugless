# Review questions (written before reading steps)

## Intent
Q1. Search box: typing a name (>=2 chars) narrows the list, without pressing any button, after 300 ms (static/search.js:15) — count `Найдено: N` and the rows?
Q2. Category select alone: each value (Все категории 8, Ноутбуки 2, Аксессуары 4, Мониторы 2) picked alone with its count?
Q3. «Только в наличии» alone: 6 rows, ASUS/Клавиатура gone?
Q4. Reset: hidden with no filters, visible when any filter set, click clears all three fields, shows 8, hides itself, URL back to /products?
Q5. Highlight: matched part in <mark>, case-insensitive, original case kept (e.g. `logitech` -> `Logitech`)?
Q6. Highlight only first occurrence (search.js:20 indexOf) — step + Not settled?
Q7. Filters in address: URL gets `?q=..&cat=..&stock=1` (search.js:36-39), reload keeps fields and results?
Q8. Shareable link: opening a prepared URL in a new tab fills the fields and shows the filtered list?
Q9. Combination of filters (text + category + stock)?

## Code branches / texts
Q10. 1 char: hint `Введите минимум 2 символа`, list not filtered by text (search.js:41, search.js(server):5-7)?
Q11. Exactly 2 chars filters (boundary)?
Q12. Empty result with text: `Ничего не найдено по запросу «…»`?
Q13. Empty result without text (>=2 false): `Ничего не найдено` — reachable only via URL with unknown cat? Actually unknown cat makes select value '' -> all 8. Is it reachable at all?
Q14. ` — нет в наличии` suffix for stock 0 items (ASUS, Клавиатура)?
Q15. Search only by name, not description (`Мышь` has «ноутбука» in description; query `ноутбук` gives 3 rows, not the mouse)?
Q16. `е` does not find `ё` (`елоч` -> nothing, `ёлоч` -> гирлянда) — step + Not settled?
Q17. Spaces trimmed: `  lg  ` -> URL q=lg, results LG?
Q18. Only spaces -> no q in URL, Reset stays hidden?
Q19. 1 char puts q in URL and shows Reset although nothing is filtered?
Q20. Unknown `cat` in URL -> select has no option, cat.value '' -> 8 rows, URL loses cat?
Q21. Back button: replaceState, no history entries per keystroke?

## Not handled / not settled
Q22. fetch without catch / no res.ok check (search.js:42-43) -> Not handled.
Q23. Out-of-order responses (no AbortController) -> Not handled.
Q24. Placeholder `Поиск по названию`, select first option `Все категории`?
Q25. API /api/products directly: stock only '1'; unknown cat -> items [] (status 200)?

## Answers
Q1 s1-3, s1-4 (debounce, static/search.js:15,48) | Q2 s2-8, s2-10, s2-11, s2-12 (added) | Q3 s2-13 (added; was only with text) | Q4 s1-1, s1-2, s2-7, s2-12 | Q5 s1-6 | Q6 s1-11 + report | Q7 s2-3, s2-4 | Q8 s2-6 | Q9 s2-2, s2-3
Q10 s1-2 | Q11 s1-3 | Q12 s1-8, s1-9, s1-13, s1-14, s2-2 | Q13 unreachable -> report | Q14 s1-5, s1-6, s2-10 | Q15 s1-8 | Q16 s1-9, s1-10 | Q17 s1-7 | Q18 report | Q19 s1-2 | Q20 s2-9 | Q21 s2-5 + report
Q22, Q23 report | Q24 s1-1 | Q25 report (no page path)

## Claims checked
All counts recomputed with search() from search.js on catalog.js (node -e): мы 1, монитор 2, ноутбук 3, LOGITECH 2, мышь 1, Беспроводная 0, елочная 0, ёлочная 1, ка 1, logitech+monitors+stock 0, +accessories 1, ноут+laptops+stock 1, laptops 2, accessories 4, monitors 2, stock 6.
Texts: static/search.js:35 hint, :42 suffix, :45 counters; server.js:12-15 labels.

## Fixes
- s1-3: removed timing claim "через треть секунды" (not settled by eye).
- s1-11: 4 things -> 3.
- s1-12 merged into s1-13 (`"` added to the special-char input); "страница работает дальше" removed (vague).
- s2-1 merged into s2-2 ("Без задержки" not observable; combination still shown in s2-3).
- s2-5: comma list -> `- ` list.
- added s2-10 Аксессуары, s2-11 Мониторы, s2-12 Все категории, s2-13 stock alone.
- inventory.md: line numbers corrected, refs updated.
