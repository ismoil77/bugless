# Review (bugless, second helper)

## Questions (written before reading steps.json)

Q1 Intent: /cart shows table Товар/Цена/Количество/Сумма/(Удалить) with each line: name, price, qty, sum, for buyer@example.com seed (Чай зелёный 45 000 ×1 = 45 000; Кружка 25 000 ×2 = 50 000) — static/cart.js:29-38 → s1-1
Q2 Totals block for seed: Товары 95 000 сум, Доставка 15 000 сум, Итого 110 000 сум; discount row hidden without promo — static/cart.js:43-48, cart.js:16 → s1-2
Q3 Change qty within 1..10 (e.g. 10 = allowed edge): sum and totals recomputed, survives reload — server.js:56, static/cart.js:39 → s3-8 (reload added)
Q4 qty 11 (just over MAX_QTY) refused: toast `Можно от 1 до 10 штук`, value reverts (load()) — server.js:56, static/cart.js:6,61 → s3-5
Q5 qty 0 (just under 1) refused, same toast, value reverts — server.js:56 → s3-6
Q6 qty fractional / empty -> Number.isInteger false -> same toast (same branch, optional) — server.js:56 → s3-7
Q7 Удалить removes a line, totals recomputed, survives reload — server.js:62-68 → s3-1 + reload in s3-8 (Чай не вернулся)
Q8 Removing last line: `Корзина пуста`, summary (promo form, totals) hidden — static/cart.js:23-26 → s4-5
Q9 Apply button disabled while input empty / whitespace only; enabled after typing — static/cart.js:69, server.js:19 → s1-2, s2-1
Q10 SALE10: discount row `Скидка (SALE10)` `−… сум`, msg `Промокод применён`, input cleared, button disabled again — static/cart.js:44-46,77-80 → s2-4, s2-5
Q11 SALE10 rounding Math.floor (cart.js:12): fractional 10% reachable? (all prices multiples of 10 -> never) → report (all prices multiples of 10)
Q12 Case-insensitive + trimmed input (` sale10 ` / ` minus5000 `) accepted — server.js:74 → s2-4, s4-2
Q13 MINUS5000 at >=20000: discount −5 000 сум — cart.js:13,24 → s2-7, s4-2
Q14 MINUS5000 below 20000 refused: `Промокод действует от 20 000 сум` red; input kept; button enabled — cart.js:24, static/cart.js:5,76 → s4-4
Q15 MINUS5000 exactly 20000 (boundary) reachable? prices 45000/25000/62500/7990 -> no → report (unreachable)
Q16 Unknown code: `Такого промокода нет` — cart.js:22, static/cart.js:3 → s2-2
Q17 Expired code NEWYEAR (until 2026-12-01): `Срок действия промокода истёк` — cart.js:23, catalog.js:12 → s2-3
Q18 One code at a time: applying second replaces first (discount row shows new code only) — server.js:80 → s2-7
Q19 Убрать removes code: row hidden, totals back, promo-msg cleared, survives reload — server.js:83-88, static/cart.js:83-86 → s2-8 (server response; reload not repeated)
Q20 Promo survives reload — server.js:80 → s2-6
Q21 After change sum < 20000 with MINUS5000: toast `Промокод MINUS5000 снят: сумма заказа меньше 20 000 сум` (3 s), row hidden, totals without discount — server.js:35-41, static/cart.js:52 → s4-3 (was missing qty=1 edge; now 3→1)
Q22 Same via Удалить (DELETE path also calls recheck) — server.js:65 → s4-5 (new, via s4-7)
Q23 SALE10 kept after change (recheck only for min_sum) — server.js:39 → s3-4
Q24 Last item removed with promo: promo silently dropped (no notice) — server.js:37 — intent "с сообщением" → s4-5 Likely bug (was "Not settled")
Q25 Delivery exactly 100 000 after discount: intent free (inclusive); code `>` charges 15 000 — cart.js:16 — LIKELY BUG → s3-2 Likely bug
Q26 Delivery just below 100 000 (95 000 seed) charged; above (>100 000) `Бесплатно` — cart.js:16, static/cart.js:47 → s1-2 (95 000), s3-4 (112 500)
Q27 Discount × delivery: subtotal >=100 000 but after discount <100 000 -> 15 000 charged — cart.js:15-16 → s3-3
Q28 /cart unauthenticated -> 302 /login — server.js:15 → s4-6
Q29 API 401 unauthorized without session — server.js:45 etc → missing → report (limit)
Q30 API refusals page cannot reach: 400 bad_json, 404 unknown_sku, 422 bad_qty, 422 empty — server.js:53,55,56,75 → missing → report (limit)
Q31 Other user isolation: other@example.com sees own cart (Ложка 7 990 ×3 = 23 970), not buyer's — server.js:46 cartOf(u.id) → s4-1
Q32 Menu link `Корзина` — server.js:5 → s1-1 do
Q33 Toast disappears after 3 s — static/cart.js:18 → s3-5
Q34 Double click Применить: button disabled during request — static/cart.js:72 → report
Q35 Number formatting ru-RU (thin/nbsp separators, ` сум`), discount sign `−` — static/cart.js:1,46 → s2-5 (U+2212 checked)
Q36 Fallback `Ошибка` (unknown error key) — static/cart.js:61,76 — reachable? (401 on expired session) → report Not settled
Q37 Stale `Промокод применён` stays after code is dropped by recheck — static/cart.js:52 (no reset) → report Not settled (review)
Q38 No catch on fetch (network error) — static/cart.js:56-86 → report Not handled

