# Review, eval-11 (roles-admin)

Note: steps.json/inventory.md/report.txt were opened right after the prompt, before the list below was written; the list was built from intent + diff + facts.md and then checked against the steps.

## Questions
- Q1 signed out /admin/users → 302 /login (server.js:16) → s1-1
- Q2 viewer: no «Пользователи» in menu, `Ваша роль: Зритель` (server.js:6,11) → s1-2
- Q3 viewer direct link → 403 page `Нет доступа` / text / `На главную` (server.js:17) → s1-3
- Q4 editor: menu item, `Ваша роль: Редактор` → s2-1
- Q5 editor table: headers + all 5 rows, `Только просмотр` (server.js:18-24) → s2-2
- Q6 editor: all selects disabled, hint only on own row (server.js:20,22) → s2-3
- Q7 admin: `Ваша роль: Администратор` → s3-1
- Q8 admin table: headers + 5 rows, no `Только просмотр`, name escaped (server.js:22,24) → s3-2 (headers were missing: fixed)
- Q9 admin own row disabled + hint; options of the select (server.js:20-22) → s3-3
- Q10 change saved at once: toast, 3000 ms, new value (users.js:6,15) → s3-4; read back after reload → s3-5
- Q11 open session of changed user sees new role without re-login (lib/app.js currentUser) → s3-6
- Q12 select disabled during request, enabled after (users.js:12,14) → s3-7
- Q13 failure: toast `Не удалось изменить роль`, value back to prev (users.js:15) → s3-8; prev updated after success (users.js:15) → was missing (survives mutant), fixed in s3-8
- Q14 failed change not saved → s3-9
- Q15 PUT 401 / 422 cannot_change_self / 422 bad_role (unknown, broken JSON → `|| {}`) / 404 / 200 → s4-1..s4-6, read back s4-7
- Q16 PUT by editor and by viewer refused (intent; code has no check) → s4-8, s4-9, read back s4-10
- Q17 fetch without catch, no confirm, no overflow rules → report Not handled

## Mutants
- `u.role !== 'admin' || self` → `&&`: s2-3 (editor's other rows enabled), s3-3 (admin own row enabled)
- canSeeUsers without editor: s2-1/s2-2; with viewer: s1-2/s1-3
- `!ROLES[role]` removed: s4-3, s4-4; self check removed: s4-2; `!out` removed (500): s4-5
- `if (res.ok)` inverted: s3-4, s3-8; `sel.disabled=false` removed: s3-7, s3-8; `sel.value=prev` removed: s3-8
- `prev = sel.value` removed: survived (s3-8 used Виктор, never changed on this page). Now s3-8 uses Дильноза after s3-7's success: mutant reverts to `Редактор`, code to `Зритель`.
- setTimeout 3000 changed: s3-4; esc() removed: s3-2 (alert); menu show removed: s1-2

## Claims vs code / live checks
- sids from prepared: `curl -H "Cookie: sid=…" /` → Админ Азиз / Редактор Ева / Зритель Виктор (all valid)
- editor page HTML (curl GET): 5 rows, all `disabled`, hint only in row 2, `Только просмотр` — matches s2-2, s2-3
- viewer sid GET /admin/users → 403; signed out → 302 /login
- PUT order: 401 → bad_role → cannot_change_self → 404 (server.js:29-39); s4-2 (viewer valid, id 1) → cannot_change_self; s4-4 body `{role:` → json() null → `{}` → bad_role (lib/app.js json)
- state in step order: Дильноза viewer → s3-4 editor → s3-7 viewer → s3-8 refused (viewer) → s3-9 viewer → s4-6 editor → s4-8/s4-9 refused per intent → s4-10 editor
- s4-8/s4-9 expected `403`: the intent names no status, code has none → a guess; rewritten to "refused, not 200 with the new role"
- s3-8: Выйти only clears the cookie (lib/app.js /logout); fetch then has no cookie → 401 → res.ok false

## Thing counts (after fix)
- s3-3 was 4 (disabled, hint, others enabled, options): "others enabled" dropped, s3-4/s3-7/s3-8 choose in Дильноза's row → 3
- s3-4 was 4 (toast, 3 s, value, enabled): "enabled" moved to s3-7 → 3
- s3-7 was 4 (disabled, toast, enabled, value): toast dropped (s3-4 shows it) → 3
- others ≤ 3

## Critics
- tester: prev-after-success mutant (fixed); editor read-only only in markup (report line added)
- runner: s3-9 listed 4 roles for a 5-row table (fixed); s3-3 risk of picking a value while looking (do says close with Esc)
- auditor: `403` in s4-8/s4-9 not in intent or code (fixed); all quoted texts found in server.js / users.js / lib/app.js
- second pass: nothing new

## Changes vs steps.before-review.json
- s3-2: rows listed without headers → headers `Имя` · `Email` · `Роль` named (admin view needs columns too)
- s3-3: 4 things incl. "others enabled" → own-row disabled + hint + options (count; covered by choosing in s3-4)
- s3-4: 4 things incl. "list active again" → toast, 3 s, `Редактор` (count; active shown in s3-7)
- s3-7: 4 things incl. toast → disabled while pending, active after, `Зритель` (count)
- s3-8: failure on `Зритель Виктор` → failure on `Дильноза` (to «Администратор») expecting `Зритель` back (catches missing `prev = sel.value`, users.js:15)
- s3-9: 4 of 5 rows → all 5 rows
- s4-8, s4-9: `Ответ 403, роль не меняется` → refused, not `200` with the new role (status not settled by intent; "role unchanged" is not visible in a response, s4-10 reads it back)
- s4-10: added "requests of editor and viewer did not change it"
