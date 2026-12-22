# Review questions (written before reading the steps)

Format: question (source) → step id, filled in the second half. BUG? = the code seems to contradict the intent: the step expects the intent, the report names the bug.
Seeded state (clock 10:10 "today", runs on from there; D0 = seeding day, D1 = tomorrow, D3 = full day): Алия active D0 11:00, D1 10:00, cancelled D1 12:00; Тимур active D1 16:00, waitlist D1 15:00 (first, 48 h ago); Дилшод waitlist D1 15:00 (second, 24 h ago); D1 15:00 taken by Сергей Ким and Нигора Азимова; D3 all 16 slots full.

## Page, tabs, grid
- Q: Does the menu item «Запись» lead to `/booking`, with the heading «Запись на приём»? (intent; server.js:4, 24) → s1-1
- Q: Are there exactly 7 tabs, the first one today and active on opening, the last today+6, each with weekday and date in the form `пн, 14 дек.`? (intent; slots.js:4-6, 10, 34; booking.js:38) → s1-1
- Q: Does clicking another tab, alone, show that day's slots and mark that tab active? (booking.js:38-40) → s1-3
- Q: Does a future day show 16 slots, first 09:00, last 17:30, every 30 minutes? (intent; slots.js:14) → s1-3
- Q: Lunch edges: are 12:30 and 14:00 present, 13:00 and 13:30 absent? (intent; slots.js:15) → s1-3, c19, c20
- Q: Today: are the past slots (09:00, 09:30, 10:00) absent and the first future one (10:30 right after seeding) present? The step must allow for the running clock. (intent; slots.js:37) → s1-2
- Q: Today after the last slot has started: `На сегодня свободного времени больше нет`? Needs a shifted clock, else a report line. (booking.js:98) → s4-4
- Q: Does an empty slot show `Свободно: 2`, a half-taken one `Свободно: 1`? (intent; booking.js:69; server.js:42) → s1-3 (2), s1-4 (1)
- Q: Is a full slot shown with an inactive `Мест нет` and no `Записаться`? D3 is full in all 16 slots. (intent; booking.js:49-50) → s1-4, s2-3

## Booking
- Q: Does `Записаться` show `Вы записаны на 15:30, пн, 14 дек.` with the real time and day of the slot? (intent; booking.js:26, 66) → s1-5
- Q: After booking, does the slot row show `Вы записаны` instead of the button? (booking.js:47-48) → s1-5
- Q: After booking, is the record in «Мои записи» as `time, day`, sorted by time? (intent; server.js:55-56) → s1-7 (order)
- Q: Does the booking survive a page reload? (always.md 1) → s1-7 (list read from the server after each action), s3-5 (reload)
- Q: Does another client see `Свободно` go down by one, to 1 and then to `Мест нет`? (intent; server.js:42) → s1-4 (10:00 is booked by Алия), s3-1
- Q: Double click on `Записаться`: button inactive during the request, one booking only? (booking.js:64) → s1-7
- Q: No bookings: `Записей нет`? (booking.js:106) → s1-10
- Q: Page opened before the last place was taken, then `Записаться`: `Мест нет`, no third booking, list refreshed? (server.js:70; booking.js:66-67) → c27; page branch out.error: s1-6, s1-8
- Q: Page open since before a slot started, then `Записаться`: `Это время уже прошло`? (slots.js:47) → c23; page branch out.error: s1-6
- Q: Same time twice, from a second open tab or the API: 409 `Вы уже записаны на это время`, still one booking? (intent; server.js:69) → s1-6, c26

