# Inventory: invites API

## Promises
- P1 Приглашать могут только владелец и админы; админа — только владелец; чужая команда — 404 → s1-1, s1-2, s2-1, s2-4, s2-5
- P2 Проверки адреса и роли, дубли и участники без учёта регистра, не больше 5 активных → s1-4, s1-5, s1-6, s2-2, s2-3
- P3 Приглашение действует 72 часа; список виден любому участнику, новые сверху, по 10, не больше 50 → s1-1, s1-3, s4-2
- P4 Отзыв (повторный — тоже 200, принятое — 409) и принятие со всеми отказами → s3-1…s3-7, s4-1

## Routes
- POST /api/teams/:id/invites (server.js:36) → s1-1, s1-2, s1-4…s1-6, s2-1…s2-5
- GET /api/teams/:id/invites (server.js:53) → s1-3, s4-2
- DELETE /api/teams/:id/invites/:inviteId (server.js:71) → s3-4, s3-5, s3-6
- POST /api/invites/:token/accept (server.js:88) → s3-1, s3-2, s3-3, s3-7, s4-1

## Branches and codes (order of checks in POST: 401, not_found, forbidden, bad_json, bad_email, bad_role, only_owner, already_member, duplicate, limit)
- server.js:38 `if (!user)` 401 `unauthorized` (all 4 routes) → report: dropped, step limit 20
- server.js:32/40 `if (!role)` 404 `not_found` (other team) → s2-5
- server.js:41 `t.role === 'member'` 403 `forbidden` in POST → s2-4; same check in DELETE server.js:76 → report: dropped, step limit
- server.js:43 `body === null` 400 `bad_json` → report: dropped, step limit
- server.js:46 `if (bad)` → s2-1…s2-3
- server.js:50 201 `view(inv)` with id, email, role, status, createdAt, expiresAt, token → s1-1, s1-2
- invites.js:15 email trimmed (`trim()`), case kept → s1-1
- invites.js:16 `bad_email` (EMAIL_RE needs a dot after @) → s2-2
- invites.js:17 `bad_role` (only admin/member) → s2-3
- invites.js:18 `only_owner` admin invites admin → s2-1; owner invites admin allowed → s1-2
- invites.js:20 `already_member` case-insensitive → s1-6
- invites.js:22 `duplicate` compares `i.email === email` exactly: case-sensitive, intent says case-insensitive → s1-5 (likely bug)
- invites.js:21 active = pending and not expired (invites.js:11); expired pending does not block a new invite → s1-1
- invites.js:23 `pending.length > MAX_PENDING` lets a 6th active through, intent says 6th → 409 `limit` → s1-2 (5th allowed), s1-4 (likely bug)
- invites.js:6 `MAX_PENDING = 5` → s1-2, s1-4
- invites.js:7 `TTL_HOURS = 72`, invites.js:36 multiplies hours by 60*1000, i.e. 72 minutes, intent 72 hours → s1-1 (likely bug)
- server.js:59 `bad_status` 422 for unknown status → report: dropped, step limit
- server.js:60 page = max(1, parseInt) default 1 → s1-3; page=2 respected (empty second page) → s4-2
- server.js:61-63 limit default 10, `limit < 1` → 10, cap 50 → s1-3 (10), s4-2 (51 → 50); `limit < 1` → report: dropped (no room)
- server.js:65 status filter → s4-2
- server.js:66 sort by createdAt desc, then id desc → s1-3, s4-2
- server.js:68 `{ items, total, page, limit }`, member may list → s1-3, s4-2
- server.js:78 DELETE `not_found` (invite of another team) → report: dropped, step limit
- server.js:79 DELETE 409 `accepted` → s3-6
- server.js:80 pending → revoked, saved → s3-4, read back by s3-5 and s3-7, counted in s4-2 (total 2)
- server.js:85 already revoked → 200 unchanged → s3-5
- server.js:93 accept `not_found` unknown token → report: dropped, step limit
- server.js:94 `revoked` 410 → s3-7
- server.js:95 `used` 409 → s3-3
- server.js:96 `expired` 410 (`<=` now) → s3-1
- server.js:97 `wrong_user` 403, emails compared lowercased → s4-1 (403), s3-2 (`Dilnoza@Example.com` accepted by dilnoza@example.com)
- server.js:99 joins with the role of the invite; if already a member, role not changed, invite still accepted → s3-2 and s3-4 (admin rights after accept); already-member case → report: Not settled
- server.js:102 200 `{ teamId, role, status }` → s3-2

## Combinations
- inviter role × invited role: owner×admin 201 → s1-2; admin×member 201 → s1-1; admin×admin 403 → s2-1; member×any 403 → s2-4
- duplicate × expiry: expired pending same address → allowed s1-1; active same address other case → s1-5
- accept: status × expiry × email: expired → s3-1, ok → s3-2, accepted → s3-3, revoked → s3-7, other email → s4-1

## Not handled / not settled
- List returns `token` of every invite to any member, including `member` (invites.js:41) → report: Not settled
- Accept of an invite by someone already in the team: status becomes accepted, role unchanged (server.js:99) → report: Not settled
- Revoke of an expired pending invite turns it into revoked (server.js:80) → report: Not settled
- No length limit on email on the server → report: Not handled

## People pass
- ordinary user: accept twice → s3-3; spaces around email → s1-1
- careful tester: limit boundary 5/6 → s1-2/s1-4; limit 51 → s4-2; email case → s1-5, s1-6, s3-2
- other role: member invites → s2-4, foreign owner → s2-5, other user accepts → s4-1

## Not user-visible
- invites.js:34 token from crypto.randomBytes: random value, only shown as returned
