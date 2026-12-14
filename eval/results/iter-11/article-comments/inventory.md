# Inventory: comments under /article/1

## Promises
- P1 Under the article: list (author, date+time, text), heading `Комментарии (N)`, form with 500-char limit and counter → s1-1, s2-1, s2-5, s2-11
- P2 Own comment editable for 15 min after sending, then the button is gone; edited one marked `изменено` → s2-2, s2-15, s2-16
- P3 Delete own; moderator deletes any; line breaks in text are kept → s2-14, s3-2, s2-6
- P4 Guest sees comments, but instead of the form an invitation to sign in → s1-1, s1-2

## Texts
- `Комментарии (` + count (server.js:31), +1 on send (comments.js:78), -1 on delete (comments.js:60) → s1-1, s2-6, s2-12, s2-14, s3-1
- `Отправить` (server.js:28) → s2-1, s2-4, s2-5, s2-7, s4-1
- `Войдите, чтобы комментировать` link to /login (server.js:29) → s1-2
- `изменено` when editedAt set (comments.js:19) → s2-2, s2-10, s2-16
- `Изменить` only when canEdit (comments.js:22-24) → s2-1, s2-2, s2-15, s3-1
- `Удалить` when canDelete (comments.js:28-30) → s2-1, s3-1
- `Сохранить` in edit mode, replaces both buttons (comments.js:43-45) → s2-3, s2-8
- `Время на изменение вышло` on 403 edit_window_closed (comments.js:49) → s2-15
- `Комментарий пустой` on 422 empty for PUT (comments.js:50) → s2-9; for POST unreachable from the page (button disabled for whitespace) → report: Not handled (API only)
- `Не удалось сохранить` on other PUT errors (401/404/422 too_long) (comments.js:50) → report: no step (step limit; too_long blocked by maxLength)
- `Удалить комментарий?` confirm (comments.js:56) → s2-13
- `Не удалось удалить` (comments.js:58) → s3-3
- `Не удалось отправить` (comments.js:76) → s4-1
- toast removed after 3000 ms (comments.js:11) → s2-9

## Numbers and boundaries
- MAX_LEN 500: textarea maxlength (server.js:28) and server `t.length > 500` after trim (server.js:39); 500 passes, 501 cannot be pasted → s2-11, s2-12; server 501 → 422 too_long → s5-3
- Counter `${value.length}/500`, counts untrimmed text incl. spaces and newline (comments.js:70) → s2-4 (`3/500`), s2-5 (`29/500`), s2-11 (`500/500`)
- Counter reset `0/500` after send (comments.js:80) → s2-7
- EDIT_MINUTES 15, `Date.now() - createdAt < 15 min` (server.js:13): inside (comment 8 min old) → s2-2; outside (after 16 min) → s2-15, s2-16
- edit textarea maxLength 500, no counter there (comments.js:40) → report: Not settled
- Date format toLocaleString ru-RU short `14.12.2026, 08:15`, browser time zone (comments.js:4) → s1-1

## Branches and statuses
- POST 401 unauthorized (server.js:45) → s4-1 (page toast)
- POST 422 empty (server.js:47) → report: Not covered, page blocks it
- POST 422 too_long → s5-3
- POST 201 → s2-6
- POST no check that article exists (server.js:43-52) → report: Not handled
- PUT 401 → report (same check as POST, step limit)
- PUT 404 not_found → report (step limit)
- PUT 403 forbidden (not author; also admin) (server.js:61) → s5-1; admin hits the same branch → report
- PUT 403 edit_window_closed (server.js:62) → s2-15
- PUT 422 empty → s2-9
- PUT 200, editedAt set, text trimmed → s2-10; trim visible in edit field → s2-8
- PUT with unchanged text still marks `изменено` (server.js:66) → report: Not settled
- DELETE 401 → report (same check as POST)
- DELETE 404 → s3-3 (already deleted by moderator)
- DELETE 403 forbidden (other user's) (server.js:77) → s5-2
- DELETE 200 own → s2-14; admin any → s3-2
- confirm cancel → s2-13
- `if (form)` guest has no form (comments.js:66) → s1-2
- `author ? … : '—'` (server.js:18) → Not user-visible

## Combinations: role × comment
- guest × any: no buttons → s1-1
- user × own inside window: Изменить + Удалить → s2-1; still after reload → s2-16 (the img-tag row)
- user × own outside window: only Удалить → s2-1 (`Две ложки, не больше.`), s2-16
- user × other's: no buttons → s2-1; API refuses → s5-1, s5-2
- admin × other's: only Удалить, rows named → s3-1; delete works → s3-2

## Control states
- Отправить: initially disabled (server.js:28) → s2-1; spaces only disabled → s2-4; text enabled → s2-5; disabled on submit, stays disabled after success (field empty) → s2-7, s2-12 (double click = one comment); re-enabled after failure → s4-1
- New-comment field: cleared after success → s2-7; kept after failure → s4-1
- Edit mode: field filled with current text, only Сохранить → s2-3, s2-8; stays open on error → s2-9; replaced back by row on success → s2-10; on window closed → row with old text, only Удалить → s2-15
- Сохранить never disabled (double click = two PUTs) → report: Not handled

## Not there
- Line breaks: text in `<p class="text">` via textContent, no `white-space: pre-wrap` in static/style.css → newlines collapse, intent says they are kept → s2-6, report: Likely bugs
- No timer: `Изменить` does not disappear by itself after 15 min, only after reload or a failed save (comments.js:22) → s2-15, s2-16, report: Not settled
- No `catch` on fetch / res.json() (comments.js:47-48, 57, 74-75): network down or a non-JSON 500 leaves Отправить disabled, no message → report: Not handled
- No `overflow-wrap` for long words (static/style.css) → report: Not handled
- Empty list: only `Комментарии (0)`, no hint (server.js:31) → report: Not handled
- No cancel in edit mode (comments.js:44) → report: Not handled
- Login link returns to `/`, not to the article (lib/app.js login redirect) → report: Not settled
- XSS: textContent + `<` escaped in JSON → s2-10

## Not user-visible
- server.js:18 `'—'` author fallback: users cannot be deleted from the app
- comments.js:8-9 toast element class/text: covered through each toast step
- comments.js:17-20 row rendering: covered by s1-1
- comments.js:47, 57, 74 fetch calls: covered through their UI steps
