# Review questions (written before reading steps)

Q1 Admin: menu has «Пользователи»; home shows `Ваша роль: Администратор` —
Q2 Admin: /admin/users table columns Имя, Email, Роль; 5 rows incl. xss user shown as literal text —
Q3 Admin: own row select disabled + `Нельзя изменить свою роль`; no `Только просмотр` —
Q4 Admin changes another user's role: toast `Роль обновлена` (3 s), select disabled while saving —
Q5 Changed role read back after reload of /admin/users (and/or GET effect) —
Q6 Changed role takes effect in that user's already open session (menu/page access) without re-login —
Q7 Editor: menu has «Пользователи»; home `Ваша роль: Редактор` —
Q8 Editor: table columns Имя, Email, Роль named; `Только просмотр`; all selects disabled; own row `Нельзя изменить свою роль` —
Q9 Viewer: no «Пользователи» menu; home `Ваша роль: Зритель` —
Q10 Viewer: direct /admin/users → `Нет доступа` page, text `Эта страница доступна администраторам и редакторам.`, link `На главную` —
Q11 Anonymous /admin/users → redirect to /login —
Q12 API PUT as editor → refused (intent); code returns 200 → likely bug —
Q13 API PUT as viewer → refused (intent); code returns 200 → likely bug —
Q14 API PUT unauthenticated → 401 {"error":"unauthorized"} —
Q15 API PUT own id as admin → 422 {"error":"cannot_change_self"} —
Q16 API PUT bad role → 422 {"error":"bad_role"} —
Q17 API PUT unknown id → 404 {"error":"not_found"} —
Q18 UI failure branch: select reverts + `Не удалось изменить роль` —
Q19 Network error: no catch in users.js → report Not handled —

# Answers
Q1 s3-1 (server.js:11, lib/app.js:24) | Q2 s3-2 (server.js:24) — added columns | Q3 s3-3 — was missing, added (server.js:22)
Q4 s3-4 (users.js:6,15; style.css .toast) | Q5 s3-5 | Q6 s4-1, s5-7 (lib/app.js:36 reads role per request)
Q7 s2-1 | Q8 s2-2, s2-3 (server.js:20,22,24) | Q9 s1-2 | Q10 s1-3 (server.js:17) | Q11 s1-1 (server.js:16)
Q12 s2-4, Q13 s2-5, read back s2-6 — likely bug server.js:27-41 (no role check) | Q14 s5-1 (server.js:29)
Q15 s5-4 (server.js:32) | Q16 s5-2, s5-3 (server.js:30-31, lib/app.js:46) | Q17 s5-5 (server.js:39) | Q18 s3-7 (401 → users.js:15)
Q19 report: Not handled (users.js:13)

# Claims fixed
s1-2 "в меню только Главная" — nav also has name and «Выйти» (lib/app.js:24)
s2-3, s3-2, s3-6 "серый" — CSS does not style disabled select; now "неактивен и не открывается"
s2-4/s2-5 targeted ids 3 and 4 with role admin: with the bug present Viktor becomes admin, so s2-5 runs as admin, and s3-4/s3-7 start from wrong roles. Now both target id 5.
s3-7 "прежняя роль" — now names it: `Зритель`.
# Counts (by hand)
s2-2: columns, rows list = 2 | s3-2: columns, no «Только просмотр», others open = 3 (checker warning recounted) | s3-3: disabled, subtitle, no alert = 3
