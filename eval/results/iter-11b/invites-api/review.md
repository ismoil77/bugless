# Review questions (written before reading steps)

## POST /api/teams/:id/invites
Q1 owner invites member: 201, body {id,email,role,status:'pending',expiresAt,token}, expiresAt = createdAt + 72h ->
Q2 admin invites member: 201 ->
Q3 member invites: 403 forbidden ->
Q4 foreign team (exists, not member): 404 not_found ->
Q5 nonexistent team: 404 not_found ->
Q6 bad email: 422 bad_email ->
Q7 bad role (owner, or anything not admin/member): 422 bad_role ->
Q8 admin invites admin: 403 only_owner ->
Q9 owner invites admin: 201 ->
Q10 email of an existing member in other case: 409 already_member ->
Q11 duplicate active invite in other case: 409 duplicate (code compares case-sensitively, invites.js:22) ->
Q12 duplicate of an expired/revoked invite's address: allowed (isActive) ->
Q13 limit: 5th active ok, 6th -> 409 limit (code uses > 5, invites.js:23) ->
Q14 expired pending invite not counted toward limit ->
Q15 no token: 401 unauthorized ->
Q16 bad JSON: 400 bad_json ->
Q17 created invite read back in GET list ->

## GET list
Q18 member may list: 200, items/total/page/limit ->
Q19 newest first order ->
Q20 status filter alone (one value) with total ->
Q21 bad status: 422 bad_status ->
Q22 default limit 10 ->
Q23 limit 50 exactly / 51 -> 50 ->
Q24 page 2 slice ->
Q25 non-member list: 404 ->

## DELETE
Q26 owner/admin revokes pending: 200 status revoked, read back via GET ->
Q27 repeat revoke: 200, no change ->
Q28 revoke accepted: 409 accepted ->
Q29 member revokes: 403 forbidden ->
Q30 unknown invite / invite of other team: 404 ->

## Accept
Q31 right user accepts: 200 {teamId, role, status:'accepted'}, becomes member with role (read back GET /api/teams/1) ->
Q32 revoked: 410 revoked ->
Q33 expired: 410 expired ->
Q34 accepted: 409 used ->
Q35 wrong email: 403 wrong_user (case-insensitive match) ->
Q36 freshly created invite accepted (role from invite) ->
Q37 unknown token: 404 not_found ->

## Answers (after reading steps; final ids)
Q1 s4-4 (moved from s2-1; 72h claim is a bug, invites.js:36) | Q2 missing -> report (admin passes role check in s3-1, s3-5) | Q3 s1-2 | Q4 s4-1 | Q5 report (same teamFor branch, server.js:31)
Q6 s2-4 | Q7 s2-5 | Q8 s3-1 | Q9 s4-4 | Q10 s2-3 | Q11 s2-2 (bug invites.js:22) | Q12 report-free (not stated by intent)
Q13 was: only 6th with 5 active (old s4-2) -> now s4-4 (5th, 201) + s4-6 (6th, 409; bug invites.js:23)
Q14 was missing: old s4-2 passed even if expired counted -> now s4-4 fails if inv-expired is counted
Q15/Q16 report | Q17 was missing (Lola never read back) -> s4-5
Q18 s1-1 | Q19 s1-1, s4-5 | Q20 s4-5 (status=pending alone, total 6) | Q21 report | Q22 s1-1 | Q23 s4-5 (100->50) | Q24 s1-1 | Q25 report
Q26 s4-2 + read-back s4-5 (owner); admin success revoke -> report | Q27 s4-3 | Q28 s3-5 | Q29 report | Q30 report
Q31 s5-5 + s5-6 | Q32 s5-2 | Q33 s5-1 | Q34 s5-3 | Q35 s5-4, s5-5 (case) | Q36 s5-5 (role admin from invite) | Q37 report

## Recount (step order)
s1-1: team 1 has 15 invites at start; page 2 = positions 11-15: old08..old11, anna (sort createdAt desc) — ok
s4-5: after s4-2 (office5 revoked) and s4-4 (Lola), team 2 status=pending: Lola, office1-4, id4 dilnoza (expired, status still pending) = 6; limit min(100,50)=50 — server.js:57-66
s4-4: active in team 2 = office1-4 (id4 expired, invites.js:11) = 4 -> 201; s4-6: active 5 -> code `5 > 5` false -> 201 (bug), intent 409 limit
s5-6: members Олим owner, Анна admin, Бобур member, Дилноза admin (server.js:98) — ok
s2-2 under the bug creates a pending `Farrukh@Example.com` in team 1; no later step counts team-1 pending, so nothing depends on it