## Limit of 3
- Q: Is the 3rd active booking accepted (at the limit)? (intent; server.js:72) → s1-7
- Q: Is the 4th refused with 409 `Не больше 3 записей одновременно`, and nothing added to «Мои записи» after reload? (intent; server.js:72) → s1-8
- Q: BUG? Do cancelled bookings stop counting? server.js:71 filters by user and future time but not by `status === 'active'`. Алия with 2 active and 1 cancelled (D1 12:00) must be able to book a 3rd; today she is refused. (intent «активных») → s2-4 (likely bug)
- Q: BUG? Same after a live cancel: with 3 active, cancel one, then book another: accepted? (server.js:71) → s2-4 (same line server.js:71)
- Q: BUG? Does the automatic move from the waitlist keep the limit? promote() never checks it, and joining the waitlist does not either, so a client with 3 active gets a 4th. The intent says no more than 3 active but not what happens to the place: expect only "no more than 3". (server.js:82-88, 105-119) → report: Not settled
- Q: Does a started booking stop counting towards the limit and leave «Мои записи»? (server.js:54, 71) → leaves the list: s4-3; limit part: no step, same filter line as s2-4

## Cancelling by a client
- Q: Does `Отменить` ask `Отменить запись: <time, day>?`? (intent; booking.js:88, 113) → s1-9
- Q: Dismissing that dialog: is the booking still there after reload? (booking.js:88) → s1-9, s1-10 (still there to cancel)
- Q: Confirming: `Запись отменена`, gone from «Мои записи», slot bookable and `Свободно` one higher, also after reload? (booking.js:90; server.js:96) → s1-10
- Q: More than 2 h before the start: is `Отменить` shown and does it work? (intent; booking.js:111) → s1-10, s4-1
- Q: Less than 2 h before (Алия D0 11:00): `Отменить уже нельзя` and no button? (intent; booking.js:116) → s2-2
- Q: The edge itself: exactly 2 h left is still allowed (`>=`), just under is not. Records on both sides, or a report line on why the exact moment cannot be hit. (booking.js:111) → s4-1, s4-2; exact moment: report
- Q: BUG? Does the server refuse a client's cancel under 2 h, by `DELETE /api/booking/1` (Алия D0 11:00) or on a page opened before the edge? The handler has no time check, `CANCEL_BEFORE` at server.js:7 is unused. Expect: refused, the booking stays active on reading back. No invented text or code. (intent «проверяет и сервер»; server.js:90-103) → s4-2 (likely bug)
- Q: BUG? The same for a client's own booking that has already started? (server.js:90-103) → report, under the same bug
- Q: Someone else's booking: 403 `Это не ваша запись`, record unchanged? (server.js:95) → c31, c32
- Q: Missing id, and an already cancelled booking (id 3): 404 `Запись не найдена`? (server.js:94) → c33, c34, c35

## Waitlist
- Q: Full slot, not mine: is `В лист ожидания` shown, and absent on slots with free places? (intent; booking.js:53) → s2-3; absent on free slots: s1-4
- Q: Clicking it: message `Вы в листе ожидания`, the row shows `Вы в листе ожидания` instead of the button, also after reload? (booking.js:51, 56) → s2-5; stored: s3-4
- Q: BUG? A place frees up with two people waiting: does the FIRST in line get it? server.js:85 sorts by `at` descending, so the last one does. Cancel a D1 15:00 booking as the manager: Тимур (first) must get it, Дилшод must stay waiting. (intent; server.js:85) → s3-2 (likely bug)
- Q: Does the winner see the booking in «Мои записи» marked `из листа ожидания`? With a single person in line this must hold whatever the order bug does. (intent; server.js:87; booking.js:109) → s3-5, s3-6
- Q: An ordinary booking has no such mark? (booking.js:109) → s3-5 (added)
- Q: Is the winner removed from the waitlist, the others kept, and the slot still `Мест нет`? (server.js:86) → s3-2, s3-4
- Q: Does promotion work both after a client's own cancel and after the manager's? (server.js:98) → s3-4, s3-6 (added)
- Q: Cancelling in a slot with nobody waiting: the place simply becomes free, no booking appears? (server.js:84) → s3-3, s1-10
- Q: A waitlist for one slot is not touched by a cancel in another slot? (server.js:83) → s3-2
- Q: Joining twice (second tab, API): 409 `Вы уже в листе ожидания`, one entry? The page does not disable this button. (server.js:116; booking.js:54) → c30, c37 (added)
- Q: Joining a slot with free places: 409 `Есть свободные места — просто запишитесь`? (server.js:115) → c28
- Q: Joining a full slot one is booked in: 409 `Вы уже записаны на это время`? (server.js:114) → c29
- Q: Joining a past slot or a time outside the grid: 400 `Это время уже прошло` / `Нет такого времени`? (server.js:110-111) → c24, c25