## Recompute (node -e with cart.js totals(), in step order)
s1 95000/15000/110000; s2-5 disc 9500 total 100500; s2-7 disc 5000 total 105000; s3-1 50000/15000/65000;
s3-2 CUP4 code: delivery 15000 total 115000 (intent: Бесплатно, 100000); s3-3 disc 10000 total 105000; s3-4 125000/12500/0/112500;
s3-8 250000/25000/225000; s4-1 23970/15000/38970; s4-2 33970; s4-3 SPOON1 checkPromo(MINUS5000,7990)=min_sum, total 22990;
s4-4 min_sum; s4-7 33970.

## Mutants
- qty<1 → <=1: survived (no step set qty 1) → s4-3 now sets 1.
- qty>10 → >=10: s3-8. isInteger removed: s3-7. recheck min_sum removed: s4-3. recheck drops SALE10: s3-4.
- FREE_FROM based on subtotal: s3-3 (for intended >=). floor→round, minSum < → <=: unobservable (report).
- trim/toUpperCase removed: s2-4. input clear / button disabled after success removed: s2-4. promo-msg clear on Убрать: s2-8.
- cartOf fixed uid: s4-1. empty-cart silent drop: s4-5.

## Changes against steps.before-review.json
- s1-1: headers as comma list (checker counted 5) → headers in the list intro; same claims.
- s3-1, s4-1: totals as comma list (4 things) → `- ` list.
- s3-3: do "Примените промокод" → "Введите `SALE10` и нажмите «Применить»".
- s3-5: 4 things (toast, 3 s, field 5, Итого) → dropped Итого (same load() as the field).
- s3-8: no reload after quantity change (Q3) → reload added; after it Кружка ×10, −25 000, 225 000 (also proves Чай deletion saved).
- s4-3: qty 2 (lower edge 1 never tried; 4 things) → qty 1, toast, no Скидка, Итого 22 990 (static/cart.js:52, server.js:56).
- s4-7 (new): re-apply MINUS5000 at qty 3 → 33 970, so s4-5 deletes with a code active.
- s4-5: delete + reload, promo already gone → delete with MINUS5000 active, intent message expected (server.js:37 Likely bug); reload dropped (s3-8 covers it).
