# Review questions (written before reading steps.json)

## Intent
Q1. Admin opens /admin/users: list of users with roles, columns Имя / Email / Роль named for admin.
Q2. Admin changes another user's role in the table; toast `Роль обновлена`; saved immediately (read back after reload).
Q3. Admin cannot change own role: own select disabled + `Нельзя изменить свою роль`.
Q4. Editor sees the list read-only: `Только просмотр`, all selects disabled, columns named for editor.
Q5. Viewer: no menu item `Пользователи`.
Q6. Viewer: direct link /admin/users → `Нет доступа` page (403) with text and `На главную`.
Q7. API: only admin may PUT /api/users/:id/role — editor refused (code bug: 200).
Q8. API: viewer refused (code bug: 200).
Q9. After the bug requests, the target user's role read back (data changed).

## Code branches
Q10. Not signed in GET /admin/users → redirect to /login.
Q11. Home `Ваша роль: <label>` per role (Администратор / Редактор / Зритель).
Q12. Menu `Пользователи` visible for admin and editor.
Q13. PUT without session → 401 `{"error":"unauthorized"}`.
Q14. PUT bad role → 422 `{"error":"bad_role"}`.
Q15. PUT invalid JSON → 422 bad_role.
Q16. PUT own id (valid role) → 422 `{"error":"cannot_change_self"}`.
Q17. PUT unknown id → 404 `{"error":"not_found"}`.
Q18. PUT success → 200 `{"id":..,"role":..}`.
Q19. UI failure path: toast `Не удалось изменить роль` and select reverts.
Q20. Toast disappears after 3 s.
Q21. Role change takes effect in an already open session (currentUser reads data.json each request): demoted user loses menu / gets 403 without re-login; promoted user gains it.
Q22. Names escaped (xss user shown as text).
Q23. Role select options: Администратор / Редактор / Зритель, current role preselected per row.
Q24. Editor's own row also shows `Нельзя изменить свою роль`.

## Answers and code references
(filled below)
Q1 → s3-2 (columns + emails added by review; server.js:25,23). Q2 → s4-2 (users.js:15, reload reads db server.js:19). Q3 → s3-3 (server.js:21,23).
Q4 → s2-2, s2-3 (server.js:21,25). Q5 → s1-2 (server.js:7, lib/app.js:22). Q6 → s1-3 (server.js:18).
Q7 → s6-8, Q8 → s6-7 (likely bug, server.js:29-43; no status in intent → expect non-200). Q9 → s6-9.
Q10 → s1-1 (server.js:17, lib/app.js:68). Q11 → s1-2, s2-1, s3-1 (server.js:12). Q12 → s2-1, s3-1.
Q13 → s6-1 (server.js:31). Q14 → s6-2 (33). Q15 → s6-3 (lib/app.js:51-53 → null → `|| {}`). Q16 → s6-4 (34). Q17 → s6-5 (41). Q18 → s6-6 (42).
Q19 → s5-1 (users.js:15). Q20 → s4-2 (users.js:6). Q21 → s4-3, s4-4, s4-5 (lib/app.js:33-37). Q22 → s3-2 (esc, server.js:23).
Q23 → s3-3 (added by review: options; server.js:22). Q24 → s2-3.

## Claims checked
- Counts: 5 users in data.json, no step adds/removes users → s3-2 five rows holds. Dilnoza: viewer → s4-2 editor → s4-5 viewer → s6-6 editor (200 {"id":4,"role":"editor"}) → s6-7 by intent unchanged → s6-9 `Редактор` holds. Viktor viewer throughout by intent.
- Cookie sids in s6-*: checked with GET / (no data change): e85d… = Админ Азиз, ccc6… = Зритель Виктор, 9637… = Редактор Ева.
- Fixed: "серые" (s2-3, s3-3, s4-4) — no CSS for disabled selects, browser-drawn → "заблокированы / не открываются".
- Fixed: s6-7/s6-8 "403" invented (neither code nor intent sets it) → non-200 refusal.
- Fixed: s3-2 did not name columns or emails for admin.
