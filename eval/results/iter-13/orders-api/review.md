# Review — eval-13 orders API

## 2. Questions (written before reading steps.json)
Q1 POST /api/orders with valid items by shop1 -> 201, body {id,total,status:"new"}; total = sum(price*qty) from catalog in tiyin (server.js:24, orders.js:11-13). Multi-line order so the sum is visible.
Q2 GET own order -> 200 with lines (sku, qty, price, sum), total, status "new", createdAt (server.js:33).
Q3 Client-sent price/total ignored: server uses catalog price (orders.js:11) — send an extra `price`/`total` field.
Q4 Idempotency-Key repeated exactly -> 200 (not 201), same id/total/status, no second order (server.js:15-17). Then GET next id -> 404 / count unchanged.
Q5 Same Idempotency-Key used by another shop -> new order (key scoped to userId, server.js:16). Prepared shop2 order has key prep-shop2.
Q6 Without Idempotency-Key, repeat -> new order with next id (server.js:15 false branch).
Q7 No Authorization -> 401 {"error":"unauthorized"} on each of 3 routes (server.js:9,29,38). Bad token -> 401.
Q8 Invalid JSON -> 400 {"error":"bad_json"} (server.js:11).
Q9 Empty items [] / missing items -> 422 items_required (orders.js:4); items not an array.
Q10 20 items -> 201; 21 items -> 422 too_many_items (orders.js:5).
Q11 Unknown sku -> 404 {"error":"unknown_sku","sku":"X"} (orders.js:9, server.js:20).
Q12 qty 1 ok, 0 -> 422 bad_qty with sku; 99 ok, 100 -> bad_qty; fractional 1.5 / string "2" -> bad_qty (orders.js:10).
Q13 GET other shop's order -> 404 not_found (server.js:32); GET missing id -> 404.
Q14 Cancel own order -> 200 {id,status:"cancelled"} (server.js:44); GET afterwards shows status cancelled.
Q15 Cancel again -> 409 already_cancelled (server.js:42).
Q16 Cancel other shop's order -> 404 not_found and order stays "new" for its owner (server.js:40-41).
Q17 Cancel missing id -> 404.
Q18 Idempotent replay after cancel returns status "cancelled" (server.js:17 returns prev.status).
Q19 Item that is not an object (items:[null]) -> it.sku throws -> 500 (orders.js:8) — report.
Q20 Duplicate sku lines accepted as separate lines (orders.js:7-11) — report/step.

## 3. Answers (after reading steps.json)
Q1 s1-1 · Q2 s1-2 (createdAt was missing, added) · Q3 s1-1 · Q4 s2-1 (+ ids in s2-3/s2-5 shift if a 2nd order were made) · Q5 s2-3 · Q6 s1-3 · Q7 s3-1..s3-3, s4-3, s5-4 · Q8 s3-4 · Q9 s2-4, s3-5 · Q10 s3-6, s3-7 · Q11 s3-8, s3-9 · Q12 s2-5 (1), s3-10 (0), s3-11 (99), s3-12 (100), s3-13, s3-14 · Q13 s4-1, s4-2 · Q14 s5-1, s5-2 · Q15 s5-3 · Q16 s4-4, s4-5 · Q17 same line server.js:41 as s4-4 (duplicate branch, no step) · Q18 s5-5 · Q19 s3-15 + report Likely bugs · Q20 report Not handled.
Mutants: `>20`→`>=20` s3-6; `<1`→`<=1` s2-5; `>99`→`>=99` s3-11; sku check after qty s3-8; client price used s1-1; key not scoped to user s2-3; replay 201 s2-1; GET/cancel without owner check s4-1/s4-4+s4-5. None survives.

## 4. Recompute
node -e priceOrder(...): s1-1 total 165000 (90000+75000); 20×CUP 500000; 21 → too_many_items; CUP×99 2475000; CUP×1 25000; {qty:1} → sku undefined (omitted in body); TEA-WHITE qty 0 → unknown_sku; [null] throws "Cannot read properties of null" → lib/app.js:117 `Internal error` 500.
Ids in order: prepared 1 (shop2); s1-1 2; s1-3 3; s2-3 4 (shop2); s2-5 5; s3-6 6; s3-11 7. All error steps create nothing. GET /api/orders/1 (shop2) live: status new, total 39000.

## 5. Counts
s1-2 was 4 things (code, status, total, lines) → now code + one body field list = 2. All other steps ≤ 3.

## Changes against steps.before-review.json
- s1-2: was "Код 200, статус new, total 165000, строки: …" (4 things, no createdAt) → now code + field list incl. `createdAt` ISO date (server.js:33, Q2, counting rule).
- s3-15: was "Код `422` с ошибкой проверки в JSON; не 500 …" → now "Запрос отклонён ошибкой проверки в JSON; не `500` с текстом `Internal error`" (422 is invented: neither intent nor code names a status for this case).
