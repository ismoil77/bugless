# Review questions (written before reading steps)
Q1 Guest on /article/1: list visible (author, date, text) + `Войдите, чтобы комментировать` instead of form (server.js:29) ->
Q2 Header `Комментарии (N)` with N from data (server.js:31) ->
Q3 Each role sees list rows: author, date/time (ru-RU short, comments.js:4), text; buttons per row (Анна/Борис/Модератор) ->
Q4 New form defaults: empty, `0/500`, `Отправить` disabled (server.js:28) ->
Q5 Typing updates counter, button enabled; only spaces keeps disabled (comments.js:70) ->
Q6 maxlength 500: 500 accepted, 501st char not typed (server.js:28) ->
Q7 Send: new row appended, count +1, field cleared, `0/500`, button disabled (comments.js:77-80) ->
Q8 Reload after send: comment persisted, still count ->
Q9 Line breaks preserved after send and reload (intent; no white-space CSS -> likely bug) ->
Q10 Own fresh comment: `Изменить` + `Удалить`; other's: none (non-admin) (comments.js:22,28) ->
Q11 Edit -> `Сохранить`, text changed, `изменено` shown, survives reload (server.js:68) ->
Q12 Edit with empty text -> `Комментарий пустой` (comments.js:50) ->
Q13 Edit window: inside (<15) works; outside -> `Время на изменение вышло`, button disappears (server.js:13,62; comments.js:49) ->
Q14 After 15 min reload: no `Изменить` on own comment (server.js:13) ->
Q15 Delete own: confirm `Удалить комментарий?`; cancel keeps; OK removes, count -1; reload (comments.js:56-60) ->
Q16 Moderator: `Удалить` on every comment, no `Изменить` on others; deletes other's (server.js:14) ->
Q17 API without login 401 `unauthorized` (server.js:45) ->
Q18 API PUT other's comment 403 `forbidden`; DELETE other's by non-admin 403 (server.js:61,77) ->
Q19 Missing id 404 `not_found` (server.js:60) ->
Q20 Server 500/501 trimmed length: 501 -> 422 too_long, 500 ok (server.js:39) ->
Q21 Same text twice: two comments (no dedup) ->
Q22 Toast disappears after 3 s (comments.js:11) ->

# Answers (after reading steps)
Q1 s1-1, s1-2 | Q2 s1-1 | Q3 s1-1 (guest rows), s2-1 (Анна), s3-1 (Борис), s4-1 (Модератор) | Q4 s2-1 | Q5 s2-3, s2-4 | Q6 s2-9 | Q7 s2-5 + s2-15 (was missing: button inactive after send) | Q8 s2-6 | Q9 s2-6 (likely bug, report) | Q10 s2-1, s3-1 | Q11 s2-7 (now with reload) | Q12 s2-8 | Q13 s2-1 inside, s2-2 outside | Q14 s2-3 | Q15 s2-10 | Q16 s4-1, s4-2 | Q17 s5-1, s2-12..14 | Q18 s5-3, s5-4 | Q19 s5-5 | Q20 s2-9 (500 ok), s5-2 (501 422) | Q21 no dedup in code: no step | Q22 s2-13
Mutants: `>`→`>=` server.js:39 fails s2-9; maxlength 501 fails s2-9 counter; canEdit userId check removed fails s4-1/s3-1; admin in canDelete removed fails s4-1; PUT owner check removed fails s5-3 (body edit_window_closed); send.disabled=false removed fails s2-12; area.value='' removed fails s2-15; trim in input handler removed fails s2-3; total±1 fails s2-5/s2-10.
Recompute: node -e length("Попробую 75 градусов,\nотпишусь.")=31; text-500 500 chars ends "тиши"; text-501 501; s5-2 body 501; date format "14.12.2026, 08:47"; sessions sid -> Анна/Борис/Модератор (GET /article/1 nav). Counts: 4 → s2-5 5 → s2-9 6 → s2-10 5 → s2-12/14 fail 5 → s3-1 5 → s3-2 6 → s4-1 6 → s4-2 5.
Things count: s2-1 was 4 (list, empty field, counter, button), s2-2 4, s2-5 4 (+missing button state), s2-8 4.

# Changes vs steps.before-review.json
- s2-1: dropped "пустое поле" (counter `0/500` shows it), 4 → 3 things.
- s2-2: toast fade after 3 s moved to s2-13, 4 → 3 things.
- s2-5: field/counter moved to new s2-15; s2-15 also checks `Отправить` inactive again after success (comments.js:73, no re-enable on success) — was missing.
- s2-7: now reloads after save, so the edit is read back from server (server.js:67-68).
- s2-8: no reload before edit (done in s2-7); dropped duplicate `изменено`, 4 → 3 things.
- s2-10 + s2-11 merged (cancel then OK on the same comment; header 6 at cancel already shown by s2-9) to free a step for s2-15.
- s2-13: + toast disappears after 3 s (comments.js:11).
