# Review questions (written before reading steps)
Q1 POST /api/orders happy path: 201 `{id,total,status:"new"}`, total = sum price*qty of catalog (server.js:24, orders.js:11-13) → s2-1
Q2 Client-sent price ignored, total from catalog (intent) → s2-1 (price:1 ignored), s2-8
Q3 GET own order: 200 with lines/total/status/createdAt (server.js:33) → s2-8 (fields), s3-1
Q4 Cancel own: 200 `{id,status:"cancelled"}` (server.js:44) and GET re-read shows cancelled → s2-7, s2-8
Q5 Cancel again: 409 already_cancelled (server.js:42) → s2-9
Q6 No/invalid token: 401 unauthorized on POST, GET, cancel (server.js:9 +2) → s1-1, s2-4, s2-6
Q7 Bad JSON: 400 bad_json (server.js:11) → s1-2
Q8 items missing / not array / empty: 422 items_required (orders.js:4) → s1-3 (empty); non-array missing → report (limit 20)
Q9 20 items OK, 21 → 422 too_many_items (orders.js:5) → s3-2 (20), s1-4 (21)
Q10 unknown sku: 404 `{error:"unknown_sku",sku}` (orders.js:9) → s1-5
Q11 qty 1 and 99 ok; 0, 100, fractional, string → 422 bad_qty with sku (orders.js:10) → s2-1 (1, 99), s1-6, s1-7, s1-8
Q12 Same Idempotency-Key repeated exactly: 200 same id, no second order (server.js:15-17) → s2-2
Q13 Idempotency key scoped by user: same key from other shop creates its own order (server.js:16) → s3-2
Q14 Other shop's order: GET 404, cancel 404; status unchanged afterwards (server.js:32, 41) → s2-3, s2-5, s3-1
Q15 Missing id: GET/cancel 404 (same branch) → report (same branch server.js:32/41)
Q16 Null item → 500 (orders.js:8) likely bug → s1-9 + report Likely bugs
Q17 Key used on failed request is not stored; later valid request with same key creates order (server.js:20 before push) → missing → report (limit 20)
Q18 Same key different body returns old order (server.js:17) not settled → report Not settled

# Mutants
- `> 20`→`>= 20`: s3-2 fails; `> 21`: s1-4 fails
- `qty < 1`→`<= 1`: s2-1 (TEA-BLACK ×1) fails; `< 0`: s1-6 fails
- `qty > 99`→`>= 99`: s2-1 (CUP ×99) fails; `> 100`: s1-7 fails
- `Number.isInteger` removed: s1-8 fails
- `!items.length` removed: s1-3 fails (would be 201 total 0)
- `!Array.isArray` removed (`!items || !items.length`): survives — `{"items":"x"}` would give 404 unknown_sku instead of 422; no free step (20/20), in report
- idempotency without `userId`: s3-2 fails; `prev` branch removed: s2-2 fails
- GET `||`→`&&`: s2-3 fails; cancel without userId filter: s2-5 fails, s3-1 fails
- 409 branch removed: s2-9 fails (200)
- each `if (!user)` removed: s1-1 / s2-4 / s2-6

# Recompute (node -e with orders.js priceOrder on data.json products)
- s2-1/s2-2/s2-8: total 2604000, TEA-GREEN price 45000 sum 90000, 3 lines ✓; id 2 (data.json has order 1 only) ✓
- s3-2: 20×CUP = 500000, id 3 ✓; s1-4: too_many_items ✓; s1-6/7/8: bad_qty with sku ✓
- s1-9: throws `Cannot read properties of null (reading 'sku')` → app.js:117 `Internal error` 500 ✓
- live GET /api/orders/1 as shop2: total 39000, status new ✓ (s3-1)

# Claims vs code: all quotes found in server.js / orders.js / lib/app.js:117; each expect ≤ 3 things.

# Changes against steps.before-review.json
- none; steps.json unchanged. `--check`: bugless: ok, 3 scenarios, 20 steps.
