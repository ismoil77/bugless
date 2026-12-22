# Review questions (written from the intent, the code and facts.md, before reading the steps)

Format: question — source → answer (step id, check, report line or `missing`; empty for now).
[BUG?] = the code differs from the intent; the step must expect the intent.

## POST /api/teams/:id/invites — rights
- Without a token: 401 `unauthorized`, nothing created? — server.js:36-38 → c1
- With an unknown token: 401 `unauthorized`? — lib/app.js:99-105, server.js:38 → c32
- Owner (tok-olim) invites a `member`: 201? — intent; server.js:50 → s5-4, s5-8
- Owner invites an `admin`: 201 with `role: admin`? — intent; invites.js:18 (condition false) → s1-1
- Admin (tok-anna) invites a `member`: 201? — intent; server.js:41 (condition false) → s2-1
- Admin invites an `admin`: 403 `only_owner`? — intent; invites.js:18 → s2-2
- Member (tok-bobur) invites anyone: 403 `forbidden`? — intent; server.js:41 → s3-2, c27
- Someone else's team (tok-olim to team 2, or tok-dilnoza to team 1): 404 `not_found`, not 403? — intent; server.js:32,40 → c5, s4-1
- A team that does not exist (999): 404 `not_found`? — intent; server.js:30-32 → c8

## POST — body and validation
- 201 body has `id, email, role, status: "pending", expiresAt, token` with the values sent (the code also adds `createdAt`)? — intent; invites.js:41, server.js:50 → s1-1 (fields), s1-2 (expiresAt); extra createdAt: report, Not settled
- [BUG?] `expiresAt` is 72 hours after creation? Code multiplies by 60*1000, so it is 72 minutes (1.2 h) — intent; invites.js:7,36 → s1-2, report: Likely bugs
- Broken JSON: 400 `bad_json`? — server.js:43 → s1-8
- Empty body, or no `email`: 422 `bad_email`? — lib/app.js:49, invites.js:15-16 → c22
- Malformed email (no `@`, no dot in the domain, a space inside): 422 `bad_email`? — intent; invites.js:8,16 → s1-6 (no dot), c30 (no @, was missing), c31 (space, was missing)
- Spaces around a good email are trimmed and it is stored without them? — invites.js:15,31 → c25 (compare); storing was missing: s5-8
- Role `owner`: 422 `bad_role`? — intent; invites.js:4,17 → s1-7
- Missing or unknown role: 422 `bad_role`? — invites.js:17 → c24 (missing), s1-7 (unknown value)
- After a refusal the list `total` has not grown (nothing saved)? — server.js:46 → c14 (total 60 after c5) and s5-1 (total 60 after s1-s4)

## POST — already member, duplicate, limit
- Email of a current member: 409 `already_member`? — intent; invites.js:20 → c26
- The same member email in another letter case (`ANNA@Example.com`): 409 `already_member`? — intent; invites.js:20 → s1-5
- The same email sent again exactly, invite active (farrukh@example.com): 409 `duplicate`? — intent; invites.js:22 → s1-3
- [BUG?] The same active email in another letter case (`Farrukh@Example.com`): 409 `duplicate`? Code compares with `===` and answers 201 — intent; invites.js:22 → s1-4, report: Likely bugs
- After the invite is revoked, the same email can be invited again: 201 (only an active one is a duplicate)? — intent "активное"; invites.js:11,21 → s2-6
- An email whose invite is expired can be invited again: 201 (tok-kamola, team 2, dilnoza@example.com)? — intent; invites.js:11,21-22, seed.js invite 4 → s5-4
- An active invite in one team does not block the same email in another team? — invites.js:21 `i.teamId === team.id` → s1-1, s2-1 (team 2 already has 4 active; mutant without teamId fails both)
- The 5th active invite is created: 201 (limit value itself)? Team 1 starts with 1 active (farrukh) — intent; invites.js:6,23 → s5-4
- [BUG?] The 6th active invite: 409 `limit`? Code uses `>` and creates it; it refuses only the 7th — intent; invites.js:23 → s5-5, report: Likely bugs
- Expired, revoked and accepted invites do not count towards the 5? — intent; invites.js:11,21 → s5-4 (55 revoked, 1 expired in the team)
- Revoking one of 5 active invites frees a place: the next invite is 201? — intent; invites.js:21-23 → was missing: s5-8
- The limit is per team: with team 1 full, team 2 can still invite? — intent "в команде"; invites.js:21 → s1-1, s2-1 (same line and mutant as above)

