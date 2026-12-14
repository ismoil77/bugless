# Review of eval-11 (profile settings)

## Questions (written before reading steps.json)

Intent
- Q1 /profile shows name, «О себе» with counter, photo upload, «Удалить фото»; menu link `Профиль` (server.js:5,17-32). → s1-1, s1-2
- Q2 Plain state example: user without photo sees initials `ТА` from `Тимур Алиев` (server.js:9,20). → s1-1
- Q3 Photo saved immediately after file choice (no «Сохранить»): photo shown, «Удалить фото» appears; survives reload (profile.js:39-49, server.js:47-59). → s3-1, s3-2
- Q4 PNG accepted (avatar.png) and JPEG accepted (cat.jpg) (server.js:51). → s3-1 (PNG), s3-2 (JPEG)
- Q5 Non PNG/JPEG refused `Только PNG или JPEG` (gif/svg) (server.js:51, profile.js:46). → s3-5 (svg), s3-6 (gif)
- Q6 Size boundary: exactly 2 МБ accepted, 2 МБ+1 byte refused `Файл больше 2 МБ` (server.js:52, `>`). → s3-3, s3-4
- Q7 After an upload error: file input cleared, old photo/initials kept (profile.js:45-46). → s3-4
- Q8 «Удалить фото»: initials in place of photo, button hidden; after reload still initials (profile.js:51-58, server.js:61-65). → s3-7, s3-8
- Q9 Initials after a rename reflect the new name (server.js:64 uses fresh currentUser). → s3-7 (`Я` after rename to Ян), s2-8 (`АМ`)
- Q10 Name 2–30: 2 ok / 1 refused; 30 ok / 31 refused `Имя: от 2 до 30 символов` (server.js:41). Name is trimmed before counting (server.js:39). → s2-5 (1), s2-10 (2), s2-6 (30), s2-4 (31); trim s2-5, s2-10
- Q11 «О себе» ≤160: browser maxlength stops typing at 160, counter shows `0`; server 161 refused `Не длиннее 160 символов` via API (server.js:29,42). → s2-11 (browser 160) + missing server 161 → added s2-12
- Q12 Counter = 160 − length, initially `160` (empty bio) and changes as you type (profile.js:13). → s1-2, s2-1, s2-2, s2-11
- Q13 «Сохранить» disabled initially, enabled after change, disabled again if value returns to original, disabled after success, enabled again after error (profile.js:11-14,24,29,34). → s1-2, s2-1, s2-2, s2-4, s2-6
- Q14 After success: `Профиль сохранён`, disappears after 3 s; field shows trimmed name (profile.js:32-36). → s2-6, s2-10
- Q15 Saved name/bio survive reload (server.js:43). → s2-8
- Q16 New name immediately in header after save (intent) — code does not update `.me` (lib/app.js:23, profile.js:32-36 no header update) → likely bug. After reload header shows it. → s2-7 (likely bug, in report), s2-9/s4-3 after reload
- Q17 beforeunload warns on unsaved change; no warning after saving / no changes (profile.js:19). → s2-3, s2-8
- Q18 Error text cleared on the next submit (profile.js:23). → s2-7
- Q19 Signed out: /profile → redirect /login (server.js:19). → s4-2
- Q20 API without session → 401 `{"error":"unauthorized"}` (server.js:37,49,63). → s4-1 (upload 401 via page); PUT/DELETE 401 → report Not handled
- Q21 /avatars/<missing> → 404 `not found` (server.js:70). → missing: inventory Not user-visible; no room in 25 steps
- Q22 Double click on «Сохранить»: button disabled during request (profile.js:24). → report (request instant on local stand)
- Q23 Validation errors only under the right field (data-for name/bio) (profile.js:28). → s2-4

Not handled in code (report only, check report lists them)
- N1 No catch around fetch in profile.js:25,43,52 (network down → nothing shown, button stays disabled after save failure).
- N2 DELETE response not checked for res.ok (profile.js:52-58).
- N3 Old avatar files never deleted from uploads/ (server.js:55-56, 63).
- N4 Server name check counts UTF-16 units (emoji) — not settled.
- N5 No overflow-wrap for long bio/name in header (style.css).
- N6 Photo type decided by Content-Type header only, not file content (server.js:50).

## Recompute (node -e, initials/length from server.js:9,39-42)
- `анна мария Штауфенберг-Ростовая` 31 → refused; `…-Ростова` 30 → ok, initials АМ; `  Я  ` trim 1; `  Ян  ` trim 2, initials Я; `<img src=x onerror=alert(1)>` 28, initials `<S`; `Тимур Алиев` → ТА
- 161-char text: length 161, first 160 end with ` конец!`, counter 160-160=0; `Люблю горы` 10 → 150
- files: exactly-2MB.png 2097152 (not > MAX → ok), 2MB-plus-1-byte.png 2097153 (> MAX → 413); colours checked: avatar.png blue, cat.jpg orange, exactly-2MB green, +1 red
- big.gif type image/gif → type check first (server.js:51) → `Только PNG или JPEG`

## Mutations
- `<2`→`<=2`: s2-10; `<2`→`<1`: s2-5; `>30`→`>=30`: s2-6; `>30`→`>31`: s2-4; trim removed: s2-5/s2-10
- `bio>160`→`>=160`: s2-11 (save fails, reload keeps «Люблю горы»); `>160`→`>161`: s2-12 (was: survives)
- `>MAX`→`>=MAX`: s3-3; MAX+1: s3-4; type/size order swapped: s3-6; jpeg branch removed: s3-2
- slice(0,2)→(0,3) or no toUpperCase: s2-8; stale name in DELETE initials: s3-7
- update() after 422 removed: s2-4; dirty compare broken: s2-2; beforeunload removed: s2-3; name field not set to out.name: s2-10
- fileError not cleared on change: s3-5; file.value not cleared: s3-1/s3-4; removeBtn.hidden: s3-1/s3-7; error not cleared on submit: s2-7

## Things per step (strict)
- s1-2 was 4 (name, bio empty, counter, button) → fields as list + counter + button = 3
- s2-9 was 4 (no popup, header, field, initials) → no popup + list of places + initials = 3
- others ≤ 3

## Critics
- Strict tester: server bio 161 branch had no step (only maxlength) → s2-12. `/avatars` 404 `not found` no step (limit reached).
- Runner: s1-2, s2-9 overloaded → fixed.
- Code auditor: all quoted texts found in server.js / profile.js / lib/app.js; header claim in s2-7 contradicts code but intent says it → Likely bug already in report.

## Changes against steps.before-review.json
- s1-2: was «Имя …; О себе пустое, рядом счётчик 160; Сохранить неактивна» (4 things) → list of fields + counter + button (3)
- s2-9: was no popup; header and field; initials (4 things) → places as a list (3)
- s2-12 (new): console PUT with bio 161 → `422`, `Не длиннее 160 символов`, bio unchanged after reload (server.js:42; Q11; mutation `>161` survived before)
- inventory.md: lines for `Не длиннее 160 символов`, bio limit and check order now point to s2-12
