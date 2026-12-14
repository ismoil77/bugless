# Review — questions (written before reading steps)

Q1 Без входа: GET /profile → 302 на /login (server.js:19) ->
Q2 Без входа: PUT /api/profile → 401 {"error":"unauthorized"} (server.js:37; также :49, :63) ->
Q3 Пункт меню «Профиль» в шапке, имя «Тимур Алиев» в шапке (server.js:5, lib/app.js:23) ->
Q4 Начальное состояние: инициалы «ТА» (пример задачи, server.js:9,20), «Удалить фото» скрыта (server.js:24), «Сохранить» неактивна (server.js:30), счётчик «160» (profile.js:13) ->
Q5 Счётчик уменьшается при вводе «О себе» (profile.js:13); maxlength 160 не даёт ввести 161-й (server.js:29) ->
Q6 «Сохранить» активна после изменения и снова неактивна, если вернуть прежнее значение (profile.js:11,14) ->
Q7 Сохранение: «Профиль сохранён», исчезает через 3 с, «Сохранить» снова неактивна (profile.js:33-36) ->
Q8 После сохранения новое имя сразу в шапке без перезагрузки (задача; в коде нет — баг profile.js:32-36) ->
Q9 Перезагрузка: имя и «О себе» на месте (server.js:43, :27,:29) ->
Q10 Имя: 1 символ → `Имя: от 2 до 30 символов`; 2 символа проходит (server.js:41) ->
Q11 Имя: 30 проходит, 31 → ошибка (server.js:41) ->
Q12 Имя с пробелами по краям обрезается (server.js:39, profile.js:32); «   А  » → ошибка после trim ->
Q13 После ошибки: «Сохранить» снова активна, введённое не пропало (profile.js:29) ; ошибка очищается при следующей отправке (profile.js:23) ->
Q14 «О себе» 160 проходит; 161 через API → 422 `Не длиннее 160 символов` (server.js:42) ->
Q15 Загрузка PNG: фото вместо инициалов, «Удалить фото» видна, без «Сохранить» (profile.js:47-48); после перезагрузки фото на месте (server.js:20) ->
Q16 Загрузка JPEG проходит (server.js:51,55) ->
Q17 GIF → `Только PNG или JPEG`, фото прежнее (server.js:51, profile.js:46) ->
Q18 Ровно 2 МБ проходит, 2 МБ+1 байт → `Файл больше 2 МБ` (server.js:52) ->
Q19 Ошибка файла очищается при следующей удачной загрузке (profile.js:40) ->
Q20 «Удалить фото» → инициалы, кнопка скрыта (profile.js:54-58); после перезагрузки инициалы (server.js:64,20) ->
Q21 Инициалы после смены имени — по новому имени (server.js:65 читает из data.json) ->
Q22 Уход со страницы с несохранёнными изменениями → предупреждение браузера; после сохранения — без предупреждения (profile.js:19) ->
Q23 /avatars/нет-такого → 404 `not found` (server.js:70) ->
Q24 Двойной клик «Сохранить»: кнопка неактивна во время запроса (profile.js:24) ->
Q25 Одно слово в имени → одна буква инициалов (server.js:9 slice(0,2)) ->

# Answers (after reading steps)
Q1 s1-1 | Q2 missing → s5-4 added | Q3 s1-2 | Q4 s2-1, s2-2 | Q5 s2-3, s2-5 | Q6 s2-3, s2-4 | Q7 s2-9; 3 s timeout was a 4th thing in s2-9 → moved to s2-10
Q8 s2-10 (likely bug, report) | Q9 s2-11, s2-13 | Q10 s2-6 (1), s2-12 (ok) | Q11 s2-9 (30), s2-7 (31) | Q12 s2-12 (trim); s2-8 duplicate of same trim line
Q13 s2-6, s2-9 | Q14 160 s2-5/s2-9; 161 missing → s5-3 added | Q15 s4-3, s4-4 | Q16 s4-4 | Q17 s4-1 | Q18 s4-3, s4-2 | Q19 s4-3
Q20 s4-5 | Q21 s4-5 (АП) | Q22 s3-1, s2-11 | Q23 s5-2 | Q24 s2-14 | Q25 s5-1 (`<S`, two words) — one-word name not stepped (same slice line)

# Recompute
node: bio text length 160; 160-17=143; 160-10=150; 31/30 chars names; XSS name 28; initials ТА, АП, <S (server.js:9 copied)
curl GET /avatars/nope.png → 404; curl PUT /api/profile no cookie → 401 {"error":"unauthorized"}
PIL: exactly-2mb.png (120,40,160) purple; photo-red.jpg red edge, white centre. Sizes 2097152 / 2097153 vs server.js:52 `>`.

# Mutants
name <2 → <=2: s2-12/s5-1 still pass, caught by none at length 2 exactly — accepted (no 2-char step; report gap). >30→>=30: s2-9. <2→<1: s2-6. trim removed: s2-12.
bio >160→>=160: s2-9. bio check removed: s5-3. size > → >=: s4-3; MAX+1: s4-2. type check removed: s4-1. dirty() always true: s2-4. setTimeout removed: s2-10. beforeunload removed: s3-1.

# Changes vs steps.before-review.json
- s2-8 removed: spaces-only name is the same trim line (server.js:39) that s2-12 already catches; frees a slot.
- s2-9: dropped "(пропадает примерно через 3 секунды)" (4th thing) → moved to s2-10.
- s2-10: now also "через 3 секунды надпись `Профиль сохранён` пропала" (profile.js:36).
- s3-2 removed; its leave-and-return + `Люблю горы` moved into s4-1 do/expect (counter 150 dropped: nothing in code saves on leave).
- s5-3 added: PUT with 161-char bio via console → 422 `{"errors":{"bio":"Не длиннее 160 символов"}}`, nothing saved (server.js:42).
- s5-4 added: request PUT /api/profile without sign-in → 401 `{"error":"unauthorized"}` (server.js:37).
- s5 reordered: s5-1, s5-3 (on profile), s5-2 (leaves page), s5-4.
