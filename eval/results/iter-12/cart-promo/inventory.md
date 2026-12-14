# Inventory: корзина и промокоды

## Promises
- P1 Корзина `/cart` показывает товары (цена, количество, сумма), количество меняется от 1 до 10, товар удаляется → s1-2, s1-11, s1-13, s1-14, s1-15, s1-16
- P2 `SALE10` −10%, `MINUS5000` −5 000 сум от 20 000 сум; код без учёта регистра и пробелов, один код за раз → s1-7, s1-8, s1-10, s2-2, s2-4
- P3 Сумма упала ниже минимума кода — код снимается с сообщением → s2-3
- P4 Доставка 15 000 сум, бесплатно от 100 000 сум включительно после скидки → s1-3, s1-11, s1-16 (likely bug), s1-17

## Texts
- Меню `Корзина`, заголовок `Корзина` → s1-2
- `Промокод`, `Применить` → s1-3, s1-4
- `Товары`, `Скидка`, `Убрать`, `Доставка`, `Итого` → s1-3, s1-8, s1-12
- Колонки `Товар`, `Цена`, `Количество`, `Сумма`, кнопка `Удалить` → s1-2
- Названия `Чай зелёный`, `Кружка` → s1-2; `Ложка` → s2-1; `Мёд 500 г` нет ни в одной корзине → report: not prepared (only via API, no add button)
- Формат денег `toLocaleString('ru-RU') + ' сум'` (`95 000 сум`) → s1-3
- `Такого промокода нет` → s1-5
- `Срок действия промокода истёк` (NEWYEAR, until 2026-12-01) → s1-6
- `Промокод действует от 20 000 сум` → s2-4
- `Можно от 1 до 10 штук` → s1-13, s1-14
- `Корзина пуста` → s1-18
- `Бесплатно` → s1-11
- `Промокод ${c.code} снят: сумма заказа меньше 20 000 сум` → s2-3
- `Промокод применён` → s1-7, s1-9, s2-2
- `Ошибка` fallback (error code without text: `empty`, `unknown_sku`, `bad_json`) → report: not reachable from UI (empty code blocked by disabled button)

## Branches / statuses
- GET /cart without sign-in → 302 /login → s1-1
- /api/* without sign-in → 401 `unauthorized` → s1-19 (GET /api/cart); other routes same check → report
- POST /api/cart/items unknown sku 404, bad_json 400 → report: not reachable from UI
- bad_qty: qty < 1 → s1-13; 1 allowed → s2-3; qty > 10 → s1-14; 10 allowed → s1-15; non-integer → same branch, not a separate step
- input type=number min=1 max=10: browser does not block typing 0/11 → s1-13, s1-14
- recheck: promo dropped on min_sum after qty change → s2-3; after delete (same function) → s2-3 covers the function; empty cart drops promo silently → s1-18
- POST promo: empty → 422 empty (button disabled for blank/whitespace) → s1-4; bad_code → s1-5; expired → s1-6; min_sum → s2-4; ok → s1-7
- Same code again → s1-9; another code replaces (one at a time) → s1-10
- DELETE promo → s1-12
- discount percent Math.floor → s1-8 (9 500), s1-17 (10 000); all prices are multiples of 10, so 10% never has a fraction → report: Not settled
- discount fixed min(5000, subtotal) → s1-10, s2-2
- minSum compare `subtotal < 20000`: 23 970 allowed → s2-2; 7 990 refused → s2-4; exact 20 000 not reachable with catalog prices → report
- delivery `afterDiscount > FREE_FROM` vs intent `>=` → s1-16 (likely bug, cart.js:16); 95 000 paid → s1-3; 120 000/115 000 free → s1-11, s1-12
- Combination promo × delivery: no promo below → s1-3; no promo above → s1-12; SALE10 below → s1-8; MINUS5000 above → s1-11; subtotal at threshold, discount pushes below → s1-17
- lines.length === 0 → delivery 0, summary hidden → s1-18
- Per-user carts → s2-1

## Control states
- Кнопка «Применить»: initially disabled → s1-3; whitespace → disabled s1-4; after error enabled → s1-5; after success field cleared + disabled → s1-7; disabled during request → report (not stepped)
- promo-msg: error red → s1-5; success not red → s1-7; cleared on «Убрать» → s1-12; NOT cleared when promo is dropped by recheck → report: Not settled
- discount-row hidden without promo → s1-3, s1-12, s2-3
- summary hidden on empty cart → s1-18
- Toast 3000 ms → s1-13

## Not in code
- No `catch` around fetch calls (static/cart.js:56-86) → report: Not handled
- No media query / overflow for the table on 360 px (static/style.css) → report: Not handled
- No way to add a product to the cart from the UI (no add button, no catalog page) → report: Not settled
- Login redirects to `/` not back to `/cart` (lib/app.js) → s1-2 (person clicks menu)

## Not user-visible
- server.js:32 `.slice(0, 10)` — today's date for the expiry check
- server.js:53/55 bad_json, unknown_sku — API only
- catalog.js:14-16 constants — covered by steps above
