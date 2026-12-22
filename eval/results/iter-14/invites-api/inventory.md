# Inventory

## Promises
- P1 Owner and admins invite, only the owner invites an admin, a member or outsider cannot → s1-1, s2-1, s2-2, s3-2, c5
- P2 Email and role are checked, email ignores case, no duplicates, at most 5 active, valid 72 hours → s1-2, s1-3, s1-4, s1-5, s1-6, s1-7, s5-4, s5-5
- P3 Any member reads the list, newest first, 10 per page, at most 50 → s3-1, s5-1, s5-2, s5-3
- P4 Owner and admins revoke, revoke is repeatable, an accepted invite stays → s2-3, s2-4, s2-7, s5-7
- P5 The invited person joins with the invite's role; revoked, expired, used and foreign invites are refused → s4-2, s4-3, s4-4, s4-5, s4-6, s4-7

## POST /api/teams/:id/invites (server.js:36)
Order of checks: 401, 404, 403 forbidden, 400, bad_email, bad_role, only_owner, already_member, duplicate, limit.
- server.js:38 `unauthorized` → check c1; unknown token → check c32
- server.js:32, 40 `not_found`: another team, missing team → checks c5, c8
- server.js:41 `forbidden` for a member → s3-2; before the body is checked → check c27
- server.js:43 `bad_json` → s1-8
- invites.js:15 trim → check c25; stored without spaces (invites.js:31) → s5-8; not a string → check c23; missing → check c22
- invites.js:16 `bad_email`: no dot → s1-6; no @, a space inside → checks c30, c31
- invites.js:17 `bad_role`: `owner` → s1-7; missing → check c24
- invites.js:18 `only_owner`: admin × admin → s2-2; owner × admin → s1-1; admin × member → s2-1; owner × member → s5-4
- invites.js:20 `already_member`: other case → s1-5; same case → check c26
- invites.js:22 `duplicate`: same → s1-3; other case, code compares with `===` → s1-4, report: Likely bugs
- invites.js:22 a revoked invite does not block a new one → s2-6; an expired one does not → s5-4
- invites.js:6, 23 `limit`: fifth → s5-4; sixth, code has `>` → s5-5, report: Likely bugs
- invites.js:23 a revoke frees a place → s5-8
- invites.js:7, 36 lifetime, code gives 72 minutes → s1-2, report: Likely bugs
- server.js:39-49 store read before the body, saved after it: parallel requests lose invites → s5-6, report: Likely bugs
- server.js:50 201 and the fields → s1-1

## GET /api/teams/:id/invites (server.js:53)
- `unauthorized` → check c2; `not_found` → s4-1, check c6
- a member may read, row values → s3-1
- server.js:59 `bad_status` → check c13; `pending` → s1-2; `revoked` → s2-5; `accepted` → s4-8
- defaults page 1, limit 10 → s5-1; newest first → s3-1, s5-1
- server.js:62 `limit < 1`: 0, -1 → checks c16, c17; 1 → check c18
- server.js:63 50 → check c19; 51 → s5-2
- filter × page → s5-3; past the end → check c14; page=0, -1 → checks c15, c28; empty → check c21
- expired invites stay under `pending` → check c20, report: Not settled
- every member sees `token` → report: Not settled

## DELETE /api/teams/:id/invites/:inviteId (server.js:71)
- `unauthorized` → check c3; another team → check c7; member `forbidden` → s3-3
- server.js:78 `not_found`: missing id, invite of another team → checks c9, c10
- server.js:79 `accepted` → s2-7
- server.js:80 pending: admin → s2-3, owner → s5-7; again → s2-4; read back → s2-5

## POST /api/invites/:token/accept (server.js:88)
Order of checks: 401, 404, revoked, used, expired, wrong_user.
- `unauthorized` → check c4; server.js:93 `not_found` → check c11
- server.js:94 `revoked` → s4-3; server.js:95 `used` → s4-7, check c12
- server.js:96 `expired` → s4-4, before `wrong_user` → check c29; server.js:97 `wrong_user` → s4-2
- success, email in other case → s4-5; read back → s4-6, s4-8; the same token gains access → s4-1, s4-6
- server.js:99 already a member: the role stays, the answer names the invite's role → report: Not settled
- a malformed `%` in the token address → report: Not handled

## Not user-visible
- invites.js:16 no length limit on email → report: Not handled
- facts.md has no `uses` and no `removed` lines; GET /api/teams/:id shows new members → s4-6
