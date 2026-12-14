# Inventory: /admin/users, roles

## Promises
- P1 Admin changes any other user's role right in the table, saved at once → s3-3, s3-4, s3-5, s4-6
- P2 Admin cannot change own role (UI and API) → s3-3, s4-2
- P3 Editor sees the list read-only; viewer cannot open the page and has no «Пользователи» menu item → s2-2, s2-3, s1-2, s1-3
- P4 Only admin may change roles, also via `PUT /api/users/:id/role` → s4-8, s4-9, s4-10 (likely bug: no role check, server.js:27-40)

## Texts
- `Администратор` / `Редактор` / `Зритель` (server.js:3) — dropdown options and home role text → s3-3, s1-2, s2-1, s3-1
- `Пользователи` menu item (server.js:6), shown only to admin/editor → s1-2 (absent), s2-1, s3-1, s3-6
- `Пользователи` page title/h1 (server.js:24) → s2-2
- `Ваша роль: ${ROLES[role] || role}` (server.js:11): `Ваша роль: Зритель` s1-2, `Ваша роль: Редактор` s2-1 and s3-6, `Ваша роль: Администратор` s3-1; fallback `|| u.role` unreachable (role always validated) → Not user-visible
- `Нет доступа`, `Эта страница доступна администраторам и редакторам.`, `На главную` (server.js:17) → s1-3
- `Нельзя изменить свою роль` (server.js:22): admin own row s3-3, editor own row s2-3
- `Только просмотр` (server.js:24): editor s2-2, absent for admin s3-2
- Table headers `Имя`, `Email`, `Роль` (server.js:24) with all 5 rows → s2-2 (editor), s3-2 (admin)
- `Роль обновлена` toast (static/users.js:15) → s3-4
- `Не удалось изменить роль` toast (static/users.js:15) → s3-8
- Login page `Вход` (lib/app.js, not in diff) → s1-1

## Branches / statuses
- GET /admin/users, signed out → 302 /login (server.js:16) → s1-1
- GET /admin/users, viewer → 403 page (server.js:17) → s1-3
- GET /admin/users, admin/editor → table (server.js:18-25) → s2-2, s3-2
- select disabled = `u.role !== 'admin' || self` (server.js:20): combinations role × self:
  - admin × self → disabled + hint → s3-3
  - admin × other → enabled → s3-4 (choosing works), s3-7, s3-8
  - editor × self → disabled + hint → s2-3
  - editor × other → disabled, no hint → s2-3
  - viewer → no page → s1-3
- PUT 401 `{"error":"unauthorized"}` (server.js:29) → s4-1
- PUT 422 `{"error":"bad_role"}` (server.js:31): unknown role → s4-3; invalid JSON body (json() returns null → `{}`) → s4-4
- PUT 422 `{"error":"cannot_change_self"}` (server.js:32), checked after bad_role → s4-2
- PUT 404 `{"error":"not_found"}` (server.js:35,39) → s4-5
- PUT 200 `{"id":4,"role":"editor"}` (server.js:40) → s4-6, read back s4-7
- PUT by editor/viewer: no role check at all, returns 200 and changes data (server.js:27-40) — contradicts intent → s4-8, s4-9 (expect a refusal; the intent names no status, so no code is expected), s4-10 (data unchanged) → report: Likely bugs
- users.js `if (res.ok)` (static/users.js:15): ok → s3-4; not ok (401 after sign-out in another tab) → s3-8

## UI states
- select initial: enabled for admin×other, disabled otherwise → s3-3, s2-3
- select during request: `sel.disabled = true` (static/users.js:12) → s3-7 (throttled)
- select after success: new value s3-4; enabled again s3-7; `prev` updated (static/users.js:15) → s3-8
- select after failure: enabled, `sel.value = prev` (static/users.js:15), prev updated by the earlier success in s3-7 → s3-8 (Дильноза back to `Зритель`, not the page-load `Редактор`)
- toast removed after 3000 ms (static/users.js:6) → s3-4
- toast element `.toast` fixed bottom centre (style.css) → s3-4

## Role change in an open session
- currentUser() reads role from data.json on every request (lib/app.js) → change applies on next page load without re-login → s3-6 (Дильноза's private window)

## Not there
- fetch without catch (static/users.js:13): network down → select stays disabled, no toast → report: Not handled
- no confirmation before changing a role → nothing expected, no step
- no last-admin protection besides own row: admin can make another admin who can then demote the first → report: Not settled
- no overflow-wrap / overflow-x for the table (static/style.css) → report: Not handled (long names, 360 px)
- names are escaped with esc() (server.js:22) → s3-2 (prepared user `<img src=x onerror=alert(1)>`)
- login redirects to `/` not back to /admin/users (lib/app.js) → s1-2 states the home page

## Three people
- ordinary: reload after change → s3-5; open session of promoted user → s3-6
- tester: double change (select disabled while busy) → s3-7; unknown role / bad JSON / unknown id → s4-3..s4-5
- other role: direct link as viewer → s1-3; API as editor/viewer → s4-8, s4-9; signed out API → s4-1

## Not user-visible
- `global.menuItems` `show` callback (server.js:6) — internal, its effect is the menu item above
- `el.className = 'toast'`, `el.textContent = text` (static/users.js:3-4) — mechanism of the toast texts above
- `fetch PUT` (static/users.js:13) — the request behind s3-4
- `if (!x)` (server.js:35) — same 404 as `if (!out)`, s4-5
