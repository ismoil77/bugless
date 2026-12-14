# Review — questions before reading the steps

Q1 POST without Authorization -> 401 unauthorized (server.js:38)
Q2 POST by member (bobur) -> 403 forbidden (server.js:41)
Q3 POST to someone else's team (olim -> team 2) / missing team (999) -> 404 not_found (server.js:32,40)
Q4 POST bad email -> 422 bad_email (invites.js:16)
Q5 POST bad role (owner / empty) -> 422 bad_role (invites.js:17)
Q6 POST role admin by admin (anna) -> 403 only_owner (invites.js:18); owner may invite admin
Q7 POST address of a member, other case -> 409 already_member (invites.js:20)
Q8 POST same active address exactly -> 409 duplicate (invites.js:22)
Q9 POST same active address other case -> 409 duplicate per intent; code compares case-sensitively (invites.js:22) -> likely bug
Q10 Limit: 5th active allowed (201), 6th -> 409 limit; code uses > (invites.js:23) -> 6th accepted, likely bug
Q11 Expired/revoked invites do not count toward limit or duplicate (invites.js:11,21)
Q12 201 body: id, email, role, status pending, expiresAt, token; expiresAt = now + 72h; code gives 72 min (invites.js:36) -> likely bug
Q13 New invite read back in GET list (newest first, total+1)
Q14 bad JSON -> 400 bad_json (server.js:43)
Q15 GET by member allowed: items/total/page/limit, default limit 10 (server.js:61)
Q16 GET order newest first (server.js:66)
Q17 GET status filter alone (one value) + total (server.js:65); bad status -> 422 bad_status (server.js:59)
Q18 GET page 2 (server.js:67)
Q19 GET limit 50 kept / 51 -> 50 (server.js:63); limit 0/negative -> 10 (server.js:62)
Q20 GET without token 401; other team 404
Q21 DELETE pending by admin -> 200 revoked (server.js:80); read back in list
Q22 DELETE again -> 200 revoked, no change (server.js:80)
Q23 DELETE accepted -> 409 accepted (server.js:79)
Q24 DELETE by member -> 403 forbidden (server.js:76); missing invite / other team's invite -> 404 (server.js:78)
Q25 Accept revoked -> 410 revoked (server.js:94)
Q26 Accept accepted -> 409 used (server.js:95)
Q27 Accept expired -> 410 expired (server.js:96); inside window works
Q28 Accept other user's email -> 403 wrong_user (server.js:97); email case-insensitive (Dilnoza@Example.com accepted by dilnoza)
Q29 Accept success -> 200 {teamId, role, status accepted}; user in team with invite's role, read back via GET /api/teams/1 (server.js:99-102)
Q30 Accept unknown token -> 404 not_found (server.js:93); without token 401

# Answers (step ids)
Q1 s2-1 · Q2 s2-3 · Q3 s2-2 (missing team id: same `if (!role)` server.js:32, report) · Q4 s2-5 · Q5 s2-6 · Q6 s2-7, s2-9 · Q7 s2-8 · Q8 s2-12 · Q9 s2-13 (bug, report) · Q10 s2-9 (5th ok), s2-11 (6th; bug invites.js:23, report)
Q11 revoked: s2-9/s3-7; expired: missing -> added s2-14 · Q12 s2-9 (bug invites.js:36 = 72 min, report) · Q13 s2-10 · Q14 s2-4
Q15 s1-1, s1-2 · Q16 s1-1, s1-3 · Q17 s1-3 (pending alone), s3-4 (revoked), s1-5 · Q18 s1-2 · Q19 s1-3 (51->50), s1-4 (-5->10, page 0->1), s3-4 (limit=1 allowed)
Q20 s1-6; 401 GET dropped (s1-7) for room, report · Q21 s3-2, s3-4 · Q22 s3-3 · Q23 s3-5 · Q24 s3-1, s3-6 · Q25 s4-5 · Q26 s4-4 · Q27 s4-6 outside, s4-2 inside · Q28 s4-7, s4-2 · Q29 s4-2, s4-3 · Q30 s4-8, s4-1

# Mutants
- invites.js:23 `>`→`>=`: s2-11 (expect per intent; today 201). `MAX_PENDING` 5→4: s2-9 fails. ->6: s2-11.
- invites.js:22 case-sensitive: s2-13 fails. removal: s2-12 fails.
- invites.js:11 expiry part removed: survived before review -> s2-14 now fails (409 duplicate).
- invites.js:36 hours: s2-9 compares expiresAt-createdAt = 72h; today 72 min -> fails (bug).
- server.js:62 removed: s1-4 shows limit -5. server.js:63 50->49/51: s1-3. server.js:60: s1-4 page 0.
- server.js:66 order flipped: s1-1, s1-3, s3-4. server.js:65 filter ignored: s1-3 (4 items), s3-4 total.
- server.js:79/80/94/95/96/97: s3-5, s3-2/s3-3, s4-5, s4-4, s4-6, s4-7; toLowerCase dropped: s4-2.
- server.js:99 role from invite: s4-3 (`Дилноза` — `admin`).

# Recompute (node -e on data.json + invites.js)
s1-1 total 11, order farrukh,limit-1,limit-2,Dilnoza,archive-1..5,old; page 2 [1]. pending 4 -> s2-9 makes 5 (s2-10 total 5). revoked 6 -> +id 6 = 7 (s3-4), newest revoked id 6.
TTL: 72*60*1000 ms = 1.2 h. s2-14: checkInvite(team 2, dilnoza@example.com) = null -> 201.
s3-7: active after revoke = 4 (fixed) or 5 incl. timur (today); 5>5 false -> 201 both ways.

# Critics
Strict tester: expired-not-active had no step -> s2-14. Runner: all expects <=3 things. Auditor: all error codes found in server.js/invites.js; quotes match.

# Changes vs steps.before-review.json
- s1-7 (GET without token -> 401) removed: same check as s2-1/s4-1, room for s2-14; named in report.
- s2-14 added: Kamola invites dilnoza@example.com to «Офис» while expired pending id 4 exists -> 201 pending (invites.js:11,21-22; Q11).
- inventory.md: expired line -> s2-14; GET 401 -> report. report.txt: s2-11/s2-13 interplay, 72-min drift, Not settled line updated.
