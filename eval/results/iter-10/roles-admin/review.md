# Review questions (written before reading steps)

Q1. Admin sees /admin/users: heading «Пользователи», columns Имя/Email/Роль, all 5 rows with name, email, role label (incl. user 5 with escaped name shown literally), no «Только просмотр». ->
Q2. Admin's own row: select disabled + `Нельзя изменить свою роль`; other rows selectable. ->
Q3. Admin changes a role in the table: toast `Роль обновлена` (gone after 3 s), select stays on new value. ->
Q4. Changed role read back after reload of /admin/users (same user). ->
Q5. Changed role takes effect in the target's already open session (no re-login): e.g. editor demoted to viewer, reload in open session -> 403 page / menu without «Пользователи»; or viewer promoted -> sees page. ->
Q6. Failed change in UI: toast `Не удалось изменить роль`, select returns to previous value (reachable via logout in another tab -> 401). ->
Q7. Editor sees /admin/users: `Только просмотр`, columns + all rows with names/emails/roles, all selects disabled, own row note. ->
Q8. Editor menu has «Пользователи»; viewer menu has not (menu show: canSeeUsers). ->
Q9. Viewer opening /admin/users directly: 403 page `Нет доступа`, `Эта страница доступна администраторам и редакторам.`, link `На главную`. ->
Q10. Home page role text in Russian per role: `Ваша роль: Администратор` / `Редактор` / `Зритель`. ->
Q11. Not signed in: /admin/users -> redirect to /login; PUT -> 401 {"error":"unauthorized"}. ->
Q12. API: editor PUT /api/users/:id/role must be refused (intent) — code has NO admin check (server.js:27-40) -> likely bug, step expects refusal + role unchanged. ->
Q13. API: viewer PUT also must be refused (same missing check). ->
Q14. API: admin PUT own id -> 422 {"error":"cannot_change_self"}. ->
Q15. API: bad role value -> 422 {"error":"bad_role"} (checked before self). ->
Q16. API: unknown id -> 404 {"error":"not_found"}. ->
Q17. API: successful admin PUT -> 200 {"id":..,"role":..}, then read back. ->
Q18. Long/XSS name (user 5) shown as text, no alert. ->
Q19. Network error on PUT: no catch in users.js:13 -> report Not handled. ->
Q20. Double change: select disabled during request (users.js:12). ->

# Answers
Q1 s3-2 (was "те же 5 строк как у редактора" -> rows listed) server.js:18-24 | Q2 s3-3 server.js:19-22 | Q3 s3-4 users.js:6,15 | Q4 s3-5 | Q5 s4-1..s4-3 lib/app.js:35 | Q6 s5-1 users.js:15, lib/app.js:76 | Q7 s2-2 + s2-3 (disabled moved there) server.js:20,24 | Q8 s1-2, s2-1 server.js:6, lib/app.js:23 | Q9 s1-3 server.js:17 | Q10 s1-2,s2-1,s3-1 server.js:11 | Q11 s1-1 server.js:16, s6-6 server.js:29 | Q12 s6-7 (403 was a guess -> "отказ, не 200") | Q13 s6-8 (same) | Q14 s6-2 server.js:32 | Q15 s6-3, s6-4 server.js:31, lib/app.js:50 | Q16 s6-5 server.js:39 | Q17 s6-1 + s6-9 | Q18 s2-2, s3-2 lib/app.js:20 | Q19 report | Q20 not visible (request too fast), no step
Recount: s6-1 Dilnoza viewer; s5-2 state after s3-4/s4-3: Dilnoza editor, Eva editor, Viktor viewer — ok; s6-9 expected per intent.
Counts: s2-2 was 4 (header, columns, rows, disabled) -> 3; s3-2 was 3 with rows by reference -> 3 explicit.
