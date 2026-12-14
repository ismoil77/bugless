# Review of steps.json (eval-11, article comments)

## Questions (written before reading steps.json)

Intent
- Q1 List shows author, date+time, text for each prepared comment (4 rows: Борис/Анна/Борис/Анна, texts), order = data order (server.js:26, comments.js:17-20, when() comments.js:4) ->
- Q2 Header `Комментарии (N)` with N = number of comments; +1 after send, -1 after delete; survives reload (server.js:31, comments.js:60,78) ->
- Q3 Form: textarea maxlength 500, counter `0/500` at start, `N/500` while typing (server.js:28, comments.js:70) ->
- Q4 Limit 500: exactly 500 accepted (counter 500/500, sent); 501 cannot be typed/pasted (browser cuts) (server.js:28 maxlength) ->
- Q5 Server limit: 501 chars via API -> 422 `too_long` (server.js:39,47) ->
- Q6 Own comment < 15 min: `Изменить` visible; save -> text changed + `изменено`; reload keeps both (server.js:13, comments.js:22,52,19) ->
- Q7 Own comment > 15 min: no `Изменить`, `Удалить` stays (server.js:13) ->
- Q8 Window edge from the inside: page opened while editable, used after 15 min -> toast `Время на изменение вышло`, button gone (comments.js:49) ->
- Q9 PUT outside window via API -> 403 `edit_window_closed` (server.js:62) ->
- Q10 Delete own: confirm `Удалить комментарий?`, OK -> row gone, counter -1, reload keeps (comments.js:56-60, server.js:71-81) ->
- Q11 Delete cancel in confirm -> comment stays, counter same (comments.js:56) ->
- Q12 Moderator: `Удалить` on every comment, no `Изменить` on others' (server.js:14,13) ->
- Q13 Other user sees no buttons on someone else's comment (server.js:13-14) ->
- Q14 Other user DELETE via API -> 403 `forbidden` (server.js:77) ->
- Q15 Other user PUT via API -> 403 `forbidden` (server.js:61) ->
- Q16 Line breaks kept: stored (server trims only ends) and shown on page as separate lines (CSS has no white-space:pre-wrap -> likely bug, style.css) ->
- Q17 Guest: sees list, no buttons, `Войдите, чтобы комментировать` link to /login instead of form (server.js:29) ->
- Q18 Guest API POST/PUT/DELETE -> 401 `unauthorized` (server.js:45,57,73) ->

Code / facts.md
- Q19 `Отправить` disabled at start and for whitespace-only text; enabled with text (server.js:28, comments.js:70) ->
- Q20 After send: textarea cleared, counter `0/500`, button disabled, new row at end with author/time (comments.js:73-80) ->
- Q21 Send error branch: toast `Не удалось отправить` + button re-enabled (comments.js:76) — only via server refusal; reachable? ->
- Q22 Edit with empty text -> 422 empty -> toast `Комментарий пустой`, edit stays open (comments.js:50, server.js:38) ->
- Q23 Edit other error -> `Не удалось сохранить` (comments.js:50) ->
- Q24 Delete error -> `Не удалось удалить` (comments.js:58) ->
- Q25 Toast disappears after 3 s (comments.js:11) ->
- Q26 Edit opens textarea with old text, button `Сохранить`, `Удалить` hidden while editing (comments.js:39-45) ->
- Q27 Edit textarea maxLength 500 (comments.js:40) ->
- Q28 PUT/DELETE 404 `not_found` (server.js:60,76) ->
- Q29 Text trimmed on save (server.js:37) ->
- Q30 Date format ru-RU short `dd.mm.yyyy, hh:mm` (comments.js:4) ->
- Q31 Text is shown as text, not HTML (textContent comments.js:20; JSON escape server.js:33) ->
- Q32 author '—' branch (server.js:18): unreachable from UI (users are never deleted) -> Not user-visible
- Q33 edited comment keeps original createdAt in list; window counts from createdAt not editedAt (server.js:13,66) ->
- Q34 Double click on `Отправить` -> one comment (comments.js:73) ->
- Q35 No catch on fetch (comments.js:47,57,74) -> Not handled
- Q36 No cancel for edit (comments.js:39-53) -> Not handled / Not settled
- Q37 No article check on POST (server.js:43-52): comment to /api/articles/999 saved -> Not handled
- Q38 After login from the guest link, redirect to `/`, not back to article (lib/app.js:73) -> Not settled
- Q39 Edit button only disappears on reload / click, no timer (comments.js) -> Not settled vs "потом кнопка пропадает"
- Q40 Comment 4 prepared "8 min ago" at 08:23:47 UTC, window closes 08:30:47 UTC: stale by the time a person runs -> data timing

