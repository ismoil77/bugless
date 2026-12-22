# Inventory

## Promises
- P1 Only owner and admins of the team invite; only the owner invites an admin; outsiders get 404 → s2-2, s2-3, s2-4, s2-5, s2-7
- P2 Email and role are validated, email compared without case, duplicates and members refused → s3-1..s3-5
- P3 At most 5 active invites per team, the sixth is refused, a revoked one frees a place → s4-1..s4-4
- P4 201 answer with the fields, invite lives 72 hours → s2-5, s2-6
- P5 List for any member, newest first, status filter, 10 per page, at most 50 → s1-1..s1-6
- P6 Owner and admins revoke; repeat is harmless; accepted cannot be revoked → s4-3, s5-2..s5-6
- P7 The invited person accepts and gets the role of the invite; revoked, expired, used, wrong user are refused → s5-1, s6-1, s6-2, s6-4..s6-9

## POST /api/teams/:id/invites (server.js:36)
- server.js:38 no token, 401 `unauthorized` → check c1
- server.js:32, server.js:40 not in the team, 404 `not_found` → s2-2; missing team → checks
- server.js:41 member, 403 `forbidden` → s2-3
- server.js:43 broken JSON, 400 `bad_json` → checks
- server.js:46 a refusal of checkInvite is returned → s3-1
- invites.js:16 `bad_email` → s3-1; email is trimmed → s2-7
- invites.js:17 `bad_role` → s3-2
- invites.js:18 `only_owner` → s2-4 (admin × admin); owner × admin → s2-5; admin × member → s2-7; owner × member → s4-1
- invites.js:20 `already_member`, case ignored → s3-3
- invites.js:22 `duplicate`, same value → s3-4; other case is let through → s3-5, report: Likely bugs
- invites.js:21 a revoked invite does not block the address → s2-7; an expired one does not count in the limit → s4-1, does not block the address → s4-4; an active one in another team does not block → s4-1
- invites.js:6, invites.js:23 `MAX_PENDING = 5`, `pending.length > MAX_PENDING`, `limit`: 5th → s4-1; 6th → s4-2, report: Likely bugs
- server.js:50 201 and the fields of the view → s2-5; read back → s2-6
- invites.js:7, invites.js:36 `TTL_HOURS = 72` multiplied by 60 * 1000 (minutes) → s2-6, report: Likely bugs
- createdAt in the answer, not named in the task → s2-5, report: Not settled
- server.js:39-42 the data is read before the body is awaited → report: Not handled

## GET /api/teams/:id/invites (server.js:53)
- no token, 404 for outsiders → checks
- member may read → s1-1; owner → s1-4
- server.js:59 `bad_status` → check c38; filter pending → s1-2; revoked → s5-5; accepted → checks
- defaults page 1, limit 10 → s1-4; last page → s1-5; past the end → checks
- server.js:62 `limit < 1`, zero, negative, not a number → checks
- limit above 50 gives 50 → s1-6; exactly 50 → checks
- expired invites are listed as pending → s1-7, report: Not settled
- tokens are shown to every member → report: Not settled

## DELETE /api/teams/:id/invites/:inviteId (server.js:71)
- no token, 404 for outsiders → checks
- server.js:41 (+1 more) member, 403 → s5-2
- server.js:78 missing invite or another team's → checks
- server.js:79 409 `accepted` → s5-6
- server.js:80 pending becomes revoked → s5-3, read back → s5-5; by the owner → s4-3; repeat → s5-4

## POST /api/invites/:token/accept (server.js:88)
- no token → checks
- server.js:78 (+1 more) unknown invite token, 404 → check c59
- server.js:94 `revoked` → s6-1
- server.js:95 `used` → s6-6
- server.js:96 `expired`, `Date.parse(inv.expiresAt) <= Date.now()` → s6-2; the exact edge → report
- server.js:97 `wrong_user` → s5-1; case ignored → s6-7
- server.js:99 becomes a member with the role: member → s6-4, s6-5; admin → s6-7, s6-8 (session already open); status in the list → s6-9
- server.js:99 already in the team: role unchanged, invite accepted → report: Not settled

## Not user-visible
- seed.js: demo invites, used as data by the steps
- lib/app.js decodeURIComponent of the path outside try (old code, reached by the new routes) → report: Not handled
