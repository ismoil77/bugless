# Review of eval-11 (invites-api, mode api, <= 20 steps)

## Questions (written before reading steps.json)
Q1 POST by owner (tok-olim) team 1, valid member email -> 201, body {id,email,role,status:'pending',expiresAt,token} (server.js:50, invites.js:41) ->
Q2 201 expiresAt = now + 72 hours (intent); code adds 72 minutes (invites.js:36, TTL_HOURS*60*1000) - likely bug ->
Q3 POST by admin (tok-anna) role member -> 201 (admin may invite) ->
Q4 POST by admin role admin -> 403 only_owner (invites.js:18) ->
Q5 POST by owner role admin -> 201 (owner may invite admin; other side of invites.js:18) ->
Q6 POST by member (tok-bobur) -> 403 forbidden (server.js:41) ->
Q7 POST to team of another (tok-dilnoza team 1, or tok-olim team 2) -> 404 not_found (server.js:32) ; nonexistent team 999 -> 404 ->
Q8 POST without token -> 401 unauthorized (server.js:38) ->
Q9 POST invalid JSON -> 400 bad_json (server.js:43) ->
Q10 bad email -> 422 bad_email (invites.js:16) ->
Q11 bad role (owner / missing) -> 422 bad_role (invites.js:17) ->
Q12 already member, other case (BOBUR@Example.com) -> 409 already_member (invites.js:20) ->
Q13 duplicate active invite with other case (SARDOR@example.com) -> 409 duplicate per intent; code is case-sensitive (invites.js:22) - likely bug ->
Q14 duplicate exact same email -> 409 duplicate ->
Q15 re-invite address whose invite expired (rustam) -> 201 (isActive, invites.js:11) ->
Q16 limit: 5th active allowed, 6th -> 409 limit; code `>` lets 6th through (invites.js:23) - likely bug; expired/revoked not counted ->
Q17 GET list: member (tok-bobur) can read -> 200, items newest first, total, page 1, limit 10 (server.js:53-68) ->
Q18 GET status filter alone (e.g. revoked) -> only those, total ->
Q19 GET status=bad -> 422 bad_status (server.js:59) ->
Q20 GET limit=51 -> limit 50; limit=50 -> 50 (server.js:63); limit<1 -> 10 (server.js:62) ->
Q21 GET page 2 with small limit -> correct slice ->
Q22 GET outsider -> 404 ->
Q23 DELETE pending by admin -> 200 status revoked, then read back via GET ->
Q24 DELETE again -> 200, still revoked (server.js:80) ->
Q25 DELETE accepted -> 409 accepted (server.js:79) ->
Q26 DELETE by member -> 403 forbidden (server.js:76) ->
Q27 DELETE nonexistent id / other team's id -> 404 not_found (server.js:78) ->
Q28 accept own token -> 200 {teamId, role, status:'accepted'}, member appears in team with role (GET /api/teams/1) ->
Q29 accept revoked -> 410 revoked ->
Q30 accept expired -> 410 expired (server.js:96) ->
Q31 accept used -> 409 used ->
Q32 accept other email -> 403 wrong_user; email compare case-insensitive (Dilnoza@Example.com accepted by dilnoza@) ->
Q33 accept unknown token -> 404 not_found (server.js:93) ->
Q34 role from invite (admin) applied in team; new admin's rights in effect ->
Q35 Body includes createdAt not in intent; GET list exposes tokens to members (security) -> report

## Answers (after reading steps.json)
Q1 s1-1 (201, email, expiresAt), s1-2 (role, status); id/token not named (shape only)
Q2 s1-1 (likely bug, invites.js:36: 72 min)
Q3 s1-1  Q4 s2-1  Q5 s1-2  Q6 s2-4  Q7 s2-5 (nonexistent team: same line server.js:31-32)
Q8 report (dropped, step limit)  Q9 report  Q10 s2-2  Q11 s2-3  Q12 s1-6
Q13 s1-5 (likely bug invites.js:22; today answers limit after s1-4 bug, still fails)  Q14 same branch as Q13
Q15 s1-1  Q16 s1-2 (5th) / s1-4 (6th, likely bug invites.js:23)
Q17 s1-3  Q18 s4-2  Q19 report  Q20 s4-2 (51 -> 50); limit<1 report
Q21 missing -> fixed: s4-2 now page=2 (page ignored mutant survived every step before)
Q22 shares teamFor with s2-5  Q23 s3-4, read back s3-5/s3-7  Q24 s3-5  Q25 s3-6
Q26 report (dropped)  Q27 report  Q28 s3-2 (+ rights shown by s3-4)  Q29 s3-7  Q30 s3-1  Q31 s3-3
Q32 s4-1 / s3-2  Q33 report  Q34 s3-4  Q35 report (Not settled)

## Recomputed (node -e with checkInvite/newInvite and the list sort from server.js:64-67 on an in-memory copy of data.json)
s1-1 201 id 8 email trimmed, expiresAt-createdAt = 1.2 h (bug; intent 72 h)
s1-2 201 id 9; s1-3 total 8, order 9,8,6,3,5,2,7,1 (matches); s1-4 code 201 id 10 (bug); s1-5 code 409 limit (bug)
s1-6 already_member; s2-1 only_owner; s2-2 bad_email; s2-3 bad_role
s4-2 revoked: total 2; page 1 limit 50 -> [6,2]; page 2 limit 50 -> []

## Claims vs code
All quoted error bodies found in server.js:38-97 / invites.js:16-23. Order of accept checks (revoked, used, expired, wrong_user) server.js:94-97 makes s3-7 revoked even for wrong user: correct.

## Mutants
page ignored -> survived (fixed in s4-2); TTL -> s1-1; `>`/`>=` -> s1-4; duplicate case -> s1-5; already_member case -> s1-6; only_owner removed -> s2-1; forbidden removed -> s2-4; status filter ignored -> s4-2 total; cap removed -> s4-2 limit; revoke not saved -> s3-5; role not taken from invite -> s3-4; lowercase compare removed -> s3-2; `<=` -> `<` in expiry: survives (ms edge, not reachable by hand).

## Critics
Strict tester: page param (fixed); DELETE by member 403 and other 404s dropped for the 20-step limit (already in report).
Runner: s3-5 did not say whose token (fixed). All expects <= 3 things.
Auditor: GET ?status=pending returns expired pending invites as `pending` (id 7 in s1-3) -> report Not settled.

## Changes against steps.before-review.json
- s4-2: was `?status=revoked&limit=51`, expect total 2, limit 50, items sardor/old; now `?status=revoked&limit=51&page=2`, expect total 2, page 2, limit 50, items [] (server.js:60,67; Q21 page never exercised). Read-back of the revoke stays in s3-5/s3-7 and in total 2.
- s3-5: do "Отзовите то же приглашение id 6 ещё раз" -> "Как Дилноза отзовите ..." (request uses tok-dilnoza).
