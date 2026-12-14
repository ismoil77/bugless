# Review: questions (written before reading steps)

Data before steps: order 1 belongs to shop2 (TEA-BLACK x3, total 117000, status new, key `prep-shop2-order`). Products TEA-GREEN 45000, TEA-BLACK 39000, CUP 25000. Next new id = 2.

## Intent
Q1. POST /api/orders with valid items (shop1) -> 201, body {id,total,status:"new"}, total = catalog price * qty in tiyin (server.js:24, orders.js:11-13) ->
Q2. Total computed on server, client-sent price/total ignored (orders.js:11 uses p.price) ->
Q3. GET /api/orders/:id own order -> 200 {id,lines,total,status,createdAt} (server.js:33) ->
Q4. Cancel own order -> 200 {id,status:"cancelled"} (server.js:44), then GET same id shows status cancelled ->
Q5. Same Idempotency-Key repeat -> 200 (not 201), same id, no second order (server.js:15-17) ->
Q6. Idempotency scope per shop: shop1 using shop2's key creates its own order (server.js:16 userId check) ->
Q7. Other shop's order GET -> 404 {"error":"not_found"} (server.js:32) ->
Q8. Other shop's order cancel -> 404 {"error":"not_found"} (server.js:40-41), and the order is still `new` for its owner ->
Q9. Token: no header -> 401 {"error":"unauthorized"} on each endpoint (server.js:9,29,38) ->
Q10. Wrong token -> 401 (lib/app.js tokenUser) ->

## Code branches
Q11. bad JSON -> 400 {"error":"bad_json"} (server.js:11) ->
Q12. empty items / no items -> 422 {"error":"items_required"} (orders.js:4) ->
Q13. 20 items OK, 21 -> 422 {"error":"too_many_items"} (orders.js:5) ->
Q14. unknown sku -> 404 {"error":"unknown_sku","sku":"X"} (orders.js:9) ->
Q15. qty 0 -> bad_qty with sku (orders.js:10) ->
Q16. qty 100 -> bad_qty; qty 99 OK (orders.js:10) ->
Q17. qty fractional / string -> bad_qty (Number.isInteger) ->
Q18. cancel twice -> 409 {"error":"already_cancelled"} (server.js:42) ->
Q19. GET/cancel missing id -> 404 not_found ->
Q20. Order of checks: unknown_sku before bad_qty; idempotency replay before validation (server.js:15-19) ->
Q21. item without sku -> 404 {"error":"unknown_sku"} without sku field (server.js:20 spread) ->
Q22. items: [null] -> 500 Internal error (orders.js:8, crash) -> report

## Numbers
Q23. qty bounds 1..99, items 1..20, body limit 5 MB -> 413 too_large (lib/app.js) ->

## Answers (after reading steps)
Q1 s1-1 (server.js:24, orders.js:11-13; 2*45000+25000=115000, id = max(1)+1 = 2)
Q2 s1-1 price:1 ignored (orders.js:11 p.price)
Q3 s1-3 (server.js:33; line key order orders.js:11)
Q4 s3-1 (server.js:43-44), s3-2 read-back
Q5 s1-2 (server.js:17), s2-7 id 3 proves no extra order
Q6 s4-4 (server.js:16; shop2 has only key prep-shop2-order -> new id 4)
Q7 s4-1 (server.js:32)  Q8 s4-2 (server.js:41), s4-3 owner still sees new/117000
Q9 s5-1 (server.js:9), s5-3 (server.js:38); GET without header only with wrong token s5-2 (server.js:29) - same tokenUser
Q10 s5-2 (lib/app.js tokenUser -> bearerUser null)
Q11 s2-1 (server.js:11; page sends string body raw, bugless server.js:313)
Q12 s2-2 (orders.js:4)  Q13 s2-3 21 items (orders.js:5), s2-7 20 items
Q14 s2-4 (orders.js:9)  Q15 s2-5 (orders.js:10)
Q16 99 OK s2-7; qty 100 missing -> report (step limit 20, same return as qty 0)
Q17 missing -> report (step limit)
Q18 s3-3 (server.js:42)  Q19 same branch as Q7/Q8 (server.js:32, 41)
Q20 unknown before qty s2-4; replay before validation -> report Not settled
Q21 -> report Not settled  Q22 s2-6 + report Likely bug (orders.js:8; caught by lib/app.js try -> 500 Internal error, no save)
Q23 items/qty covered above; 413 -> report Not handled

## Thing counts
s1-1: 201 | body (2)   s1-2: 200 | body (2)
s1-3 (before): 200 | lines list | total | status = 4 -> FIX: status dropped (shown in s1-1/s1-2), now 3
s2-1..s2-5: code | body (+ note) <=3   s2-6: 4xx | not 500 Internal error (2)   s2-7: 201 | body (2; 20*99*25000=49500000, id 3)
s3-1: 2  s3-2: 200 | status | total (3)  s3-3: 2
s4-1: 404 | body | no order data (3)  s4-2: 2  s4-3: 200 | new | 117000 (3)  s4-4: 201 | body (2)
s5-1..s5-3: 2 each
