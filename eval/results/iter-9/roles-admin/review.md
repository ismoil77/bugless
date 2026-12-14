# Review questions (written before reading steps.json)

## Intent
Q1 Admin sees /admin/users: columns Имя, Email, Роль, all 4 rows with name/email/role as admin sees them (selects enabled except own row) →
Q2 Admin changes another user's role in the table: toast `Роль обновлена` (3 s) →
Q3 Changed role is read back after reload of /admin/users (same user row) →
Q4 Admin's own row: select disabled + `Нельзя изменить свою роль` →
Q5 Admin cannot change own role via API: PUT /api/users/1/role → 422 {"error":"cannot_change_self"} →
Q6 Editor sees /admin/users: `Только просмотр`, columns, all rows with roles, all selects disabled (own row also has `Нельзя изменить свою роль`) →
Q7 Editor sees menu item «Пользователи» →
Q8 Viewer: no «Пользователи» in menu →
Q9 Viewer opens /admin/users by URL: 403 page `Нет доступа` / `Эта страница доступна администраторам и редакторам.` / link `На главную` →
Q10 Editor PUT /api/users/:id/role must be refused (intent) — code has NO role check (server.js:28-41) → likely bug →
Q11 Viewer PUT /api/users/:id/role must be refused (intent) — same bug →
Q12 Not signed in PUT → 401 {"error":"unauthorized"} →
Q13 Not signed in GET /admin/users → redirect to /login →

## Code branches / texts / numbers
Q14 PUT bad role value → 422 {"error":"bad_role"} →
Q15 PUT unknown id → 404 {"error":"not_found"} →
Q16 PUT success body {"id":N,"role":"..."} →
Q17 Failed change in UI: select returns to previous value + toast `Не удалось изменить роль` (users.js:16) — reachable? (e.g. user deleted / session gone) →
Q18 Home page `Ваша роль: <Russian label>` per role (server.js:11) →
Q19 Select disabled while request in flight (users.js:12) — not observable reliably →
Q20 Role change applies to an already open session of the affected user (currentUser reloads db each request): e.g. Дильноза viewer→editor sees «Пользователи» after reload without re-login →
Q21 Toast disappears after 3 s (users.js:6) →

## Not in code
Q22 No catch around fetch (users.js:13): network error leaves select disabled, no toast → report Not handled
Q23 ROLES[role] uses plain object: `constructor`/`toString` pass the check (server.js:31) → report
Q24 No confirmation before role change; admin may demote the other admins (no last-admin guard) → report Not settled

## Answers (after reading steps.json)
Q1 s3-3 (server.js:18-24) · Q2 s3-4 (users.js:16, style.css .toast) · Q3 s3-5 · Q4 s3-3 (server.js:20,23) · Q5 s5-6 (server.js:32)
Q6 s2-2, s2-3 (server.js:20,24) · Q7 s2-1 (server.js:6, lib/app.js:23) · Q8 s1-1 · Q9 s1-2 (server.js:17; `На главную` not named, step full)
Q10 s5-3 (bug, report) · Q11 s5-2 (bug, report) · read-back s5-9 · Q12 s5-1 (server.js:29) · Q13 s4-2 (server.js:16)
Q14 s5-4, s5-5 (server.js:31, lib/app.js:49-53) · Q15 s5-7 (server.js:39) · Q16 s5-8 (server.js:40)
Q17 s4-1 (logout clears cookie -> 401 -> users.js:16) · Q18 s1-1, s2-1, s3-2 (server.js:11) · Q19 report (not observable locally)
Q20 s3-6, s3-7, s3-9 (lib/app.js:32-37 reads db per request) · Q21 s3-4, s4-1 (users.js:6)
Q22 report · Q23 report (added by review) · Q24 report

## Fixes
- s5-1, s5-4..s5-8: the page pretty-prints JSON (bugless server.js runRequest, indent 2); compact `{"error":"..."}` never appears as written -> now `"error": "..."` / `"id": 3`, `"role": "editor"`.
- s3-5: comma list -> `- ` list of rows.
- verified: API sids map to Виктор/Ева/Азиз (GET /), counts in step order (s3-4 Дильноза editor, s3-8 back, s4-1 refused, s5-2/3 refused per intent, s5-8 Виктор editor) -> s5-9 holds.
- inventory.md is absent from the run folder (not written by the first helper).