## Answers
Q1 s1-1 (list of 4 rows, author+text; format example) | Q2 s1-1, s2-6, s2-12, s2-14, s2-16, s3-2 | Q3 s2-1, s2-4, s2-5 | Q4 s2-11 (500/500, Ж cut), s2-12 (500 sent)
Q5 s5-3 (501 x Ж, checked: len 501) | Q6 s2-2, s2-16 | Q7 s2-1 (`Две ложки` only Удалить) | Q8 s2-15 | Q9 s2-15 (via page; API branch same line server.js:62)
Q10 s2-14, s2-16 | Q11 s2-13 | Q12 s3-1 (rows now named) | Q13 s2-1 | Q14 s5-2 | Q15 s5-1 | Q16 s2-6 (likely bug, report) | Q17 s1-1, s1-2
Q18 POST 401 via page s4-1; PUT/DELETE 401 -> report (step limit) | Q19 s2-1, s2-4, s2-5 | Q20 s2-6, s2-7 | Q21 s4-1 | Q22 s2-9 | Q23 missing -> report (step limit)
Q24 s3-3 (DELETE 404) | Q25 s2-9 | Q26 s2-3, s2-8 | Q27 report (Not settled) | Q28 DELETE s3-3, PUT -> report | Q29 s2-8 | Q30 s1-1 | Q31 s2-10
Q32 Not user-visible | Q33 s2-15 (time shown = createdAt) | Q34 s2-12 | Q35-Q39 report | Q40 prepared item "Если окно прошло" + report Prepared line

## Mutants
- maxlength 500->499: s2-11 fails; server `>`->`>=`: s2-12 fails; server 500->501: s5-3 fails; trim removed: s2-4/s2-8 fail
- canEdit owner check removed: s2-1, s3-1 fail; PUT forbidden check removed: s5-1 (would answer edit_window_closed) fails
- canDelete admin removed: s3-1/s3-2 fail; owner removed: s2-1 fails; confirm ignored: s2-13 fails
- total +1/-1 removed: s2-6/s2-14 fail; area cleared / counter reset removed: s2-7 fails; disabled=false on error removed: s4-1 fails
- window 15->16: s2-15 fails (pressed at shown time +16 = 15:13..16:12 real). Window 15->14 and `<`->`<=`: survive (person's timing is per minute; comment 4 is 8 min old in s2-2). Not strengthened: a comment at 14+ min cannot be kept fresh for a person who starts later.

## Claims checked against code
- s1-1 date format: node toLocaleString ru-RU short -> `14.12.2026, 08:15` (UTC) / `14.12.2026, 11:15` (MSK), comments.js:4
- s2-5: node ('  '+'Первая строка'+'\n'+'Вторая строка').length -> 29
- s2-11: text-501.txt length 501, slice(0,500) ends `КОНЕЦ`, trimmed 500 -> accepted (server.js:39)
- counts in order: 4 (data.json) -> 5 (s2-6) -> 6 (s2-12) -> 6 (s2-13) -> 5 (s2-14, s2-16, s3-1) -> 4 admin (s3-2); Anna's open page stays 5 (s3-3, comments.js:58 returns before -1)
- s2-15: c in the open editor is the PUT answer of s2-2 (edited true), comments.js:49 -> row with `изменено`, only Удалить
- s3-3: DELETE of an already deleted comment -> 404 -> `Не удалось удалить` (server.js:76, comments.js:58)
- s4-1: /logout clears only the cookie (lib/app.js:77); POST without cookie -> 401 -> `Не удалось отправить`, field kept, button re-enabled (comments.js:76)
- s5: Anna's API sid checked with GET /article/1 -> `<span class="me">Анна</span>`
- step counts: all expects at <= 3 things; --check: bugless: ok

## Critics
- strict tester: PUT 401/404 (`Не удалось сохранить`) and window 15->14 not caught; reported, step limit 25 reached
- person: `…` inside quoted texts (prepared 501 item, s2-13) was ambiguous -> fixed; s3-1 named no rows -> fixed
- code auditor: no claim contradicts code except s2-6 (intent, likely bug in report)

## Changes against steps.before-review.json
- prepared «Текст 501 символ»: was `СТАРТ чай чай …КОНЕЦЖ` (ellipsis inside a quote) -> now starts with `СТАРТ`, first 500 end on `КОНЕЦ`, 501st is `Ж` (review-guide §7, no `…` in quotes)
- s2-13 do: was `СТАРТ чай чай…` -> "строки, которая начинается с `СТАРТ`" (same reason)
- s2-16 expect: `<img …>` row had no buttons named -> now `Изменить` и `Удалить` (still inside 15 min: created at s2-6, reload at s2-16 about 8 min later; server.js:13) — Q6 reload of own editable row
- s3-1 expect: was "во всех пяти строках только Удалить" -> now the five rows named (author, text, `изменено`), each only `Удалить` (rows per role, Q12)