## GET /api/teams/:id/invites
- Without a token: 401 `unauthorized`? — server.js:53-55 → c2
- Not in the team / team does not exist: 404 `not_found`? — server.js:56-57 → s4-1, c6
- Owner, admin and `member` (tok-bobur) all get 200 and the same list? — intent; no role check in server.js:53-69 → s3-1, s1-2, s2-5, s5-1
- Which rows and values does a member see (id, email, role, status, createdAt, expiresAt, token)? The invite tokens are visible to a plain member: name it in the report — invites.js:41, server.js:67 → s3-1 (email, role, status); token visible: report, Not settled
- No parameters: `page` 1, `limit` 10, all statuses, right `total` (seed, team 1: 3)? — intent; server.js:60-68 → s5-1
- Order is newest first (seed, team 1: ids 3, 2, 1), a new invite goes on top? — intent; server.js:66 → s1-2, s3-1, s5-1
- `status=pending` alone: only pending ones and their `total`? — intent; server.js:65 → c20
- `status=accepted` and `status=revoked` give their own rows (the same line of code: one value may be enough)? — server.js:65 → s2-5, s4-8
- `status=foo`: 422 `bad_status`? — server.js:59 → c13 (status=expired)
- An expired but unrevoked invite is still listed as `pending` (team 2, id 4)? The intent has no `expired` status: report line, not a bug claim — server.js:65, seed.js → c20, report: Not settled
- Invites of another team never appear (team 1 list has no id 4)? — server.js:65 → c21, s2-5
- More than 10 invites: the default page has 10 items, `total` is the full count, page 2 has the rest with no repeats? Needs prepared rows — intent; server.js:60-68 → s5-1, s5-3
- `limit=2`: exactly 2 items, `total` unchanged; `page=2&limit=2` gives the next one? — server.js:60-67 → s5-3 (page x limit), c18
- `limit=50` returns `limit: 50`; `limit=51` returns `limit: 50`? — intent; server.js:63 → c19, s5-2
- With over 50 invites, `limit=100` really returns 50 items? Needs prepared rows; else the `limit` field only — server.js:63,67 → s5-2 (60 rows)
- `limit=0` falls back to 10 (via `|| 10`), `limit=-1` falls back to 10 (via `< 1`), `limit=1` gives 1? — server.js:61-62 → c16, c17, c18
- `page=0`, `page=-1`, `page=abc` give page 1? — server.js:60 → c15 (0), c28 (-1, was missing); abc takes the same || 1 as 0
- A page past the end: 200, empty `items`, same `total`? — server.js:67 → c14

## DELETE /api/teams/:id/invites/:inviteId
- Without a token: 401 `unauthorized`? — server.js:71-73 → c3
- Member (tok-bobur): 403 `forbidden`, the invite stays `pending`? — intent; server.js:76 → s3-3; it stays pending: s4-5 accepts it
- Not in the team: 404 `not_found`? — server.js:74-75 → c7
- Owner revokes a pending invite: 200, `status: "revoked"`? — intent; server.js:80-85 → was missing (only the admin revoked): s5-7
- Admin revokes a pending invite: 200, `status: "revoked"`? — intent; server.js:76 → s2-3
- Read back: the invite is in `status=revoked` and gone from `status=pending`? — server.js:81-83,65 → s2-5; gone from the active ones: s2-6
- Revoking the same one again: 200, still `revoked`? — intent; server.js:80 (condition false) → s2-4
- An accepted invite (id 1): 409 `accepted`, it stays accepted? — intent; server.js:79 → s2-7; stays accepted: s4-8
- An invite id that does not exist: 404 `not_found`? — server.js:77-78 → c9
- An invite id of another team through one's own team (tok-olim, team 1, id 4): 404 `not_found`, id 4 unchanged? — server.js:77 `i.teamId === t.team.id` → c10; unchanged: c20 lists inv-expired

