# Review: questions written before reading the steps

## Intent
Q1. POST /api/orders with valid items as shop1 -> 201, body {id,total,status:"new"}, total computed from catalog prices (tiyin) — the intent's main example. ->
Q2. Total is computed on the server: a client-sent `price`/`total` in the body is ignored. ->
Q3. GET /api/orders/:id of own order -> 200 with lines (sku, qty, price, sum), total, status, createdAt (read-back of the created order). ->
Q4. Repeat with same Idempotency-Key -> 200 (not 201), same id, no second order (read back: next new order id is only +1). ->
Q5. Idempotency-Key scoped per shop: shop2 with the same key gets its own new order (201). ->
Q6. Other shop GET of shop1's order -> 404 `{"error":"not_found"}`. ->
Q7. Other shop cancel of shop1's order -> 404 not_found, and the order stays `new` (read back by owner). ->
Q8. Cancel own order -> 200 `{id,status:"cancelled"}`, then GET shows `cancelled`. ->
Q9. Cancel again -> 409 `{"error":"already_cancelled"}`. ->

## Code branches
Q10. No/invalid token -> 401 `{"error":"unauthorized"}` (POST; GET and cancel each have their own check). ->
Q11. Invalid JSON -> 400 `{"error":"bad_json"}`. ->
Q12. Empty/missing items -> 422 `{"error":"items_required"}`. ->
Q13. 20 items accepted, 21 -> 422 `{"error":"too_many_items"}` (boundary both sides). ->
Q14. Unknown sku -> 404 `{"error":"unknown_sku","sku":"..."}`. ->
Q15. qty 0 -> 422 bad_qty with sku; qty 99 ok; qty 100 -> bad_qty; fractional (1.5) / string "2" -> bad_qty. ->
Q16. Nonexistent id GET -> 404 not_found (not 500). ->
Q17. Idempotency replay happens before validation: same key with a different/invalid body returns the earlier order (code settles, intent silent -> Not settled). ->
Q18. items: [null] -> TypeError -> 500 `Internal error` (crash on input; Likely bug / not handled). ->
Q19. No rounding: price*qty integers, no fractional case exists (rounding question not applicable). ->
Q20. Every number in expects recomputed from empty orders + earlier steps (order ids). ->

## Answers (after reading the steps; ids after the fix)
Q1 s1-1 (server.js:21-23, orders.js:11-13; 2*45000+3*25000=165000, id 1 on empty orders)
Q2 s1-1 (price 1 in the item ignored, orders.js:11 uses p.price)
Q3 s5-4 (was s1-3: 4 things, and no read-back after shop2's cancel attempt) (server.js:32)
Q4 s1-2 (server.js:15-17); no second order: s5-3 gets id 2
Q5 s5-3 (server.js:16 userId filter)
Q6 s5-1 (server.js:31)
Q7 s5-2 + s5-4 — was missing: s5-2 tried order 2 and nothing read it back; now shop2 cancels order 1 while `new`, owner GET shows `new` (server.js:40)
Q8 s4-1, s4-2 (server.js:43-44); s4-2 trimmed from 4 things to 3
Q9 s4-3 (server.js:42)
Q10 POST s2-1 (server.js:9), cancel s4-4 (server.js:37), GET -> report (limit 20)
Q11 s2-2 (server.js:11, lib/app.js json)
Q12 s2-3 (orders.js:4)
Q13 s2-4 (21, orders.js:5), s3-1 (20)
Q14 s2-5 (orders.js:9)
Q15 s2-6 (0), s2-7 (100), s2-8 (1.5), s3-1 (99); "2" -> report (same isInteger)
Q16 report (same return as s5-1)
Q17 report Not settled
Q18 s2-9 (orders.js:8 TypeError -> lib/app.js 500 `Internal error`); expect rewritten: no invented 4xx code
Q19 n/a, integer arithmetic only
Q20 ids recomputed: order 1 (s1-1), 2 shop2 (s5-3), 3 boundary (s3-1); s2 steps create nothing (s2-9 throws before save)

## Things per expect (after fix)
s1-1: 201; body (incl. price ignored) = 2
s1-2: 200; same body = 2
s5-1: 404; body = 2
s5-2: 404; body = 2
s5-3: 201; body = 2
s5-4: 200; status new; lines list = 3
s2-1..s2-8: status; body = 2 each
s2-9: refused as item error; no 500 Internal error = 2
s3-1: 201; body = 2
s4-1: 200; body = 2
s4-2: 200; status cancelled; total 165000 = 3
s4-3, s4-4: status; body = 2
