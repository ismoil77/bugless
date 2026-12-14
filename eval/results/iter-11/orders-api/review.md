# Review (bugless review-guide)

## Questions (written before reading steps.json)

Intent:
- Q1 POST /api/orders with valid items as shop1 → 201, body {id,total,status:"new"}, total = sum of catalog price*qty in tiyin (server.js:24, orders.js:11-13) → s1-3
- Q2 total computed by the server, not the client: a client-sent `total`/`price` is ignored (orders.js:11 uses p.price) → s1-3 (price: 1 ignored), s3-2 (price 45000 in lines)
- Q3 GET /api/orders/:id of own order → 200 with lines (sku, qty, price, sum), total, status, createdAt (server.js:33) → s3-2, s4-4
- Q4 POST /api/orders/:id/cancel own order → 200 {id,status:"cancelled"} (server.js:44), then GET the same id → status "cancelled" → s3-1, s3-2
- Q5 cancel again → 409 already_cancelled (server.js:42) → s3-3
- Q6 repeat POST with same Idempotency-Key → 200 (not 201), same id/total, no second order (server.js:15-17) → s1-4 (200, id 2); no second order also shown by s2-7 id 3
- Q7 same key, after the order was cancelled: replay returns status "cancelled" (server.js:17 returns prev.status) → report: Not settled
- Q8 idempotency key scoped per user: shop1 using shop2's key `prep-shop2-order` gets a new order, not shop2's order 1 (server.js:16 `o.userId === user.id`) → s4-3 (shop1 key used by shop2; same scoping line)
- Q9 no key → two identical POSTs create two orders (server.js:15 `if (key)` false branch) → s2-7 (no key, new id 3)
- Q10 shop1 GET shop2's order 1 → 404 not_found (server.js:32 second half of ||) → s4-1
- Q11 shop1 cancel shop2's order 1 → 404 not_found (server.js:40-41), then shop2 GET 1 → still "new" → s4-2, s4-4
- Q12 token: no Authorization → 401 unauthorized on each of the 3 routes (server.js:9,29,38) → s1-1 (POST), s3-4 (cancel); GET server.js:29 missing → report (dropped, limit 20)
- Q13 unknown token → 401 (lib/app.js:104 falls back to sessions → null) → missing: shared lib code, same `!user` branch as s1-1; no step

facts.md / code:
- Q14 bad JSON body → 400 bad_json (server.js:11, lib/app.js:50) → s1-2
- Q15 empty body / no items / items [] → 422 items_required (orders.js:4) → s2-1
- Q16 items.length 20 ok / 21 → 422 too_many_items (orders.js:5) → s2-7 (20), s2-6 (21)
- Q17 unknown sku → 404 {"error":"unknown_sku","sku":"X"} (orders.js:9, server.js:20) → s2-2
- Q18 qty 0 → 422 bad_qty with sku (orders.js:10 `< 1`) ; qty 1 accepted → s2-3 (0), s1-3 (TEA-BLACK × 1)
- Q19 qty 99 accepted / 100 → 422 bad_qty (orders.js:10 `> 99`) → s2-7 (99), s2-4 (100)
- Q20 qty fractional (1.5) or string "2" → 422 bad_qty (orders.js:10 Number.isInteger) → s2-5 (1.5)
- Q21 nonexistent own id (e.g. 999) on GET → 404; on cancel → 404 (server.js:32,41 `!o`) → cancel: s4-2; GET nonexistent id missing → report (dropped, limit 20)
- Q22 failed request with a key does not store the key: fixing the body and resending with same key → 201 (server.js:19-21 key saved only on success) — code settles, intent silent → no step (code settles, low risk)
- Q23 order of checks: idempotency replay before validation (server.js:15-19): same key with invalid body → 200 old order — Not settled → report: Not settled
- Q24 order id = max+1 (server.js:21): ids follow prepared order 1 → s1-3 id 2, s2-7 id 3, s4-3 id 4
- Q25 rounding: none; totals are integers in tiyin (orders.js:11) — no rounding question.
- Q26 payload > 5 MB → 413 too_large (lib/app.js:41,116) — shared code, not in diff → Not user-visible (shared framework)