## POST /api/invites/:token/accept
- Without a token: 401 `unauthorized`? — server.js:88-90 → c4
- Unknown invite token: 404 `not_found`? — server.js:93 → c11
- The invited person (tok-dilnoza, invited to team 1 first) accepts: 200 `{ teamId, role, status: "accepted" }`? — intent; server.js:98-102 → s4-5
- Read back: GET /api/teams/1 shows Дилноза, dilnoza@example.com, with the role from the invite; before accepting she got 404 there? — intent; server.js:99, GET /api/teams/:id → s4-1 (before), s4-6 (after)
- The role is taken from the invite: an `admin` invite makes an admin who can then invite (201), not a member? — intent; server.js:99 → s4-6
- Read back: the invite is in `status=accepted`? — server.js:100 → s4-8
- Accepting the same invite again: 409 `used`, no second membership? — intent; server.js:95 → s4-7
- Revoked (`inv-revoked`, or one revoked during the run): 410 `revoked`? — intent; server.js:94 → s4-3
- Expired (`inv-expired`, tok-dilnoza): 410 `expired`, she does not join team 2? — intent; server.js:96, seed.js → s4-4, c29
- Just inside the expiry edge the invite is accepted, just past it refused (prepared rows near the edge; `<=`)? — server.js:96 → both sides: s4-5 (inside), s4-4 (outside); the exact millisecond cannot be shown by hand
- [BUG?] An invite made by the API is still acceptable after 72 minutes and up to 72 hours? Follows from invites.js:36; shown by `expiresAt`, no waiting — intent → s1-2 (expiresAt)
- Another person's invite (`inv-farrukh`, tok-dilnoza): 403 `wrong_user`, the invite stays `pending`? — intent; server.js:97 → s4-2; stays pending: s5-7 revokes it
- An invite to `Dilnoza@Example.com` is accepted by dilnoza@example.com (letter case ignored)? — intent; server.js:97 → s4-5
- Refusal order: a revoked, used or expired invite of another person answers 410/409, not 403? — server.js:94-97 → s4-3 (revoked), c12 (used), c29 (expired, was missing)
- Someone already in the team accepts a second active invite (possible through the letter-case bug): not added twice, old role kept, 200? — server.js:99 → no step: report, Not settled (a member with an active invite is not reachable once the case bug is fixed)

## Old behaviour (`uses`, `removed`: none listed in facts.md)
- GET /api/teams/:id still gives the members to a member and 404 to others, GET /api/me still works (only the import line above them changed)? — server.js:1-24 → s4-6 (members), s4-1 is the new route; the old lines are unchanged: report, Could have broken: nothing

## For the report, not steps
- Two invites sent at once: the team is loaded before `await json(req)` and saved after it, so one can overwrite the other, and limit/duplicate can be bypassed — server.js:39-49 → s5-6, report: Likely bugs
- A broken percent code in the path (`/api/invites/%/accept`) throws in `decodeURIComponent` outside the `try`: unhandled rejection, may stop the server; old code in lib. Do NOT send it to the running app — lib/app.js:114 → report: Not handled
- Very long email has no length limit — invites.js:8,16 → report: Not handled
- always.md items about pages (double click, 360 px, dark theme, console, back button) do not apply: the change has no page → does not apply, no page

## Recomputed with node (pure functions of invites.js)
- 4 active → allowed; 5 active → allowed (intent: `limit`); 6 active → 409 `limit`.
- `U0@x.co` against active `u0@x.co` → allowed (intent: `duplicate`); exact → 409 `duplicate`; member email in upper case → 409 `already_member`.
- `expiresAt - createdAt` = 1.2 h (intent: 72 h).

