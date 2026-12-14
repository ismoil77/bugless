# Review — questions (written before reading steps.json)

Q1 Menu item `Запись` leads to /booking, heading `Запись на приём` (server.js:53,73) →
Q2 /booking without sign-in redirects to /login (server.js:60); API without sign-in 401 `Войдите` (server.js:61) →
Q3 Tabs: 7 tabs, first today `пн, 14 дек.`, last `вс, 20 дек.`, first active (slots.js:204-213, booking.js:38) →
Q4 Today's past slots hidden: at ~10:10 today starts at 10:30 (slots.js:210) →
Q5 Grid 09:00–17:30 step 30, no 13:00/13:30 on a future day (16 slots, first 09:00 last 17:30) (slots.js:185-192) →
Q6 Free count `Свободно: 2` / `Свободно: 1` (booking.js:69) →
Q7 Full slot: disabled `Мест нет` + `В лист ожидания` (booking.js:49-53) →
Q8 Book: toast `Вы записаны на HH:MM, <day label>` (booking.js:66), toast 3 s (booking.js:17); slot row then `Вы записаны`, free count 1 less →
Q9 Booking in `Мои записи` after reload, sorted by time (server.js:102-105) →
Q10 Limit 3 active: 3rd allowed, 4th refused `Не больше 3 записей одновременно` (server.js:121); limit counts only active — code counts cancelled too (server.js:120, bug) →
Q11 Same time twice via API: 409 `Вы уже записаны на это время` (server.js:118) →
Q12 Full slot via API: 409 `Мест нет` (server.js:119) →
Q13 Past slot via API: 400 `Это время уже прошло` (slots.js:220); off-grid / lunch / 8th day: 400 `Нет такого времени` (slots.js:219,221); bad json 400 `bad_json` →
Q14 Cancel with confirm `Отменить запись: <label>?`; dismissing keeps booking (booking.js:88); OK → toast `Запись отменена`, gone from Мои записи after reload →
Q15 Cancel window: >=2h button; <2h `Отменить уже нельзя` (booking.js:111,116); server must refuse late cancel by client — code has no check (server.js:139-152, bug) →
Q16 Cancel someone else's booking via API: 403 `Это не ваша запись`; missing/cancelled id: 404 `Запись не найдена` (server.js:143-144) →
Q17 Manager: sees names per slot with `Отменить`, `Лист ожидания: ...`, no `Мои записи`, no Записаться (booking.js:74-85, server.js:72) →
Q18 Manager cancels any time (even <2h) (booking.js:79) →
Q19 Manager POST booking/waitlist 403 `Менеджер не записывается на приём` (server.js:111,156) →
Q20 Client never sees others' names: API response has no booked/waiting for client (server.js:92-98) →
Q21 Waitlist join: toast `Вы в листе ожидания`, row then shows `Вы в листе ожидания` (booking.js:51,56) →
Q22 Waitlist again via API: 409 `Вы уже в листе ожидания`; free slot via API 409 `Есть свободные места — просто запишитесь`; already booked 409 (server.js:163-165) →
Q23 Promotion: on cancel, FIRST in queue gets the place — code takes the newest (server.js:134, bug); shown with `из листа ожидания` (booking.js:109), removed from waitlist →
Q24 Empty `Мои записи`: `Записей нет` (booking.js:106) →
Q25 Day without slots `На сегодня свободного времени больше нет` (booking.js:98) — only after 17:30 →
Q26 Double click Записаться: button disabled (booking.js:64) →

# Answers (after reading steps.json)
Q1 s1-1 · Q2 s3-6 (401); 302 → report · Q3 s1-12 (tabs moved there) · Q4 s1-1 · Q5 s1-12 (09:00 first, now full list) · Q6 s1-1, s1-12 · Q7 s1-13 · Q8 s1-3 · Q9 s1-4 · Q10 s1-4/s1-5; cancelled-counted bug → s2-5 (new) · Q11 s1-6 · Q12 s1-7 · Q13 s1-8; past/bad_json/8th day → report · Q14 s1-9, s1-10 · Q15 s1-4/s2-1, server bug s2-2 · Q16 s2-3, s2-4 · Q17 s3-2 · Q18 s3-1 · Q19 s3-5; waitlist 403 → report · Q20 was missing (page-only, survives a server leak) → s1-11 (new API GET) · Q21 s1-13 · Q22 s1-14, s1-15 · Q23 s3-3, s3-4 · Q24/Q25 → report (could not prepare) · Q26 → report

# Checks
- API now 10:14 app time; Timur tue: 09:00 2; 09:30 2; 10:00 1; ...15:00 0 wl; 16:00 1 mine (GET /api/booking with Timur's sid).
- promote sort: node -e → userId 12 (Дилшод) gets the place (server.js:85) — bug confirmed.
- limit count: node -e → aliya mine 4 (incl. cancelled), timur 1.
- label("2026-12-14T15:30") → `15:30, пн, 14 дек.`; check(13:00) → `Нет такого времени`.
- Client JSON contains no names (regex on Timur/Aliya GET: false; manager: true).

# Changes vs steps.before-review.json
- s1-1+s1-2: merged (tabs moved to s1-12; today's rows, `Записаться`, no names now in s1-1) — to free a step for s1-11.
- s1-11: was "Тимур rebooks 12:00 after cancel (limit bug)"; now API GET as Тимур: `my` = 15:30, 16:00 and no names in the response. Reason: Q20 server side was unchecked; and under the intent s1-11 left Тимур at 3 active, so s3-3/s3-4 (promotion to a 4th booking) were not settled by the intent.
- s2-5 (new, after s2-1): Алия cancels вт 10:00, books 14:00 today → expects `Вы записаны на 14:00, пн, 14 дек.` (code refuses: cancelled bookings counted, server.js:71).
- s1-12: was "10:00 Свободно: 1, у остальных Свободно: 2" + two more (4 things); now tabs list + full row list of вт (09:00 first, cancelled 12:00 = 2 free).
- s1-13: dropped "имён нигде нет" (4 things; covered by s1-1 and s1-11).
- s3-4: do now opens tab `вт, 15 дек.` (expect refers to it; after reload today's tab is open).
- --check warning on s1-11 (5 things): recounted by hand = 3 (status, the `my` list, the absent names as one list of one kind).
