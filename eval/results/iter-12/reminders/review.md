# Review — questions (written before reading steps.json)

Q1 Menu link «Напоминания» leads to /reminders (server.js:4)
Q2 Not signed in: GET /reminders → 302 /login (server.js:15); API 401 `{"error":"unauthorized"}` (server.js:42,48,64,71)
Q3 Page defaults: heading «Напоминания», select «Часовой пояс» preselected by user tz (server.js:16,19), placeholder «О чём напомнить», button «Добавить»
Q4 List of prepared data in Tashkent: groups Сегодня/Завтра/Позже in order, rows `HH:MM — title`, Позже with `DD.MM.YYYY ` (reminders.js:10-18)
Q5 Past reminder (id 5, yesterday) grouping: group() has no past branch → shown under «Позже» (time.js:22) — likely bug vs intent
Q6 Empty state «Напоминаний нет» for user with no reminders (olga) (reminders.js:9, server.js:27)
Q7 Add valid → appears in right group, form cleared (form.reset reminders.js:38), error cleared (reminders.js:34)
Q8 Reload after add: persists (server stores UTC)
Q9 Empty title / whitespace → `Напишите, о чём напомнить` (server.js:51)
Q10 Empty date → `Выберите дату и время` (server.js:54); error kept text in fields
Q11 Past boundary `<= now` (server.js:56): current minute refused `Нельзя выбрать прошедшее время`, next minute accepted
Q12 Year boundary `> YEAR` (server.js:5,57): now+365d same minute accepted, +1 minute refused `Не позже чем через год`
Q13 Time zone switch to Москва: times shift −2h, «Позвонить маме» moves Завтра→Сегодня (time.js:14,22); persists after reload (PUT /api/me/tz server.js:69-75)
Q14 After switching tz, input time interpreted in new zone (server.js:52-53)
Q15 bad tz → 422 `bad_tz` (server.js:73)
Q16 Delete: confirm `Удалить напоминание?`; cancel keeps row (reminders.js:22); OK removes; reload confirms
Q17 Another user's reminder id DELETE → 200, nothing removed (server.js:65); olga can't see malika's
Q18 maxlength 100 only in browser (server.js:21); server has no length limit → report
Q19 Same reminder added twice → both kept (no dedupe)
Q20 Error stays after failed submit; cleared on next submit

# Answers
Q1 s2-1 (do) | Q2 s1-1, s1-2; POST/DELETE/PUT 401 same code line → report | Q3 s2-1 | Q4 s3-1 | Q5 s3-1 + report Not settled
Q6 s2-1, s2-8 | Q7 s2-5, s3-3 | Q8 missing → s3-12 now names `21:59 — Проверить почту` (added in s3-4) | Q9 s2-2, s2-4 | Q10 s2-3
Q11 was −2/+5 min (survives an off-by-minutes mutant) → s3-2 current minute, s3-3 +2 min | Q12 was −5/+5 → s3-6 current minute, s3-7 +2 min
Q13 s3-11, s3-12 | Q14 s3-13 | Q15 missing → s3-15 (console PUT, 422 `bad_tz`, tz unchanged after reload) | Q16 s2-7, s2-8 | Q17 s2-6 + s3-1
Q18 s3-10 + report | Q19 s3-8 | Q20 s2-3, s2-5

# Recompute (node -e, time.js functions, now 2026-12-14 13:50 Ташкент)
врач 20:00 Сегодня; почта 21:59 Сегодня; телефон 22:01 Сегодня(Мск)/Завтра(Ташк); мама 23:00 Сегодня(Мск)/Завтра(Ташк); жирный 10:00 Завтра; посылка 13.12 08:00 Позже — s3-11 holds.
2027-12-14 at current minute: at-now <= YEAR → true (s3-6 accepted); today at current minute <= now → true (s3-2 refused).

# Counts
s2-5 had 4 things (group row, empty text gone, error gone, fields empty) → fields-empty dropped (s3-3 shows it). Others ≤ 3.

# Changes vs steps.before-review.json
- s2-5: expect had 4 things incl. «Оба поля формы пустые» → 3 things; form reset still checked in s3-3 (reminders.js:38).
- s3-2: «на 2 минуты раньше» → current minute (server.js:56 `<= now`, edge value).
- s3-3: «на 5 минут позже» → 2 minutes later (first safe value past the edge).
- s3-6: «на 5 минут раньше» через год → current minute (server.js:57 `> YEAR`, edge value).
- s3-7: «на 5 минут позже» → 2 minutes later.
- s3-12: expect only prepared row → also `21:59 — Проверить почту` (an added reminder survives reload).
- s3-15: new — PUT /api/me/tz unknown zone → `422 {"error":"bad_tz"}`, zone unchanged (server.js:73).
