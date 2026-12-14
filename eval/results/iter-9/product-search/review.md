# Review questions (written before reading steps)

Q1. Initial /products: controls (search placeholder `Поиск по названию`, select `Все категории`, checkbox `Только в наличии`), `Найдено: 8`, all 8 rows, out-of-stock suffix ` — нет в наличии` on ASUS and K120, `Сбросить` hidden. →
Q2. Search runs by itself (no button), after 300 ms pause (static/search.js:15). →
Q3. Search by name: "ноут" → 3 (Lenovo, ASUS, Подставка), count `Найдено: 3`. →
Q4. Search ignores description (Мышь has "ноутбука" in description, not shown for "ноут"). →
Q5. Case-insensitive (e.g. `LOGITECH` → 2). →
Q6. Highlight: matched fragment in <mark>, original case kept, match mid-name (Подставка для **ноут**бука). →
Q7. One char: hint `Введите минимум 2 символа`, no filtering (`Найдено: 8`), no highlight; exactly 2 chars filters (boundary). →
Q8. Nothing found with text: `Ничего не найдено по запросу «…»` (trimmed text); without text (filters only) `Ничего не найдено` - reachable? cat+stock combos all non-empty -> not reachable via UI. →
Q9. ё/е: `елочная` finds nothing, `ёлочная` finds the garland (code: plain includes). Not settled. →
Q10. Category each value alone: Ноутбуки 2, Аксессуары 4, Мониторы 2, back to Все категории 8; applies immediately. →
Q11. Stock checkbox alone: 6 rows, no ` — нет в наличии` rows; unticking back to 8. →
Q12. Combination text+cat+stock. →
Q13. URL holds q/cat/stock; reload keeps fields and results; link opened in new tab gives same state. →
Q14. Reset: visible when any filter set; click clears all three, `Найдено: 8`, button hidden, URL back to /products. →
Q15. Back button: replaceState, history not stepped per filter. →
Q16. Trim: leading/trailing spaces ignored; only spaces = no query param, no hint. →
Q17. Invalid cat in URL (?cat=xxx) — select blank → all items; low value. →
Q18. Network error: fetch has no catch (static/search.js:36) → Not handled. →
Q19. Stale response ordering (no abort) → Not handled/Not settled. →
Q20. API /api/products direct: stock only when `1`. →

# Claims check (filled after reading steps)
Q1 s1-1 (placeholder/labels named in s2-1, s3-6) | Q2 s2-1 (search.js:15) | Q3 s2-1 | Q4 s2-3 | Q5 s2-4 | Q6 s2-2 (search.js:17-25)
Q7 s2-6 + new s2-11 (was missing: 2-char boundary) | Q8 s2-3/s2-8/s2-10; `Ничего не найдено` unreachable -> report
Q9 s2-9, s2-10 | Q10 missing -> new s3-10..s3-13 | Q11 missing alone -> new s3-14 | Q12 s3-1, s3-2, s3-5, s3-8
Q13 s3-3, s3-8 | Q14 s3-6, s3-7 | Q15 s3-4 | Q16 s2-5 | Q17 s3-9 | Q18/Q19 report | Q20 not stepped (API only, low value)
Claims recomputed with node -e search(): ноутбук 3; LOGI 2; мо 2; laptops 2; monitors 2; accessories 4; stock 6; ноутбук+stock 2; accessories+stock 3; монитор+monitors+stock 2.
s2-1: "через полсекунды" -> 0,3 с (static/search.js:15). s2-4: rows listed, K120 row has ` — нет в наличии` (static/search.js:42).
