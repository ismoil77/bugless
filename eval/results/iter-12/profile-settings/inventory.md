# Inventory: profile page

## Promises
P1 Страница /profile: имя (2–30), «О себе» до 160 со счётчиком; сохраняются кнопкой «Сохранить» → s2-3, s2-5..s2-13
P2 Фото PNG/JPEG до 2 МБ сохраняется сразу после выбора; «Удалить фото» → вместо фото инициалы → s4-1..s4-5
P3 После сохранения новое имя сразу видно в шапке → s2-10 (likely bug), s2-13
P4 Уход со страницы с несохранёнными изменениями → предупреждение браузера → s3-1, s4-1, s2-11 (нет предупреждения после сохранения)

## Texts
- `Профиль` (menu item, title, h1) server.js:5,22 → s1-2, s2-1
- `Удалить фото` server.js:24 → s2-2, s4-3, s4-5
- `Имя` label server.js:27 → s2-1
- `О себе` label server.js:29 → s2-1
- `Сохранить` server.js:30 → s2-2..s2-9
- `Имя: от 2 до 30 символов` server.js:41 → s2-6, s2-7
- `Не длиннее 160 символов` server.js:42 → s5-3 (API via console; no `.error[data-for="bio"]` on the page, report)
- `Только PNG или JPEG` server.js:51 → s4-1
- `Файл больше 2 МБ` server.js:52 → s4-2
- `not found` server.js:70 → s5-2
- `Профиль сохранён` profile.js:35, cleared after 3000 ms profile.js:36 → s2-9, s2-10 (gone after 3 s), s2-12, s2-14

## Numbers / boundaries
- name.length < 2 (server, after trim) server.js:41: 2 ok / 1 fails → s2-6 (1), s2-12 / s5-1 (ok values)
- name.length > 30 server.js:41: 30 ok / 31 fails → s2-9, s2-7
- name trimmed on server, field set to trimmed value profile.js:32 → s2-12 (s2-8 removed in review: same trim line)
- bio maxlength=160 in browser server.js:29; server bio.length > 160 server.js:42 → s2-5 (browser), s2-9 (160 saved), s5-3 (161 → 422)
- counter 160 - length profile.js:13 → s2-1 (160), s2-3 (143), s2-5 (0), s2-12 (143), s4-1 (`Люблю горы` after leaving)
- MAX_AVATAR 2*1024*1024, `>` on Content-Length server.js:52: 2097152 ok / 2097153 fails → s4-3, s4-2
- accept="image/png,image/jpeg" server.js:24; server checks Content-Type server.js:51 → s4-1 (GIF via "All files"), s4-3 (PNG), s4-4 (JPEG)
- initials: first letters of first 2 words, upper-case server.js:9 → s2-2 (ТА), s2-13 (АП), s4-5 (АП), s5-1 (<S)
- readBody limit MAX_AVATAR, 413 too_large lib/app.js:111 → Not user-visible (browser always sends Content-Length for a File)

## Branches / routes
- GET /profile without sign-in → 302 /login server.js:19 → s1-1
- PUT /api/profile, POST/DELETE /api/profile/avatar without sign-in → 401 unauthorized server.js:37,49,63 → s5-4 (PUT; POST/DELETE same check)
- u.avatar ? img : initials, remove hidden server.js:20,24 → s2-2 (no photo), s4-4 (photo after reload), s4-5
- GET /avatars/:file, missing → 404 server.js:68-70 → s5-2; png/jpeg content type server.js:71 → s4-3, s4-4
- PUT ok → 200 {name,bio}, field and initial updated profile.js:32-33 → s2-9, s2-12
- !res.ok → errors into .error[data-for], `if (el)` profile.js:27-28 → s2-6; bio has no element → report
- if (!f) return profile.js:42 → Not user-visible (cancelling the picker changes nothing)
- f.type || 'application/octet-stream' profile.js:43 → s4-1 (unknown type ends in the same 422), report
- DELETE → initials from current stored name server.js:64 → s4-5

## Control states
- Сохранить: initially disabled (dirty=false) → s2-2; enabled after change → s2-3; disabled again when value returned to initial (same value) → s2-4; disabled during request profile.js:24 → s2-14; after error enabled (update) → s2-6; after success disabled → s2-9, s2-14
- Name errors cleared on each submit profile.js:23 → s2-9
- file error cleared on each change profile.js:40 → s4-3
- file.value = '' after each upload profile.js:45 → s4-2..s4-4 (the next pick fires again)
- Удалить фото: hidden without photo → s2-2, s4-2; shown after upload → s4-3; shown after reload with photo → s4-4; hidden after delete → s4-5
- beforeunload when dirty profile.js:19 → s3-1, s4-1 (leave confirmed); not when clean → s2-11

## Missing / gaps
- Header name `.me` (lib/app.js:22) is not updated by profile.js after save (profile.js:31-36) → s2-10, report: Likely bugs
- Initials div not updated after name save (only after reload) → s2-13, report: Not settled
- No catch on fetch / res.json() (profile.js:25-26, 43-44, 52-53): network down leaves Сохранить disabled, no message → report: Not handled
- No busy state for upload or delete; no confirmation on Удалить фото profile.js:51 → report: Not handled
- Server trusts Content-Type, not file content server.js:50-51 → report: Not handled
- Old avatar files not deleted on replace/delete server.js:54,64 → report: Not handled
- Name length in UTF-16 units (emoji = 2), initials take w[0] (half an emoji) server.js:9,41 → report: Not handled
- No media query for 360 px in style.css → report: Not settled
- After sign-in user lands on `/` (global.homePath not set), not back on /profile → s1-2, report: Not settled
- /avatars/:file served without sign-in server.js:68 → report: Not settled
- XSS: name escaped by esc() server.js:20,27, lib/app.js:22 → s5-1
- Logout then Back: no cache headers → report: Not handled

## Not user-visible
- `global.menuItems` change server.js:5 is covered by s1-2; file naming `u<id>-<time>.<ext>` server.js:53 — internal
- 413 `too_large` from readBody — not reachable from the page (Content-Length check runs first)
