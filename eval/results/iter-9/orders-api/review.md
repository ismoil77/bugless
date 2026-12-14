# Review: questions (written before reading steps.json)

## Intent
Q1. POST /api/orders with valid items as shop1 -> 201, body {id,total,status:"new"}, total = sum of catalog prices*qty in tiyin (server.js:24, orders.js:11-13) -> s1-1
Q2. Price sent by client is ignored: total from catalog (orders.js:11) -> s1-1 (`total: 100` ignored)
Q3. The created order read back by GET /api/orders/:id as owner: 200, lines (sku, qty, price, sum), total, status new (server.js:33) -> s3-5 (after cancel), s4-2
Q4. Repeat with the same Idempotency-Key -> no second order: 200 (not 201), same id and total (server.js:15-18) -> s1-2
Q5. After the repeat, no extra order exists (next order id is +1 only from the first, or GET of id+1 is 404) -> s1-3 (id 3)
Q6. Idempotency-Key is per shop: shop1 using shop2's key `prep-shop2-order` gets a new order, not shop2's (server.js:16) -> s4-1 (key shop1-order-1 used by shop2 -> id 4)
Q7. Repeat with the same key but a different body returns the old order (code settles, intent silent -> Not settled) -> report: Не решено
Q8. Foreign order GET: shop1 GET of shop2's order 1 -> 404 {"error":"not_found"} (server.js:32) -> s3-1
Q9. Foreign order cancel: shop1 cancel of order 1 -> 404 not_found (server.js:40-41), and then shop2 GET order 1 still status "new" -> s3-2 + s4-2
Q10. Own cancel: 200 {id, status:"cancelled"} (server.js:44) -> s3-4
Q11. Cancel read back: GET of the same id -> status "cancelled" (server.js:33) -> s3-5
Q12. Cancel twice: 409 {"error":"already_cancelled"} (server.js:42) -> s3-6

## Code branches
Q13. No Authorization / wrong token -> 401 {"error":"unauthorized"} on POST (server.js:9); also GET/cancel (server.js:29,38) -> s2-1, s3-3; GET -> report
Q14. Invalid JSON -> 400 {"error":"bad_json"} (server.js:11, lib/app.js:50) -> s2-2
Q15. Missing / empty items -> 422 {"error":"items_required"} (orders.js:4) -> s2-3
Q16. 20 items ok / 21 items -> 422 {"error":"too_many_items"} (orders.js:5) -> s1-3 (20), s2-4 (21)
Q17. Unknown sku -> 404 {"error":"unknown_sku","sku":"X"} (orders.js:9, server.js:20) -> s2-5
Q18. qty boundaries: 1 and 99 accepted, 0 and 100 -> 422 {"error":"bad_qty","sku":...} (orders.js:10) -> s1-3 (99), s2-6 (0), s2-7 (100); 1 in s1-1
Q19. qty fractional (1.5) or string ("2") -> 422 bad_qty (Number.isInteger) -> s2-8 (1.5); "2" -> report
Q20. Order of checks: unknown sku is reported before a bad qty (orders.js:9 vs 10) -> missing -> fixed: s2-5 now TEA-WHITE x 0
Q21. Missing id / non-numeric id on GET -> 404 not_found (server.js:32) -> missing -> report (no room in 20)
Q22. Missing id on cancel -> 404 not_found (server.js:41) -> s3-2 (same find, foreign)
Q23. GET response does not leak userId / idempotencyKey (server.js:33) -> not checked, minor

## Claims vs code (step order, data: order 1 of shop2)
s1-1 201 id 2 total 115000 = 2*45000+25000: server.js:21,24, orders.js:11-13 ok
s1-2 200 same body: server.js:17 ok
s1-3 20 items x CUP 99 = 49500000, id 3: orders.js:5,10 ok
s2-1..s2-8 codes/bodies: server.js:9,11,20; orders.js:4,5,9,10 ok (priceOrder recomputed with node -e)
s2-9 was "422 с JSON-ошибкой как у других": 422 is a guess (intent silent) -> now only "4xx instead of 500 Internal error"; lib/app.js:117
s3-1..s3-6: server.js:32,41,38,44,33,42 ok; s4-1 id 4 (orders 1-3 exist) ok; s4-2 order 1 still new ok
Counts: every expect <= 3 things.
