# Review questions (written before reading steps)

Q1. Menu link «Напоминания» leads to /reminders; unauth /reminders → /login. — s1-1 (server.js:5,15)
Q2. Malika (Tashkent) sees groups Сегодня/Завтра/Позже with rows "HH:MM — title", Позже with DD.MM.YYYY. — s1-2 (reminders.js:10-17, server.js:34)
Q3. Select «Часовой пояс» preselected with user tz (Ташкент (UTC+5)). — s1-2 (server.js:16)
Q4. Add a valid reminder: appears in right group with entered local time; form cleared (title + date), error cleared. — s2-1 (reminders.js:42-43)
Q5. Added reminder survives reload (stored). — s2-4 reload
Q6. Empty title (and spaces only, trim) → `Напишите, о чём напомнить`, form keeps values. — s3-1, s3-2 (server.js:47-48)
Q7. No date → `Выберите дату и время`. — s3-3 (server.js:51-52)
Q8. Past: current minute / just past → `Нельзя выбрать прошедшее время`; next minute accepted (edge). — was missing (00:01 far in past); now s3-4 refused at now−2 min Tashkent, s6-3 accepted at now+3 min Moscow (server.js:56)
Q9. Tz-dependent past check: a time past in Tashkent but future in Moscow. — s3-4 (Tashkent), s6-3 (Moscow): a wrong offset flips them
Q10. Year edge: now+365d same minute accepted; +1 minute → `Не позже чем через год`. — was missing (13.12.2027 / 15.12.2027 a day off the edge); now s2-4 14.12.2027 00:00 accepted, s3-5 14.12.2027 now+2 min refused (server.js:57)
Q11. Switch tz to Москва: times shift by −2h, «Созвон с Москвой» moves Завтра→Сегодня; persists after reload (select stays Москва). — s4-1, s4-2 (server.js:71-73)
Q12. Input after switch interpreted in Moscow tz (enter time, shows as entered; Tashkent shows +2h). — s4-3, s4-4 (server.js:51)
Q13. Delete: confirm «Удалить напоминание?»; Отмена keeps row; OK removes; reload confirms. — s5-1, s5-2 (reminders.js:21-22)
Q14. Empty state `Напоминаний нет` (all groups hidden). — s6-2 (reminders.js:9), s6-3 hides it again
Q15. Other user's reminder: Timur doesn't see Malika's; DELETE /api/reminders/6 as Malika → 200 own list, Timur's kept. — was missing; now s5-3 console DELETE /api/reminders/6 → 200, s6-1 row still there (server.js:65)
Q16. API 401 `{"error":"unauthorized"}` without session; PUT /api/me/tz bad → 422 `{"error":"bad_tz"}`. — was missing; now s6-4 (401), s4-5 (bad_tz, server.js:73)
Q17. maxlength 100 in browser; no server check → report. — s3-6 + report
Q18. Past reminder (Купить хлеб, yesterday) shown under «Позже» → likely bug. — was "Not settled" and s1-2 expected it under Позже; now s1-2 expects it absent, report Likely bugs (time.js:22)
Q19. Group of a time today vs tomorrow at local midnight (Созвон 00:30 Tashkent = Завтра). — s1-2, s4-1
Q20. Double click / network error: no handling → report. — report Not handled
## Counts (things per expect, after fixes)
s1-1 3; s1-2 3 (select, list, no past row); s5-1 2; s5-2 2; s5-3 2; s2-1 2; s2-2 1; s2-3 3; s2-4 1; s3-1 2; s3-2 3; s3-3 2; s3-4 2; s3-5 2; s3-6 2; s4-1 1; s4-2 2; s4-3 2 (vacuous "error gone" after reload dropped); s4-4 3; s4-5 2; s6-1 3; s6-2 2; s6-3 2; s6-4 2.
## Numbers recomputed with time.js (node -e): Moscow 21:59/22:01 Завтра, 13.12.2027 22:00, 20.12.2026 09:30→11:30 Tashkent; Позже order by UTC.
