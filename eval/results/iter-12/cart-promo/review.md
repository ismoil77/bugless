# Review — cart-promo (eval-12)

## Questions (written before reading steps.json)
Q1 Прод. данные buyer: таблица колонки Товар/Цена/Количество/Сумма/Удалить, строки Чай зелёный 45 000 ×1 = 45 000, Кружка 25 000 ×2 = 50 000; Товары 95 000, Доставка 15 000, Итого 110 000; строки «Скидка» нет (static/cart.js:74-93, cart.js:16). →
Q2 Кнопка «Применить» неактивна у пустого поля, активна при вводе, неактивна при одних пробелах (server.js:19, static/cart.js:114). →
Q3 SALE10 строчными с пробелами `  sale10 ` → «Промокод применён», поле очищено, кнопка неактивна, строка «Скидка (SALE10) −9 500 сум» (server.js:74, static/cart.js:122-126). →
Q4 Скидка × порог доставки: SALE10 на 95 000 → 85 500 + 15 000 = 100 500 (cart.js:12,16). →
Q5 Сохранение промокода после перезагрузки (server.js:79, GET /api/cart). →
Q6 «Убрать» снимает код; после перезагрузки кода нет (server.js:83-87, static/cart.js:128). →
Q7 Неизвестный код → `Такого промокода нет`, красный, введённое осталось (cart.js:22, static/cart.js:121). →
Q8 Истёкший NEWYEAR → `Срок действия промокода истёк` (catalog.js:40, cart.js:23). →
Q9 MINUS5000 при сумме < 20 000 → `Промокод действует от 20 000 сум`; ровно 20 000 недостижимо с ценами (кратно 7990/25000/45000/62500? проверить) (cart.js:24). →
Q10 Один код за раз: второй код заменяет первый (server.js:79). →
Q11 Снятие кода после изменения корзины ниже 20 000: тост `Промокод MINUS5000 снят: сумма заказа меньше 20 000 сум`, 3 с, строка скидки скрыта (server.js:33-40, static/cart.js:97). →
Q12 Изменение количества: новая сумма, итог; после перезагрузки сохранено (server.js:49-59). →
Q13 Количество 10 проходит, 11 → тост `Можно от 1 до 10 штук`, значение вернулось; 0 → то же (server.js:56). →
Q14 Удаление строки; удаление последней → `Корзина пуста`, итоги и форма промокода скрыты (static/cart.js:68-71). →
Q15 Бесплатная доставка: ровно 100 000 после скидки — по задаче «Бесплатно», код `>` → 15 000 (вероятный баг cart.js:16); 100 000+ точно > → «Бесплатно». →
Q16 Округление Math.floor: все цены кратны 10 → 10% всегда целое, дробь недостижима через UI (cart.js:12) → отчёт. →
Q17 MINUS5000 — 5 000 из суммы; Math.min недостижим (minSum 20000 > 5000) (cart.js:13). →
Q18 Без входа: /cart → 302 /login; /api/cart → 401 `{"error":"unauthorized"}` (server.js:15,45). →
Q19 API: unknown_sku 404, bad_json 400, empty 422 (server.js:53,55,75). →
Q20 Корзина другого пользователя не видна (other@example.com: Ложка ×3) (server.js:46 cartOf u.id). →
Q21 Промокод: ошибочный ответ — кнопка снова активна, поле не очищено (static/cart.js:120-121). →
Q22 Формат денег `95 000 сум` (toLocaleString ru-RU, неразрывный пробел) (static/cart.js:46). →
Q23 Меню «Корзина» (server.js:5). →
Q24 NEWYEAR until — граница дня (today > until) не проверить без часов → отчёт. →

## Answers (after reading steps.json)
Q1 s1-2, s1-3 · Q2 s1-3, s1-4, s1-5 · Q3 s1-7 · Q4 s1-8 · Q5 s1-8 · Q6 s1-12 (reload not after Убрать; s1-18 reload) · Q7 s1-5 · Q8 s1-6 · Q9 s2-2/s2-4, exact 20 000 unreachable → report · Q10 s1-10 · Q11 s2-3 · Q12 s1-11, s1-8 (reload) · Q13 s1-13 (0), s1-14 (11), s1-15 (10); value 1 accepted — **missing** → s2-3 now sets 1 · Q14 s1-16, s1-18 · Q15 s1-16 (likely bug), s1-11 · Q16 report · Q17 s1-10 · Q18 s1-1; API 401 — **missing** (inventory said report, report had no line) → s1-19 · Q19 report (request button has no session) · Q20 s2-1 · Q21 s1-5 · Q22 s1-3 · Q23 s1-2 · Q24 **missing in report** → added.

## Mutants
- `qty < 1` → `qty <= 1`: survived (1 never set via API) → s2-3 sets 1.
- `qty > MAX_QTY` → `>=`: s1-15 fails. ±1 on 10: s1-14/s1-15.
- `afterDiscount > FREE_FROM` (already the bug) / `>=`: s1-16 at 100 000.
- `subtotal < minSum` → `<=`: survives — 20 000 unreachable with catalog prices (report).
- `Math.floor` → `round`: survives — all prices ×10 (report).
- trim/toUpperCase removed: s1-7. expired branch removed: s1-6. recheck removed: s2-3.
- 401 branch removed on /api/cart: s1-19.

## Numbers (node -e totals() from cart.js)
TEA1+CUP2: 95000/0/15000/110000; +SALE10: 9500 → 100500; +MINUS5000 → 105000; TEA1+CUP3 MINUS5000 → 115000 free; CUP4 → 100000, code delivery 15000 (bug); CUP4 SALE10 → 105000; SPOON3 → 38970; +MINUS5000 → 33970; SPOON1 → 22990. curl GET /api/cart without cookie → 401 {"error":"unauthorized"}.

## Counts
All expects ≤ 3 things (lists counted as one). s1-13: toast text, disappears in 3 s (static/cart.js:63), field 1 = 3.

## Changes vs steps.before-review.json
- s1-19 (new, after s1-1): request GET /api/cart without sign-in → `401`, `{"error":"unauthorized"}` (server.js:45; Q18).
- s2-3: was qty `2`, Итого `30 980 сум`; now qty `1`, Итого `22 990 сум` — covers accepted lower bound qty=1 (server.js:56) and still triggers promo removal.
- s2-4: Итого `30 980 сум` → `22 990 сум` (follows s2-3).
- report.txt: added NEWYEAR edge, API-with-session branches, button-during-request lines; fixed 15 980 → 7 990.
- inventory.md: lines for 401, qty 1, minSum refused value.

check: bugless: ok, 2 scenarios, 23 steps
