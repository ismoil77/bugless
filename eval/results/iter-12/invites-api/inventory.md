# Inventory: invites API

## Promises
P1 Приглашать могут только owner/admin; админа приглашает только owner; member — 403, чужая/несуществующая команда — 404 → s1-1, s1-2, s1-3, s3-1, s4-1
P2 Email без учёта регистра: повтор — 409 duplicate, участник — 409 already_member; не больше 5 активных → s1-4, s1-5, s4-3, s4-2
P3 Список: любой участник, новые сверху, 10 по умолчанию, не больше 50; отзыв pending→revoked, принятое — 409 → s3-2, s3-3, s2-1, s2-2
P4 Принятие: участник с ролью из приглашения; revoked 410, expired 410, used 409, wrong_user 403; срок 72 часа → s5-1, s5-2, s3-5, s5-4, s5-3, s3-4, s1-1

## Routes
- POST /api/teams/:id/invites (server.js:36) → s1-1
- GET /api/teams/:id/invites (server.js:53) → s3-2
- DELETE /api/teams/:id/invites/:inviteId (server.js:71) → s2-1
- POST /api/invites/:token/accept (server.js:88) → s5-1

## POST invites (check order: 401, 404 team, 403 member, 400 json, bad_email, bad_role, only_owner, already_member, duplicate, limit)
- 401 `unauthorized` (server.js:38) → s6-1
- 404 `not_found` чужая команда (server.js:32,40) → s4-1; несуществующая команда — тот же `if (!role)` → report: dropped (step limit)
- 403 `forbidden` member (server.js:41) → s3-1
- 400 `bad_json` (server.js:43) → report: dropped (step limit)
- 422 `bad_email` (invites.js:16) → report: dropped (step limit)
- 422 `bad_role` (invites.js:17) → report: dropped (step limit)
- 403 `only_owner` admin×admin (invites.js:18) → s1-2; owner×admin 201 → s1-3; admin×member 201 → s1-1
- 409 `already_member`, case-insensitive (invites.js:20) → s1-4
- 409 `duplicate` exact (invites.js:22) → s1-5
- 409 `duplicate` other case: code compares with === → likely bug → s4-3 (moved from s1-6 to team 2 after s4-2, so a stray invite cannot change the team-1 counts in s3-2/s3-3)
- 409 `limit`: pending.length > MAX_PENDING (invites.js:23) allows a sixth; MAX_PENDING = 5 (invites.js:6) → likely bug → s4-2; 5th allowed → report: dropped (prepared 5 active instead)
- expired pending not counted in limit (isActive, invites.js:11) → report: no step (s4-2 refuses with or without counting the expired one under the intended `>=`)
- 201 body view: id,email,role,status,createdAt,expiresAt,token (invites.js:41) → s1-1, s1-3
- TTL_HOURS = 72 (invites.js:7), but TTL_HOURS * 60 * 1000 = 72 minutes (invites.js:36) → likely bug → s1-1
- email trimmed before store (invites.js:31) → report: Not settled (no step)

## GET list
- 401 → same tokenUser check as s6-1 → report: dropped
- 404 non-member → same teamFor as s4-1 → report: dropped
- member may read → s3-2
- 422 `bad_status` (server.js:59) → report: dropped (step limit)
- status filter (server.js:65) → s3-3
- default page 1, limit 10 (server.js:60-61) → s3-2
- `limit < 1` → 10 (server.js:62) → report: dropped
- limit capped at 50 (server.js:63) → s3-3
- sort newest first (server.js:66) → s3-2
- total (server.js:68) → s3-2, s3-3

## DELETE
- 403 member (server.js:76) → report: dropped (step limit)
- 404 invite of other team / missing (server.js:78) → report: dropped
- 409 `accepted` (server.js:79) → s2-2
- pending → revoked (server.js:80) → s2-1, read back s3-2, s3-5
- repeat revoke → 200 unchanged (server.js:80-85) → report: dropped (step limit)

## Accept (order: 404, revoked, used, expired, wrong_user)
- 401 → report: dropped
- 404 `not_found` unknown token (server.js:93) → report: dropped
- 410 `revoked` (server.js:94) → s3-5
- 409 `used` (server.js:95) → s5-3
- 410 `expired`, `<=` (server.js:96) → s5-4
- 403 `wrong_user`, case-insensitive (server.js:97) → s3-4; case-insensitive match → s5-1
- adds member with invite role (server.js:99) → s5-1, read back s5-2
- already a member: invite marked accepted, role not changed (server.js:99) → report: Not settled
- 200 body {teamId, role, status} (server.js:102) → s5-1

## Not handled / not settled
- GET list returns `token` of every invite to any member, incl. `member` (invites.js:41) → report: Not settled
- no `expired` status in filter; expired pending listed as `pending` (server.js:58-65) → report: Not settled

## Not user-visible
- crypto.randomBytes token (invites.js:34): random value, only its presence is checked
- teamFor helper (server.js:27): internal