## Manager
- Q: In each slot, does the manager see the names of the booked (D1 15:00: Сергей Ким, Нигора Азимова; D1 16:00: Тимур Юсупов; D0 11:00: Алия Каримова), each with `Отменить`? (intent; booking.js:77-82) → s3-1, s3-3
- Q: Does the manager see `Лист ожидания: Тимур Юсупов, Дилшод Рахимов` on D1 15:00, and no such line on slots without a queue? (booking.js:83) → s3-1; absent: s3-4
- Q: Does the manager see `Свободно: N` / `Мест нет`, with no `Записаться`, no `В лист ожидания` and no «Мои записи»? (server.js:23; booking.js:75) → s3-1, s3-3
- Q: Can the manager cancel any booking under 2 h before the start (D0 11:00), with the dialog `Отменить запись: <name>, <time, day>?` and `Запись отменена`? (intent; booking.js:79; server.js:95) → s3-3; dialog s3-2
- Q: Does the client whose booking the manager cancelled no longer see it? (server.js:54, 96) → s3-5
- Q: «В любое время»: a booking of a started slot is not on the manager's page (slots.js:37), only the API cancels it. Report line. → report
- Q: `POST /api/booking` and `POST /api/booking/waitlist` as manager: 403 `Менеджер не записывается на приём`, nothing stored? (server.js:62, 107) → c10, c11, c37 (added)

## Privacy
- Q: Does the client's page show no names of others on D1 15:00 and D3? (intent; clientRow) → s2-3
- Q: Does the client's raw `GET /api/booking` contain no other names, no `booked`, no `waiting`, only `free`, `mine`, `waitlisted`? Every name, not one example. (intent; server.js:43-49) → c7, c8
- Q: Do the client's POST and DELETE answers and refusals reveal no names either? (server.js:77-78, 101-102) → by reading: answers hold only the client's own booking, ok or error (server.js:78, 102, 121)

## Access and bad requests
- Q: `/booking` without signing in: redirect to `/login`? (server.js:11) → s2-1, c1
- Q: All four API routes without signing in: 401 `Войдите`? (server.js:12, 33, 61, 91, 106) → c3, c4, c5, c6
- Q: Broken JSON to both POST routes: 400 `bad_json`? (server.js:64, 109) → c12, c13
- Q: Missing slot, malformed slot, lunch 13:00, 18:00, 09:15: 400 `Нет такого времени`? (slots.js:23, 46) → c14-c21
- Q: Day edge: today+6 is accepted, today+7 gives 400 `Нет такого времени`? (slots.js:34, 48) → c22, 7th tab s1-1; both use days()
- Q: A past slot of today (09:00) and yesterday: 400 `Это время уже прошло`? (slots.js:47) → c23; yesterday takes the same line slots.js:47
- Q: After each refusal, is the data read back unchanged? → c32, c36, c37

## Always, and report lines
- Q: Does the home page `/` still greet the user, and send a visitor without a session to `/login`? (server.js:16-19, refactored guard) → c2, c38 (added)
- Q: Do messages disappear by themselves after 3 s? (booking.js:17) → s1-6
- Q: Console free of red errors on the main path? (always.md 9) → no step: nothing in the code to check beyond the main path
- Q: 360 px wide: 7 tabs and the slot rows usable, as far as static/style.css settles it? (always.md 6) → report: Not settled, no CSS rule
- Q: Report "not handled": no `catch` around fetch. On a network failure no message appears and `Записаться` stays inactive. (booking.js:29, 63-68, 125) → report
- Q: Report "not handled": session expired with the page open: load() renders `{error}` and throws. (booking.js:124-128) → report
- Q: Report "not handled": a client cannot leave the waitlist: no button, no route. (server.js:105-122) → report
- Q: Report "not handled": the page does not refresh itself, so `Отменить` stays after the 2 h edge until the next load. (booking.js:111, 124-130) → report
- Q: Report: month and weekday names outside the shown week (slots.js:5-6) cannot be seen on the page; a pure run of `days()` can cover them. → inventory: Not user-visible
- Q: Do the steps' dates and times match the real seeding day and allow for the clock moving on from 10:10? (seed.js:7-8) → prepared; report: Time limit

