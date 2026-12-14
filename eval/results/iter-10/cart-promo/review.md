# Review questions (written before reading steps)

Q1 /cart without sign-in redirects to /login (server.js:14)
Q2 buyer: cart table columns Товар/Цена/Количество/Сумма/Удалить and rows TEA 1, CUP 2, SPOON 2 with prices and sums
Q3 buyer: totals Товары 110 980, no discount row, Доставка Бесплатно, Итого 110 980
Q4 «Применить» disabled when empty and when only spaces; enabled with text (static/cart.js:76)
Q5 ` sale10 ` (case + edge spaces) applied: `Промокод применён`, field cleared, button disabled again
Q6 SALE10: Скидка (SALE10) −11 098; after discount 99 882 < 100 000 -> delivery 15 000, Итого 114 882
Q7 rounding Math.floor with fractional 10%: impossible, all prices multiples of 10 -> report
Q8 promo kept after reload
Q9 one code at a time: MINUS5000 over SALE10 replaces it (−5 000, Итого 105 980, Бесплатно)
Q10 unknown code: `Такого промокода нет`, field keeps text, current promo kept
Q11 expired NEWYEAR: `Срок действия промокода истёк`
Q12 MINUS5000 with subtotal < 20 000: `Промокод действует от 20 000 сум`
Q13 boundary 20 000 exactly: not reachable with catalog prices -> report
Q14 qty change updates sum and totals, persisted after reload
Q15 qty 10 accepted; 11 refused with toast `Можно от 1 до 10 штук`, value back; 0 refused
Q16 remove item: row gone, totals recomputed
Q17 cart change below 20 000 with MINUS5000: toast `Промокод MINUS5000 снят: сумма заказа меньше 20 000 сум`, discount row gone, not back after reload
Q18 toast disappears after 3 s
Q19 «Убрать»: discount row hidden, message cleared, totals back, persists after reload
Q20 remove last item: `Корзина пуста`, summary hidden
Q21 free delivery inclusive at exactly 100 000 (Рустам, CUP 4): code charges 15 000 (cart.js:16 `>`) -> likely bug
Q22 each user sees only own cart (Рустам: only Кружка 4)
Q23 API refusals: 401 unauthorized, 422 bad_qty, 404 unknown_sku, 422 empty
Q24 double submit of promo: button disabled during request
Q25 not handled: no catch on fetch, no confirmation on delete, `empty` -> `Ошибка` unreachable from UI

## Answers
Q1 s4-1 (server.js:15) | Q2 s1-1 | Q3 s1-2 | Q4 s2-1 (static/cart.js:76) | Q5 s2-3 (server.js:73, static/cart.js:86-89)
Q6 s2-4 (cart.js:12,16) | Q7 report | Q8 s2-5 | Q9 s2-6 | Q10 s2-1, s2-2 | Q11 s2-2 (catalog.js:13, cart.js:24)
Q12 s3-5 | Q13 report | Q14 s3-2 + s3-6 (reload added) | Q15 s3-1, s3-2 | Q16 s3-3 | Q17 s3-4, s3-5
Q18 s3-4 | Q19 s2-7 | Q20 s4-5, s4-6 | Q21 s4-3 (likely bug cart.js:16) | Q22 s4-2
Q23 401 s4-7 (added), unknown_sku s4-8 (added), empty s4-9 (added), bad_qty s3-1 | Q24 no step: indistinguishable on local stand | Q25 report
All numbers recomputed with node (cart.js totals): 110980/114882/105980/305980/260980/30980/33970/115000/110000 - match.
