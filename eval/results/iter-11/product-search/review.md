# Review questions (written before reading steps.json)

Q1 Initial /products: fields empty, «Все категории» selected, box unticked, «Сбросить» hidden, `Найдено: 8`, all 8 names incl. `— нет в наличии` on 2 and 4 (server.js:9-20, static/search.js:34,42,45) ->
Q2 Search runs by itself after typing, no button (static/search.js:15, 48 input->schedule 300 ms) ->
Q3 1 char: hint `Введите минимум 2 символа`, filter ignored, `Найдено: 8`, no highlight (search.js:7, static 19,35) ->
Q4 2 chars boundary: `но` -> 3 results, hint gone, highlight (search.js:7 `< 2`) ->
Q5 Highlight: <mark> on the matched part, keeping name case; case-insensitive (`LOGI` -> 2, `Logi` marked) (static 19-24) ->
Q6 Search by name only, not description (`беспровод` -> nothing although Мышь description has it) (search.js:3) ->
Q7 No-results text `Ничего не найдено по запросу «...»` with trimmed query (static 45) ->
Q8 Plain `Ничего не найдено` (text <2, empty list) -> reachable? (static 45) ->
Q9 Category alone (one value) + count (search.js:8) ->
Q10 «Только в наличии» alone -> 6, no `— нет в наличии` (search.js:9 `> 0`) ->
Q11 Combination q × cat × stock changes outcome (ноутбук+accessories -> 1; laptops+stock -> 1) ->
Q12 URL holds q/cat/stock; reload restores fields and results (static 10-12, 33) ->
Q13 Shared link opened fresh (new tab) restores state ->
Q14 «Сбросить» visible as soon as any filter set (also 1 char), click: fields cleared, URL clean, button hidden, 8 results (static 34,51) ->
Q15 ё vs е: `ел` finds nothing, `ёл` finds Ёлочная (search.js:5) -> Not settled ->
Q16 Leading/trailing spaces trimmed (q in URL trimmed; " мо " same as "мо") (static 28) ->
Q17 API GET /api/products params (stock=1 only, unknown cat -> empty) (server.js:23) ->
Q18 Back button: replaceState adds no history entries (static 33) ->
Q19 fetch without catch / stale responses -> Not handled ->
Q20 Unknown cat in URL (`?cat=xxx`): select empty -> URL cleaned, 8 results (static 11,31,33) ->

## Answers (after reading steps.json)
Q1 s1-1 (+ no hint added), s1-2 | Q2 s2-1 | Q3 s2-5 | Q4 s2-6 | Q5 s2-3, s2-4 | Q6 s2-1 | Q7 s2-8, s3-5, s2-11 | Q8 unreachable -> report | Q9 s3-2 | Q10 missing -> new s3-9 | Q11 s3-3..s3-8 | Q12 s3-7 | Q13 s4-1 | Q14 s2-2, s3-1, s4-3, s4-4 | Q15 s2-8, s2-9 + report | Q16 s2-7 | Q17 no refusals; reached via page | Q18 s4-2 | Q19 report Not handled | Q20 report Not settled

## Recompute (node -e with search.js + catalog.js)
{}=8; м=8 (text<2); мо=2; ноутбук=3; LOGI=2; ка=1 (indexOf 7, «Подставка»); "   мышь   "=1; елочная=0; ёлочная=1; xss=0; stock=6; accessories=4; accessories+stock=3; logi+acc+stock=1; logi+laptops+stock=0; ноутбук+laptops+stock=1; ноутбук+laptops=2; logitech+acc+stock=1; URLSearchParams order q&cat&stock. All step numbers match.

## Mutants
search.js:7 `<2`->`<1`: s2-5 (8 vs filtered) | ->`<3`: s2-6 | toLowerCase removed: s2-3 | !cat removed: s1-2 | stock `>0`->`>=0`: s3-9 | `>0`->`>1`: survives (no stock=1 item; data fixed in code) -> report | server trim removed: survives via page (client trims) -> report
static 19 `>=2`->`>=1`: s2-5 | 20 i<0 branch | 35 `===1`->`<=1`: s1-1 (no hint, added) ; ->`>=1`: s2-6 | 30-32 param ifs: s2-2, s3-2, s3-3 | 33 pathname branch: s3-1 | 34 reset.hidden: s1-1, s2-2, s3-1, s4-3 | 12 stock==='1': s3-7, s4-1 | 51 reset: s4-3 | 42 label: s1-2, s3-9 | 45 count: s1-2, s2-8

## Count per expect
s3-2 had 5 things (сразу, count, rows, URL, Сбросить visible) -> now 3. s3-9: count, rows, URL = 3. Others <=3 (lists counted as one).

## Changes vs steps.before-review.json
- s1-1: list gains «под панелью нет подсказки» — mutant `text.length <= 1` (static/search.js:35) otherwise survives.
- s2-10 (`24"`): removed — same `includes` line (search.js:7) as s2-4/s3-4, duplicate branch; frees a step.
- s3-9 (new, after s3-1): «Только в наличии» alone -> `Найдено: 6`, six rows, `?stock=1` — the box was only ever used with a category (Q10, search.js:9).
- s3-2: do now unticks the box first; expect drops «меняется сразу» (300 ms vs 0 not visible by eye) and «видна Сбросить» (same line as s2-2) — had 5 things.