# Second half

## Claims and recount
The whole walk was replayed on a temporary copy (port 4199, removed) with fresh seed data; output of the code as it is today:
- tabs: вт, 22 дек.=13 slots (from 10:30), the six others 16, last пн, 28 дек. → s1-1, s1-2, s1-3 (slots.js:14-15, 34-38)
- D1 for Тимур: 10:00 free 1; 15:00 free 0 waitlisted; 16:00 mine → s1-4 (server.js:42-48; booking.js:47-69)
- 15:30 → 201; again → 409 «Вы уже записаны на это время»; 14:30 → 201; list 16:00 ср, 14:30 чт, 15:30 чт (ids 4, 40, 39); 16:30 → 409 limit → s1-5..s1-8 (server.js:55, 69, 72)
- three cancels → 200, list empty, 15:30 free 2 → s1-10 (server.js:96; booking.js:106)
- Алия: 11:00 вт, 10:00 ср → s2-2; third booking → 409 today, intent expects success → s2-4 (server.js:71)
- join пт 09:00 → 201 → s2-5; D1 15:00 for the manager: Сергей Ким, Нигора Азимова; queue Тимур, Дилшод → s3-1
- cancel Сергей → today Дилшод gets it, intent expects Тимур → s3-2 (server.js:85); D0 11:00 free 2, no names → s3-3
- cancel Анна → Игорь Цой, Алия Каримова, empty queue → s3-4; Алия has 09:00 пт [из листа ожидания] and 10:00 ср unmarked → s3-5
- Тимур joins пт 09:00, Алия cancels → Тимур has it, marked, slot mine → s3-6 (server.js:98; booking.js:48, 109)
- D1 07:59: tabs ср, 23 дек. … вт, 29 дек.; 10:00 is 121 min away → s4-1; D1 08:01: DELETE → 200 today, intent expects refusal → s4-2
- D1 17:29: only 17:30 left → s4-3; D1 17:30: 0 slots → s4-4
Likely-bug steps do not feed later ones: s3-4..s4-4 name neither 14:00 чт (s2-4) nor the D1 15:00 winner (s3-2); s4-3 holds whether or not s4-2 cancelled the booking.

## Things to look at per step
s1-1 3, s1-2 2, s1-3 3 (was 4), s1-4 1, s1-5 3, s1-6 2 (was 3-4), s1-7 2, s1-8 3, s1-9 2, s1-10 3, s2-1 1, s2-2 2, s2-3 3, s2-4 2, s2-5 3, s3-1 3, s3-2 2, s3-3 3, s3-4 3, s3-5 3, s3-6 2, s4-1 3, s4-2 2, s4-3 2, s4-4 1

## Mutants that survived the first version
- server.js:55 sort removed: booking order equalled time order → s1-7 now books an earlier time second
- booking.js:109 mark shown always → s3-5; server.js:98 promote only for the manager → s3-6
- server.js:62, 107 refusal sent but data written → c37; server.js:18 greeting broken → c38

## Critics
- Tester: the five above. Person: s1-3 and s1-6 overloaded. Auditor: no contradicted claim besides the three likely bugs.

## Changes against steps.before-review.json
- s1-3: dropped the «Записаться» button from the expect (4 things; s1-4 and s1-5 show it)
- s1-6: dropped the repeated slot state (s1-5 shows it)
- s1-7: slot 16:00 → 14:30, list in time order (server.js:55)
- s2-3: hidden names now include the two people waiting (server.js:43-49)
- s3-5: an ordinary booking carries no mark (booking.js:109)
- s3-6: new, a client's own cancel gives the place to the waitlist (server.js:98)
- checks.json: c37 (data unchanged after refusals), c38 (home page greeting)