## Claims and count per step (sections 4 and 5)
- s1-1: invites.js:27-41, server.js:50; looks at: status, values
- s1-2: server.js:65-66; 72 h from the intent, invites.js:36 differs; looks at: status, first row, 72 h
- s1-3: invites.js:22; looks at: status, body
- s1-4: intent, invites.js:22 differs; looks at: status, body
- s1-5: invites.js:20; looks at: status, body
- s1-6: invites.js:8,16; looks at: status, body
- s1-7: invites.js:4,17; looks at: status, body
- s1-8: lib/app.js:50, server.js:43; looks at: status, body
- s2-1: server.js:41,50; looks at: status, email, role
- s2-2: invites.js:18; looks at: status, body
- s2-3: server.js:80-85; looks at: status, id, revoked
- s2-4: server.js:80,85; looks at: status, revoked
- s2-5: server.js:65-68; looks at: status, total, rows
- s2-6: invites.js:11,29; looks at: status, pending, new id
- s2-7: server.js:79; looks at: status, body
- s3-1: server.js:60-68; looks at: status, first row values
- s3-2: server.js:41; looks at: status, body
- s3-3: server.js:76; looks at: status, body
- s4-1: server.js:32,57; looks at: status, body
- s4-2: server.js:97; looks at: status, body
- s4-3: server.js:94; looks at: status, body
- s4-4: server.js:96; looks at: status, body
- s4-5: server.js:97-102; looks at: status, body
- s4-6: server.js:19-23,99; looks at: status, four members, last member
- s4-7: server.js:95; looks at: status, body
- s4-8: server.js:65-68; looks at: status, total, rows
- s5-1: server.js:60-68; looks at: status, first row, totals list
- s5-2: server.js:63,67; looks at: status, last row, limit
- s5-3: server.js:65-68; looks at: status, five rows, totals list
- s5-4: invites.js:11,21-23; looks at: status, email, pending
- s5-5: intent, invites.js:23 differs; looks at: status, body
- s5-7: server.js:76-85; looks at: status, id, revoked
- s5-8: invites.js:15,23,31; looks at: status, email, pending
- s5-6: intent, server.js:39-49 differs; looks at: two 201, total, saved emails

