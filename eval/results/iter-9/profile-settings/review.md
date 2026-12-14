# Review questions (written before reading steps)

Q1 Unauthenticated /profile redirects to /login (server.js:18)
Q2 Menu has «Профиль» link; header `.me` shows `Тимур Алиев` (server.js:6, lib/app.js:23)
Q3 Initial page: initials `ТА` shown (no avatar), «Удалить фото» hidden, Save disabled, counter `160` (server.js:20-30, profile.js:14-17)
Q4 Save enabled after edit, disabled again when edit reverted (profile.js:11-15)
Q5 Counter updates as bio typed: 160 - length (profile.js:13)
Q6 Bio maxlength 160: browser stops at 160, counter 0 (server.js:28)
Q7 Name valid save: message `Профиль сохранён`, disappears after 3 s, Save disabled after (profile.js:33-37)
Q8 Name/bio saved survive reload (server.js:41)
Q9 Header shows new name right after save without reload (intent) — code does not update `.me` -> likely bug (profile.js:33-37)
Q10 Name boundary: 1 char refused `Имя: от 2 до 30 символов`, 2 chars ok (server.js:39)
Q11 Name boundary: 30 ok, 31 refused (server.js:39)
Q12 Name trimmed: spaces around kept out, field shows trimmed value; spaces-only/" А " refused (server.js:37, profile.js:33)
Q13 After refusal: form keeps values, Save re-enabled, saved data unchanged on reload (profile.js:28-31)
Q14 Error cleared on next submit (profile.js:23)
Q15 Upload PNG: image shown immediately, «Удалить фото» appears, survives reload (profile.js:44-50, server.js:47-55)
Q16 Upload JPEG works (server.js:50)
Q17 Exactly 2 MB accepted (server.js:49 `>`)
Q18 Over 2 MB refused `Файл больше 2 МБ`, old photo stays (server.js:49)
Q19 SVG (other type) refused `Только PNG или JPEG` (server.js:48)
Q20 Remove photo: initials shown, button hidden, survives reload (server.js:58-62, profile.js:53-60)
Q21 Initials after name change reflect new name (DELETE uses DB name) (server.js:61)
Q22 beforeunload warns with unsaved changes; no warning after save / when reverted (profile.js:19)
Q23 Photo upload does not count as unsaved change (profile.js:11)
Q24 API refusals unreachable from page: PUT bio 161 -> 422 `Не длиннее 160 символов`; unauthorized 401 (server.js:35,40)
Q25 Double click Save: one request, button disabled (profile.js:24)

## Answers
Q1 s1-1 (server.js:18) | Q2 s1-2 | Q3 s1-3, s2-2 | Q4 s2-1, s2-2 | Q5 s2-1 | Q6 s2-3 | Q7 s2-4 | Q8 s2-5, s3-4
Q9 s3-3 (likely bug, profile.js:32-37) | Q10 s3-1, s3-4 | Q11 s3-2, s3-3 | Q12 s3-1, s4-8 (was missing: field trimmed after save)
Q13 s4-11 (refused PUT, reload keeps name) | Q14 s3-3 | Q15 s4-1, s4-2 | Q16 s4-3 | Q17 s4-4 | Q18 s4-5 | Q19 s4-6
Q20 s4-8, s4-9 | Q21 s4-8 | Q22 s2-6, s2-7, s2-5 | Q23 s4-1 | Q24 s4-11, s1-4 (were missing) | Q25 s2-4
## Fixes
- s4-7 merged into s4-8 (rename with leading spaces + delete photo); s4-10 dropped (no-warning-after-save shown by s2-5, greeting by s1-2)
- new s1-4: 401 without login; new s4-11: PUT bio 161 -> 422 + reload
