# Review questions (written before reading steps)
1. Menu has «Напоминания»; /reminders opens with h1, select «Часовой пояс» preselected by user tz (Малика: `Ташкент (UTC+5)`)
2. Malika's list in Tashkent: groups Сегодня/Завтра/Позже with each row (time — title; Позже with dd.mm.yyyy)
3. Successful add: new row in the right group, form fields cleared, error empty; survives reload
4. Empty title (spaces only) -> `Напишите, о чём напомнить` (title checked before date)
5. Empty date -> `Выберите дату и время`
6. Past time (current minute) -> `Нельзя выбрать прошедшее время`; next minute accepted
7. Year edge: same minute a year ahead accepted; a couple of minutes later -> `Не позже чем через год`
8. After an error the typed values stay (form not reset)
9. Delete: confirm `Удалить напоминание?`; Cancel keeps row; OK removes; reload confirms
10. TZ switch to Moscow: times shift -2h and rows move groups (Позвонить маме -> Сегодня, Сдать отчёт -> Завтра); persists after reload
11. Input in Moscow zone: entered time stored as Moscow time (shown same time in Moscow, +2h in Tashkent)
12. Second user (Тимур, Moscow): sees `Напоминаний нет`, none of Malika's rows, select preselected Москва
13. API refusals: DELETE of another user's id -> 200, nothing removed; unauthenticated -> 401 {"error":"unauthorized"}; PUT bad tz -> 422 bad_tz
14. Not signed in: /reminders -> /login
15. Title maxlength 100 in browser (server has no limit)

# Answers
1 s1-1 (server.js:4,16,18-19) | 2 s1-1 (reminders.js:10-18, time.js:18-23; recomputed from data.json UTC) | 3 s2-1, s2-4 (reminders.js:38) | 4 s3-1, s3-2 (server.js:50-51) | 5 s3-3 (server.js:53-54)
6 s3-4 now current minute (was: an hour before, not the edge), s5-4 | 7 s3-5 (+2 min) / s3-6 (current minute) (server.js:57) - was +-1h | 8 s3-3, s3-5 (reminders.js:37)
9 s4-1, s4-2, s4-3 (reminders.js:22-23) | 10 s5-1, s5-2 | 11 s5-2, s5-4, s5-5 | 12 s6-2 (s6-2 had 4 things -> 3)
13 s6-5 + s1-1 (cross-user DELETE, new), s6-6 (401, new); bad_tz -> report (unreachable without session) | 14 s6-1 | 15 s3-7
# Wrong claims fixed
s5-1: list omitted `25.12.2026 07:00` (s3-7) and `14.12.2027 Продлить домен` (s3-6)
s5-4: "(по Ташкенту это час назад)" read as wrong; reworded to the typed digits
