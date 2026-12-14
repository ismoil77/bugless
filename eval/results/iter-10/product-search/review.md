# Review questions (written before reading steps)

Q1. Main page: fields shown — placeholder `Поиск по названию`, select `Все категории` + Ноутбуки/Аксессуары/Мониторы, checkbox `Только в наличии`, «Сбросить» hidden; `Найдено: 8`, all 8 names, two with ` — нет в наличии`? -> s1-1, s1-2
Q2. Search runs by itself (no button), after a 300 ms pause; a match (e.g. `ноут`) gives `Найдено: 3` with the 3 names? -> s1-3
Q3. Highlight: the matched part marked, original case kept (typing lowercase/uppercase), case-insensitive? -> s1-4, s2-1
Q4. Search looks in name only, not in description (e.g. `IPS` / `беспроводная` → nothing)? -> s2-5
Q5. Fewer than 2 chars: hint `Введите минимум 2 символа`, no text filter (all 8), no highlight? -> s2-3
Q6. Exactly 2 chars: filter applies, hint gone? -> s2-4
Q7. Empty result with text: `Ничего не найдено по запросу «…»` (quoted trimmed text)? -> s2-5, s2-6, s2-9
Q8. Category alone (one value) with count; "Все категории" back to all? -> s3-1, s3-3
Q9. «Только в наличии» alone: count 6, out-of-stock rows gone? -> s3-3
Q10. Combination of filters (text + category + stock) count? -> s1-6
Q11. URL: params q/cat/stock=1 written into address; reload keeps fields and results? -> s1-7
Q12. Shared link opened fresh (new tab) with q/cat/stock: fields filled, results filtered, highlight? -> s1-8
Q13. «Сбросить»: appears when any filter set; after a real change click → all fields cleared, URL clean, 8 items, button hidden again, hint cleared? -> s1-10
Q14. Trimming: spaces around the query are ignored (in URL and match)? -> s2-2
Q15. ё/е: `елочная` does not find `Ёлочная` (Not settled)? -> s2-6, s2-7 + report
Q16. Only first occurrence highlighted (`ка` in `Подставка для ноутбука`) (Not settled)? -> report (Not settled)
Q17. `Ничего не найдено` without text — reachable? (every category has stock items; only API with cat=foo) -> report (Not settled, unreachable)
Q18. Unknown cat in link (`?cat=foo`): select falls back to Все категории, URL cleaned? -> s3-4
Q19. API GET /api/products: JSON {items} with params; refusal branches? (none) -> no refusal branches in server.js:23-27
Q20. No catch on fetch / no abort of stale requests (Not handled)? -> report (Not handled)
Q21. Back button: replaceState, no history entries per filter? -> s1-9 (was: Back without any filter change, passed with pushState too; fixed)

# Claims vs code
s1-1 options server.js:8,13 search.js:1; placeholder server.js:12 (colour "серым" not set by CSS -> removed); reset hidden static/search.js:33
s1-2 count static/search.js:44; mark static/search.js:41; catalog.js stock 0 for ids 2,4
s1-3 300 ms static/search.js:15; search.js:6 -> ids 1,2,8
s1-4 mark static/search.js:17-25 (no CSS for mark: "жёлтый фон" removed); URL static/search.js:29-32
s1-5 static/search.js:49 -> 1,8; s1-6 -> 1, order q,cat,stock; s1-7/s1-8 static/search.js:9-12
s1-9 replaceState static/search.js:32; ноутбук+laptops+stock -> 1 (id 1)
s1-10 static/search.js:50 -> 8
s2-1..s2-10 recomputed with search(): 2,2,8,2,0,0,1,1,0,1 all match
s3-1 4 (3,4,7,8); s3-2 3 (3,7,8); s3-3 6; s3-4 select.value=phones -> "" -> pathname, 8

# Things per expect: all <=3 by hand (s1-9: destination, list of fields, count = 3; checker warning is line-based)