## facts.md trace
- orders.js:5 `> 20` → s2-7/s2-6; orders.js:10 `< 1` → s1-3/s2-3; `> 99` → s2-7/s2-4
- server.js:9 (+2) 401 → s1-1, s3-4; GET (server.js:29) → report (dropped, limit)
- server.js:11 → s1-2; :24 → s1-3; :32 → s4-1 (nonexistent id → report); :41 → s4-2; :42 → s3-3
- orders.js:4 → s2-1; :5 → s2-6; :9 → s2-2; :10 → s2-3, s2-4, s2-5
- server.js:15 → s1-3 (key) / s2-7 (no key); :17 → s1-4; :20 → s2-2..s2-6; routes :7, :27, :36 → s1-3, s3-2, s3-1

## Mutants (one at a time)
- orders.js:5 `>`→`>=`: s2-7 fails (422). `20`→`21`: s2-6 fails (201).
- orders.js:10 `< 1`→`< 2`: s1-3 fails (bad_qty TEA-BLACK). `< 1`→`< 0`: s2-3 fails. `> 99`→`>= 99`: s2-7 fails. `99`→`100`: s2-4 fails. isInteger removed: s2-5 fails.
- orders.js:11 price from body: s1-3 fails (total 114002). sum `+`: s2-7/s1-3 fail.
- server.js:11 removed: s1-2 gets 422 items_required, fails. server.js:9 removed: s1-1 gets 201, fails. :38 removed: s3-4 gets 500, fails.
- server.js:16 `o.userId === user.id` removed: s4-3 gets 200 id 2, fails. :17 replay removed: s1-4 gets 201 id 3, fails.
- server.js:32 `o.userId !== user.id` removed: s4-1 gets 200, fails. `!o` removed: GET nonexistent → 500; no step (dropped, report).
- server.js:40 userId removed: s4-2 gets 200, s4-4 sees cancelled; fail. :42 removed: s3-3 gets 200, fails.
- server.js:20 sku spread removed: s2-2..s2-5 fail.

## Claims against code (step order)
- s1-1 401 server.js:9. s1-2 400 bad_json server.js:11, lib/app.js:50 (page sends string body raw, page.html:830, server.js:343).
- s1-3 id 2 (data.json has order 1 only; s1-1,s1-2 create nothing; server.js:21), total: `node -e priceOrder(...)` → 204000; status new server.js:21.
- s1-4 200 id 2 total 204000 server.js:17.
- s2-1..s2-6: node -e priceOrder on each body → items_required; unknown_sku NO-SUCH; bad_qty CUP ×3; s2-6 21 items → too_many_items.
- s2-7: 20 items, node -e → total 4930000 (99*45000+19*25000); id 3 (orders 1,2 exist; s1-4 replay and s2-1..s2-6 create nothing).
- s2-8: node -e priceOrder({items:[null]}) → TypeError orders.js:8 → lib/app.js:117 500 `Internal error`. Intent-level bug: expect rewritten to not name an invented status.
- s3-1 200 {"id":2,"status":"cancelled"} server.js:44. s3-2 lines sums 90000/39000/75000 (orders.js:11), status cancelled server.js:33. s3-3 409 server.js:42. s3-4 401 server.js:38.
- s4-1 404 server.js:32 (order 1 is userId 2, checked with GET as shop2: `{"id":1,...,"total":50000,"status":"new"}`). s4-2 404 server.js:41. s4-3 201 id 4 (orders 1,2,3), total 39000. s4-4 200 status new total 50000 server.js:33.

## Things per expect
- s3-2 before: 200, lines list, total, status = 4 → now 200, status, lines list = 3 (total already read from storage in s1-4, server.js:17).
- all others: ≤ 3 (s4-1: 404, body, no data; s4-4: 200, status, total).

## Critics
- Strict tester: GET without token (server.js:29) and GET of a nonexistent id (server.js:32 `!o`) have no step; 20 steps are full and no step duplicates a branch (s2-3/s2-4/s2-5 each kill a different clause of orders.js:10). Kept in report.
- Runner: s3-2 had a stray non-list line after the list and 4 things → fixed. s2-8 asked for a `422` the code and intent do not name → fixed.
- Auditor: every quoted body found in server.js/orders.js; `Internal error` in lib/app.js:117. No other contradiction.
- Second pass: nothing new.

## Changes vs steps.before-review.json
- s2-8: was "Ответ `422` с JSON-ошибкой, а не `500` ..." → now "Запрос отклонён с ошибкой в JSON, как другие неверные позиции, а не ответом `500` с текстом `Internal error`". Why: 422 is invented (review-guide §4, likely-bug rule; orders.js:8).
- s3-2: was 200 + lines + `total: 204000` + status (4 things, total line outside the list) → now 200, status, lines list. Why: §5 count; total shown in s1-4.
