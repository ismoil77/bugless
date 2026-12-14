# Review questions (written before reading steps)

## Intent
Q1. /cart shows the table with columns Товар, Цена, Количество, Сумма (+ Удалить), rows Чай зелёный 45 000 / Кружка 25 000 ×2 = 50 000 for buyer@example.com? → s1-1 (static/cart.js:30-31)
Q2. Totals block: Товары, Доставка, Итого (no discount row without promo) for the initial cart? → s1-2 (server.js:22-25, cart.js:16)
Q3. Quantity change is saved: new value and new sum visible after reload? → s3-3 / s5-7 after fix (was missing explicit qty after reload)
Q4. Quantity limit 1..10: 10 accepted; 11 refused with `Можно от 1 до 10 штук` and value reverts; 0 refused (boundary at both ends)? → s1-5 (10), s1-6 (11), s1-7 (0, new), s5-6 (1, changed) — server.js:56
Q5. Delete item: row disappears, totals recalc, survives reload? → s3-2, s3-3 reload
Q6. Delete last item: `Корзина пуста`, summary (promo form, totals) hidden? → s5-8 (static/cart.js:24-27)
Q7. SALE10: discount 10% (Math.floor), row `Скидка (SALE10)`, `−… сум`, message `Промокод применён`? → s1-3 (cart.js:13, static/cart.js:79)
Q8. MINUS5000: −5 000 сум when subtotal ≥ 20 000; refused `Промокод действует от 20 000 сум` when < 20 000? → s2-3, s5-3, s5-5 (cart.js:14,25)
Q9. Case-insensitive and trimmed: ` sale10 ` applies as SALE10? → s1-3, s5-3 (server.js:74)
Q10. One code at a time: applying a second code replaces the first? → s2-3 (server.js:79)
Q11. Promo removed with message when cart change drops subtotal below min: toast `Промокод MINUS5000 снят: сумма заказа меньше 20 000 сум`, disappears after 3 s, discount row hidden? → s5-6 (server.js:39, static/cart.js:49, 17)
Q12. Delivery 15 000 below 100 000; `Бесплатно` from 100 000 inclusive after discount (exactly 100 000 = bug cart.js:16 uses `>`)? → s3-3 — likely bug cart.js:16 (code gives 15 000, Итого 115 000)
Q13. Free delivery computed after discount (subtotal ≥100 000 but after SALE10 < 100 000 → 15 000)? → s3-2
Q14. Promo persists after reload (stored on server)? → s1-4
Q15. `Убрать` removes promo, message cleared, survives reload? → s3-3

## Code branches
Q16. Unknown code: `Такого промокода нет`, input keeps value? → s2-1
Q17. Expired NEWYEAR: `Срок действия промокода истёк`? → s2-2, s5-2
Q18. Apply button disabled while input empty / only spaces; enabled when text typed? → s1-2 (static/cart.js:68)
Q19. Apply button disabled during request (double click) and after success the field clears? → field cleared s1-3; busy state not observable → report
Q20. Not logged in: /cart redirects to /login; /api/cart 401 `{"error":"unauthorized"}`? → s4-1, s4-2 (new)
Q21. API refusals: POST /api/cart/items unknown sku 404 `unknown_sku`; qty "3"/11 422 `bad_qty`; POST /api/cart/promo empty 422 `empty`? → s1-6/s1-7 bad_qty, s6-1 empty, s6-2 unknown_sku (new); bad_json → report
Q22. Carts are per user: other@example.com sees own cart (Ложка ×2), not buyer's? → s5-1
Q23. SALE10 removed silently when cart emptied (recheck line 37) — no toast? → report (not visible)
Q24. Boundary MINUS5000 exactly 20 000: not reachable with catalog prices (7990, 25000, 45000, 62500) — report? → report (added)
Q25. Menu has link `Корзина`? → s1-1

## Claims / counts
- all totals recomputed with node -e totals(): s1-2 110000, s1-3 100500, s1-5 265500, s2-3 290000, s3-1 140000, s3-2 110000, s3-3 code 115000 (intent 100000), s5-1 30980, s5-4 38970, s5-5 33970, s5-7 22990 — match
- s1-6 had 4 things + two actions → split into s1-6/s1-7
- s5-6 had 4 things (toast, 3 s, no row, Итого) → Итого moved to s5-7 reload
- API answers 422 empty, 404 unknown_sku verified with curl, data.json md5 unchanged
