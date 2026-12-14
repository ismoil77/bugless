# Review of steps.json (eval-12, roles-admin)

## Questions (written before reading steps)
Q1 Admin sees /admin/users: columns Имя/Email/Роль and all 4 rows with name, email, role (server.js:24) →
Q2 Admin's own row: select disabled + `Нельзя изменить свою роль` (server.js:20-22) →
Q3 Admin sees no `Только просмотр` (server.js:24) →
Q4 Admin changes another user's role in the table: toast `Роль обновлена`, gone after 3 s (users.js:6,15) →
Q5 After change, reload /admin/users: new role kept (persisted, data.json) →
Q6 Changed person's open session sees effect without re-login (viewer→editor gets menu item / page; editor→viewer loses it) →
Q7 Failed change: toast `Не удалось изменить роль`, select back to old value (users.js:15) →
Q8 Select disabled while request runs (users.js:12-14) →
Q9 Editor sees menu «Пользователи», page with `Только просмотр`, columns and all rows with roles, all selects disabled, no `Нельзя изменить свою роль` except own row (server.js:19-24) →
Q10 Viewer: no menu item «Пользователи» (server.js:6) →
Q11 Viewer opens /admin/users directly: 403 page `Нет доступа`, `Эта страница доступна администраторам и редакторам.`, link `На главную` (server.js:17) →
Q12 Not signed in /admin/users → redirect /login (server.js:16) →
Q13 PUT without sign-in → 401 `unauthorized` (server.js:29) →
Q14 PUT by editor → must be refused (intent); code has no admin check → likely bug (server.js:27-41) →
Q15 PUT by viewer → must be refused (intent); likely bug →
Q16 PUT bad role → 422 `bad_role` (server.js:31) →
Q17 PUT own id → 422 `cannot_change_self` (server.js:32) →
Q18 PUT missing id → 404 `not_found` (server.js:39) →
Q19 PUT same role again → 200 `{id, role}` (no special case) →
Q20 Home page `Ваша роль: Администратор/Редактор/Зритель` per role (server.js:11) →
Q21 Order of checks: bad role + own id → bad_role first (server.js:31-32) →
Q22 Network error: fetch has no catch, select stays disabled (users.js:13) → report Not handled
Q23 Admin changes another admin? only one admin in data; admin can demote editor etc. (no extra branch) →

## Answers
Q1 s2-2 | Q2 s2-3 | Q3 s2-2 | Q4 s2-4 | Q5 s2-5 | Q6 s2-6, s2-7, s2-9 | Q7 s4-1, s4-2 | Q8 s2-5 (active again; busy state not observable) | Q9 s2-6 (rows were "те же четыре" only -> missing, fixed), s2-7 | Q10 s1-2, s2-9 | Q11 s1-3 | Q12 s1-1 | Q13 s3-1 | Q14 s3-2 | Q15 s3-3 | Q16 s3-5, s3-6 | Q17 s3-7 | Q18 s3-8 | Q19 s3-9 | Q20 Администратор s2-1, Зритель s1-2, Редактор missing -> s2-10 | Q21 report | Q22 report | Q23 no branch

## Checks against code / running app
- curl GET /admin/users with step cookies: editor 70686e… -> 200 `Только просмотр` (Редактор Ева); viewer 8e3749… -> 403 (Зритель Виктор); admin bd2f39… -> 200 (Админ Азиз). No cookie -> 302 /login.
- data.json roles: admin, editor, viewer, viewer (matches s2-2).
- s4-1: /logout only clears cookie (lib/app.js:78), fetch then has no sid -> 401 -> users.js:15 reverts to prev `Зритель`. OK.
- s3-6: json() returns null for bad JSON (lib/app.js:50) -> `|| {}` -> bad_role. OK.
- s3-2/s3-3 expected `403`: not in code nor intent (invented status) -> rewritten to refusal in words.
- s2-4 had 4 things (toast, 3 s, value, active again).
- --check warnings s2-2, s2-6 (5 things): recounted by hand = 3 (columns, one `- ` list of rows, one more text).

## Changes vs steps.before-review.json
- s2-4: was toast + 3 s + `Редактор` + list active again (4 things); now toast + 3 s + `Редактор`.
- s2-5: was reload only; now first reopen the select (shows it is active again, users.js:14), then reload -> `Редактор`.
- s2-6: was "те же четыре пользователя"; now names each row with email and role as the editor sees them (Q9).
- s2-10 (new, after s2-7): Главная in Дильноза-as-editor window -> `Ваша роль: Редактор` (server.js:11, Q20).
- s2-9: was "reload the users page" (window now on Главная); now opens the direct link, url added.
- s3-2, s3-3: were "`403`, роль не меняется"; now "refused with an error, response not `200`" (403 is invented; server.js:27-41 has no role check).
