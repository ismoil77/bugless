# Review questions (written before reading steps.json)

Prepared data (data.json): Лола (buyer@example.com): TEA 1 (45 000), CUP 4 (100 000), HONEY 1 (62 500) = 207 500; Рустам (other@example.com): SPOON 3 = 23 970.

Q1. Cart table for Лола: columns Товар/Цена/Количество/Сумма/(Удалить), rows with name, price, qty, sum; Товары 207 500, Доставка Бесплатно, Итого 207 500, discount row hidden. -> s1-2, s1-3 (static/cart.js:30-48, cart.js:9-17)
Q2. Рустам sees his own cart (Ложка 3, 23 970), delivery 15 000, total 38 970. -> s5-1
Q3. Not signed in: /cart redirects to /login; /api/cart -> 401 {"error":"unauthorized"}. -> s1-1 (server.js:16), s1-4 added (server.js:39)
Q4. Qty change saved: reload shows the new qty and sums. -> s2-1
Q5. Qty boundary 10 accepted, 11 refused with `Можно от 1 до 10 штук`, value back to old after refusal. -> s2-1 (10), s2-2 (11; server.js:55, static/cart.js:63)
Q6. Qty 0 (lower boundary) refused with the same toast; 1 accepted. -> s2-3 (0); 1 accepted: s5-3 now sets qty 1 (was 2)
Q7. Delete a line: line gone, totals recalc; after reload still gone. -> s4-1
Q8. Delete the last line: `Корзина пуста`, summary (promo form and totals) hidden. -> s5-5 (static/cart.js:23-26)
Q9. SALE10 typed lowercase with spaces (` sale10 `): `Промокод применён`, row `Скидка (SALE10)`, −20 750, total 186 750; input cleared, button disabled. -> s3-2 (SALE10), s3-4 (lowercase+spaces; server.js:74)
Q10. Promo survives reload. -> s3-3
Q11. Unknown code: `Такого промокода нет`, input kept, button enabled, totals unchanged. -> s3-5
Q12. Expired NEWYEAR: `Срок действия промокода истёк`. -> s3-6 (catalog.js NEWYEAR until 2026-12-01, cart.js:23)
Q13. MINUS5000 below 20 000 refused `Промокод действует от 20 000 сум` (Рустам after reducing to 15 980, or prepared). -> s5-4
Q14. One code at a time: applying MINUS5000 over SALE10 replaces it (only MINUS5000, −5 000). -> s3-4
Q15. Auto removal: MINUS5000 applied (23 970), qty change to 2 -> toast `Промокод MINUS5000 снят: сумма заказа меньше 20 000 сум`, discount row hidden; toast disappears after 3 s; after reload no promo. -> s5-3 toast; reload readback added to s5-4
Q16. «Убрать»: discount row hidden, message cleared, total back; after reload no promo. -> s3-7
Q17. Apply button disabled while input empty / only spaces. -> s1-3, s3-1
Q18. Delivery boundary: after discount exactly 100 000 (CUP 4 alone) -> intent free; code `> FREE_FROM` charges 15 000 (bug, cart.js:16). 99 999-side / above side shown. -> s4-2 (bug, report), s4-3 below, s4-4 above
Q19. Delivery computed after discount: e.g. subtotal ≥100 000 but after SALE10 below -> 15 000. -> missing — not reachable without other data (only TEA1+HONEY1 shows it; conflicts with CUP4 boundary) -> report
Q20. MINUS5000 boundary 20 000 exact: unreachable with catalog prices (no combination sums to 20 000) -> report. -> report
Q21. Double-click Apply: button disabled during request. -> no visible difference -> report
Q22. API refusals the page cannot reach: unknown sku 404, qty 2.5/11 422 bad_qty, empty code 422 empty. -> unknown_sku s2-5 added (console); bad_json/empty -> report
Q23. Remove all items while promo applied: promo dropped silently (no toast) — intent says message; not settled. -> report (Не решено)
Q24. `Промокод применён` stays after auto-removal (promo-msg not cleared in after()) — not settled. -> report (Не решено)
Q25. No catch on fetch (network error) -> Not handled. -> report (Не обработано)

## Claims recomputed
Лола 207 500; s2-1 HONEY 10 -> 770 000; SALE10 -77 000 -> 693 000; MINUS5000 -> 765 000; s4-1 -> 725 000; s4-2 CUP4 100 000 (code: delivery 15 000, cart.js:16 `>`; intent free); s4-3 -10 000 + 15 000 = 105 000; s4-4 125 000 -12 500 = 112 500 free.
Рустам 23 970 + 15 000 = 38 970; MINUS5000 33 970; qty 1 -> 7 990 < 20 000 -> removed (server.js:35), 22 990.
## Things per expect (after fixes): all <= 3; s2-5: console line, list of rows (1); s5-4: 2.