## Recount and mutants
All steps with a request and all checks were run in order through server.js in one node process, with data.json read once and kept in memory (no port, no writes; data.json has the same sha1 before and after). s5-6 is a terminal script and was read, not run.
- 32 of 32 checks match and change no data. Steps that differ from the code: s1-2, s1-4, s5-5 only, all listed bugs.
- With those three lines fixed in memory every step with a request passes, so no step relies on a bug.
- Counts: s2-5 total 2; s4-8 total 2; s5-1 total 60, 10 rows; s5-2 50 rows, last worker-45; s5-3 5 rows, total 55.
Mutants, on the fixed code (change :: steps and checks that fail):
```
MAX_PENDING = 5  =>  MAX_PENDING = 4 :: s5-4
MAX_PENDING = 5  =>  MAX_PENDING = 6 :: s5-5
TTL_HOURS = 72  =>  TTL_HOURS = 71 :: s1-2
&& Date.parse(inv.expiresAt) > now  =>   :: s5-4
inv.status === 'pending' &&   =>   :: s2-6 s3-1 s5-8
body.email.trim() : ''  =>  body.email : '' :: c25 s5-8
email: body.email.trim()  =>  email: body.email :: s5-8
typeof body.email === 'string'  =>  true :: c22 c23
!EMAIL_RE.test(email)  =>  false :: c22 c23 c30 c31 s1-6 s2-1
\.[^\s@]+$/  =>  [^\s@]*$/ :: s1-6
!ROLES.includes(body.role)  =>  false :: c24 s1-7
 && inviterRole !== 'owner'  =>   :: s1-1 s1-2 s1-3 s1-4
body.role === 'admin' &&   =>   :: s2-1 s2-6 s3-1
e.toLowerCase() === email.toLowerCase()  =>  e === email :: s1-5
i.teamId === team.id && isActive  =>  isActive :: s1-1 s1-2 s1-3 s1-4 s2-1 s2-6
if (!role) return  =>  if (!team) return :: c5 c6 c7 c14 c19 c20 c29 s4-1 s4-4 s5-1 s5-2 s5-3 s5-4 s5-5
if (t.role === 'member')  =>  if (t.role !== 'owner') :: s2-1 s2-2 s2-6 s3-1
if (body === null)  =>  if (false) :: s1-8
status && !STATUSES.includes(status)  =>  false :: c13
Math.max(1, parseInt(url.searchParams.get('page'), 10) || 1)  =>  (parseInt(url.searchParams.get('page'), 10) || 1) :: c28
limit < 1  =>  limit < 2 :: c18
limit < 1  =>  limit < 0 :: SURVIVES
if (limit < 1) limit = 10;  =>   :: c17
Math.min(limit, 50)  =>  Math.min(limit, 49) :: c19 s5-2
Math.min(limit, 50)  =>  limit :: s5-2
'limit'), 10) || 10  =>  'limit'), 10) || 11 :: c16 s5-1 s5-3
(!status || i.status === status)  =>  true :: c20 s2-5 s4-8 s5-3
i.teamId === t.team.id && (  =>  ( :: c14 c19 c20 c21 s2-5 s5-1 s5-2 s5-3
b.createdAt.localeCompare(a.createdAt)  =>  a.createdAt.localeCompare(b.createdAt) :: c15 c28 s1-2 s2-5 s3-1 s4-8 s5-1 s5-2 s5-3
 || b.id - a.id  =>   :: SURVIVES
(page - 1) * limit, page * limit  =>  0, limit :: c14 s5-3
i.id === Number(inviteId) && i.teamId === t.team.id  =>  i.id === Number(inviteId) :: c10 c20 c29 s4-4 s5-3
if (inv.status === 'accepted') return sendJson(res, 409, { error: 'accepted' });  =>   :: s2-7
    db.save(t.d);
  }
  =>    }
 :: s2-5 s2-6 s3-1 s4-3 s5-8
if (inv.status === 'revoked') return  =>  ;if (false) return :: s4-3
if (inv.status === 'accepted') return { status  =>  if (false) return { status :: c12 s4-7
Date.parse(inv.expiresAt) <= Date.now()  =>  false :: c29 s4-4 s5-4 s5-5
inv.email.toLowerCase() !== user.email.toLowerCase()  =>  false :: s4-2 s5-4 s5-5 s5-7
inv.email.toLowerCase() !== user.email.toLowerCase()  =>  inv.email !== user.email :: s4-5 s4-6 s4-7 s4-8
role: inv.role });
    inv.status  =>  role: 'member' });
    inv.status :: SURVIVES
inv.status = 'accepted';  =>   :: s4-5 s4-7 s4-8
if (!team.members.some((m) => m.userId === user.id)) team  =>  team :: SURVIVES
if (t.role === 'member') return sendJson(res, 403, { error: 'forbidden' });
  const inv  =>  if (t.role !== 'admin') return sendJson(res, 403, { error: 'forbidden' });
  const inv :: c9 c10 s5-7 s5-8
```
Survivors:
- `limit < 0`: same behaviour, 0 already becomes 10 through `|| 10` (server.js:61).
- tie by id: only for two invites made in the same millisecond, not reachable by hand.
- role 'member' on accept: the program only looked for the text, which Анна's row has too; s4-6 names the role of the last member, so a person sees it.
- member check on accept: no step, see the report, Not settled.

## Critics
- Strict tester: the owner's revoke, page=-1, a place freed by a revoke, storing the trimmed email and two email shapes had nothing that would fail. Added.
- Person who runs the steps: s5-3 had four things; s3-1 repeated the defaults of s5-1. Fixed.
- Code auditor: c14 and c21 pointed at the wrong line. No invented text or code found.

## Changes against steps.before-review.json
- s3-1: was the first email with its status plus page 1 and limit 10; now the email, role and status of the first row. Reason: defaults are in s5-1, the row a member sees was not named (server.js:67).
- s5-3: total and page moved into a list, same values. Reason: four things to look at.
- s5-7 (new): the owner revokes invite 6. Reason: server.js:76, a check letting only admins revoke passed every step.
- s5-8 (new): the freed place is used, spaces around the email are not stored. Reason: invites.js:11,23,31.
- checks.json: c28 (page=-1), c29 (another person's expired invite), c30 (no @), c31 (space inside), c32 (unknown token) added; c14, c21 `from` is server.js:67.
