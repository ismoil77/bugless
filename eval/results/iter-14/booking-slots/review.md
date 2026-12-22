# Questions (written from the intent, the code and facts.md, before reading the steps)

Prepared data seen (seed run 2026-12-22, stand clock 10:10 at seeding; it keeps running, dates are relative to the seed day): Алия = #1 today 11:00, #2 tomorrow 10:00, #3 tomorrow 12:00 cancelled; Тимур = #4 tomorrow 16:00; tomorrow 15:00 full (#5 Сергей Ким, #6 Нигора Азимова), waitlist Тимур (48 h ago), then Дилшод Рахимов (24 h ago); day +3 fully booked.
"BUG" = the code contradicts the intent: the step expects the intent and the report names it.

## Page, tabs, grid
- Q1. Menu item `Запись` opens `/booking` with heading `Запись на приём`? (server.js:4, 21-24) → s1-1, s1-2 (heading → report/inventory: Not user-visible)
- Q2. Exactly 7 tabs, first = today, last = today+6, label = weekday, day, month like `пн, 14 дек.`; no 8th day? (slots.js:4-6,10,34) → s1-2; day 8: check c16
- Q3. Clicking another tab shows that day's slots and marks the tab as chosen? (booking.js:38-40; `tab active`/aria-pressed only, style.css has no rule for `.tab.active`: the chosen tab does not look different → report) → s1-4; no style → report
- Q4. A future day has 16 slots, first 09:00, last 17:30, step 30 min (no 08:30, no 18:00)? (slots.js:14) → s1-4; c12, c15
- Q5. Lunch edges: 12:30 and 14:00 are there, 13:00 and 13:30 are not? (slots.js:15) → s1-4; c13, c14
- Q6. Today's past slots hidden: at the stand's 10:10 the first is 10:30, 10:00 is absent; other days still start at 09:00? (slots.js:37) → s1-3; c17; s1-4
- Q7. Late in the day with no slots left: `На сегодня свободного времени больше нет` (booking.js:98; needs clock after 17:30, else a report line)? → report (clock)

## Slot rows, client
- Q8. Empty slot: `Свободно: 2` and `Записаться`; one place taken: `Свободно: 1` (tomorrow 16:00 seen by Алия)? (booking.js:69, slots.js:3) → s1-5
- Q9. Full slot: disabled button `Мест нет`, no `Записаться`, plus `В лист ожидания` (day +3)? (booking.js:49-53) → s2-4, s4-1
- Q10. Own slot: `Вы записаны`, no `Записаться` (booking.js:47-48)? → s1-5
- Q11. Taking the second (last) place turns the slot into `Мест нет` for another client; a slot goes 2 → 1 → full? (server.js:42,70) → s2-2, s2-3, s2-4

## Booking
- Q12. `Записаться` shows `Вы записаны на 15:30, пн, 14 дек.` with the real time and date of the slot? (booking.js:26,66) → s2-1
- Q13. The new booking is in `Мои записи` with the same label, in time order, and still there after a reload; slot shows `Вы записаны`? (server.js:53-56, booking.js:107-108) → s2-1, s2-5 (reload)
- Q14. Toast disappears after 3 s? (booking.js:17) → s2-1
- Q15. Double click on `Записаться` makes one booking (button disabled during the request)? (booking.js:64) → s2-3 (was: survives, now strengthened)
- Q16. Client with no bookings sees `Записей нет` in `Мои записи`? (booking.js:106) → s3-4
- Q17. Limit: with 2 active the 3rd is accepted; with 3 active the 4th is refused with `Не больше 3 записей одновременно`, and nothing is added? (server.js:6,72) → s2-3, s2-5
- Q18. BUG: the limit counts only ACTIVE bookings: Алия (2 active + 1 cancelled, future) must be able to book a 3rd; the code counts cancelled ones (server.js:71 has no status filter) and refuses → s3-3 (same line)
- Q19. BUG, same line, the other way in: with 3 active, cancel one, then book another: accepted? (server.js:71) → s3-3
- Q20. Past bookings do not count to the limit? (server.js:71 `slots.start(b.slot) > t`) → missing → s2-3, s2-5 with the past booking
- Q21. Same time twice: `Вы уже записаны на это время`, status 409 (from a stale second tab, or the API)? (server.js:69) → c19
- Q22. After cancelling, the same time can be booked again? (server.js:69 activeIn) → not a step: s3-3 is the same line of filter; activeIn also in s3-2
- Q23. Stale page, last place taken meanwhile: `Мест нет` toast / 409, the list refreshes, no third booking in the slot? (server.js:70) → s2-4

## Cancelling, client
- Q24. `Отменить` asks `Отменить запись: 10:00, <день>?`; declining keeps the booking? (booking.js:88) → s3-1
- Q25. Confirming: toast `Запись отменена`, booking gone from `Мои записи`, place free again (`Свободно` +1), still so after a reload? (booking.js:90, server.js:96) → s3-2; reload: s3-4
- Q26. Less than 2 h before the start (Алия, today 11:00 at 10:10): `Отменить уже нельзя` in place of the button? (booking.js:111-116) → s3-5
- Q27. More than 2 h before, same day (today 12:30 at 10:10-10:30): `Отменить` is there; just inside the window (today 12:00): it is not? Exactly 2 h is allowed (`>=`). (booking.js:4,111) → s3-5; exactly 2 h → report
- Q28. BUG: the server also refuses a client's own late cancel: `DELETE /api/booking/1` as Алия less than 2 h before; the booking stays active. The code has no time check (CANCEL_BEFORE at server.js:7 is unused, DELETE at server.js:90-103) and answers 200. Expect only "refused, booking stays": the intent names no code → s3-6
- Q29. BUG, same cause from the page: `/booking` opened before the edge, `Отменить` pressed after it: must be refused (booking.js:111 is computed at render only)? → report (same cause as s3-6)
- Q30. BUG, same cause: client's own past booking must not be cancellable by the API (server.js:90-103)? → report (same cause)

## Waitlist and promotion
- Q31. `В лист ожидания` on a full slot: toast `Вы в листе ожидания`, then the text `Вы в листе ожидания` in place of the button, also after a reload? (booking.js:51-57) → s4-1; read back from the server: s4-5 needs it
- Q32. Joining the waitlist is not a booking: nothing appears in `Мои записи`? (server.js:117) → s4-6: appears only after promotion
- Q33. Tomorrow 15:00: Тимур already sees `Вы в листе ожидания`; Алия sees `В лист ожидания`? (server.js:48) → s1-5; s4-1 for the button
- Q34. BUG: when a place frees, the FIRST in the queue gets it: manager cancels Сергей Ким or Нигора Азимова tomorrow 15:00 → Тимур (48 h) must get it, not Дилшод Рахимов (24 h). promote sorts newest first (server.js:85 `b.at.localeCompare(a.at)`) → s4-3
- Q35. The promoted booking is in that client's `Мои записи` with `из листа ожидания`, and stays after a reload; an ordinary booking has no such mark? (server.js:87, booking.js:109) → s4-6 (unmarked ordinary booking was missing, added)
- Q36. After promotion the slot is still full (`Мест нет`), the promoted person is off the waitlist, and the other one stays in it? (server.js:84-87) → s4-3, s4-5
- Q37. A second freed place goes to the next one in the queue? (server.js:85) → not a step: same line as s4-3
- Q38. Promotion also fires when a CLIENT cancels, not only the manager? (server.js:98) → missing → s3-4 + s4-7
- Q39. Cancel in a slot with an empty waitlist: place just becomes free (`Свободно: 1`), nobody is added? (server.js:84) → s3-2
- Q40. Likely BUG / unsettled: a queued client who already has 3 active bookings is promoted to a 4th; "не больше 3 активных одновременно" is broken (promote has no LIMIT check, server.js:82-88). Joining the waitlist with 3 active is not limited either (server.js:112-118). At least a report line → report: Not settled
- Q41. No way to leave the waitlist in the page or the API: report line? → report

## Manager
- Q42. Manager sees in each slot the names of the booked, e.g. tomorrow 15:00 `Сергей Ким`, `Нигора Азимова`, 10:00 `Алия Каримова`, 16:00 `Тимур Юсупов`, each with `Отменить`? (booking.js:74-82) → s4-2, s4-7
- Q43. Manager sees `Свободно: 2`, `Свободно: 1`, `Мест нет` as plain text, and no `Записаться` / `В лист ожидания`? (booking.js:75,99) → missing → s4-7
- Q44. Manager sees `Лист ожидания: Тимур Юсупов, Дилшод Рахимов` tomorrow 15:00, and no such line for slots without a queue? (booking.js:83, server.js:45) → s4-2; absent: s4-5
- Q45. Manager has no `Мои записи` block? (server.js:23) → s4-7
- Q46. Manager cancels with confirm `Отменить запись: Алия Каримова, 11:00, <день>?`, toast `Запись отменена`; the name disappears and the client no longer has the booking? (booking.js:79,88-90) → s4-4, s4-5
- Q47. Manager can cancel LESS than 2 h before (Алия, today 11:00), where the client cannot? (server.js:95; booking.js:78) → s4-4
- Q48. "В любое время": today's already started slots are not in the manager's page at all (slots.js:37), so those bookings can only be cancelled by the API: report line? → missing → report
- Q49. Manager declines the confirm: the booking stays? (booking.js:88) → s3-1 (same function)

## Privacy and rights
- Q50. A client never sees other names: no names in the page for full slots, and `GET /api/booking` as a client has no `booked`, `waiting`, names or other users' ids (only `free`, `mine`, `waitlisted`)? (server.js:43-49) → c6
- Q51. Not signed in: `/booking` redirects (302) to `/login`? (server.js:11) → c1
- Q52. Not signed in: `GET /api/booking`, `POST /api/booking`, `DELETE /api/booking/1`, `POST /api/booking/waitlist` → 401 `Войдите`? (server.js:12) → c2-c5
- Q53. Client deletes someone else's booking (Алия, #4) → 403 `Это не ваша запись`, booking stays? (server.js:95) → c24
- Q54. Missing id and an already cancelled one (#3) → 404 `Запись не найдена`? (server.js:94) → c25, c26
- Q55. Manager `POST /api/booking` and `/api/booking/waitlist` → 403 `Менеджер не записывается на приём`? (server.js:62,107) → c7, c8

## Server validation (both POST /api/booking and /api/booking/waitlist)
- Q56. Broken JSON → 400 `bad_json`? (server.js:64,109) → c9, c10
- Q57. Not in the grid → 400 `Нет такого времени`: lunch 13:00 and 13:30, 18:00, 09:15, no `slot`, impossible date? (slots.js:45-46) → c11-c15 (impossible date: same answer with or without slots.js:25)
- Q58. Day +7 → 400 `Нет такого времени`, day +6 is accepted? (slots.js:48) → c16; day 7: s2-1
- Q59. Today's past slot (09:00) → 400 `Это время уже прошло`? (slots.js:47) → c17, c18
- Q60. Full slot by `POST /api/booking` → 409 `Мест нет`? (server.js:70) → c20
- Q61. 4th booking by the API with 3 active → 409 `Не больше 3 записей одновременно`? (server.js:72) → s2-5 (same handler)
- Q62. Waitlist for a slot with free places → 409 `Есть свободные места — просто запишитесь`? (server.js:115) → c22
- Q63. Waitlist twice (Тимур, tomorrow 15:00) → 409 `Вы уже в листе ожидания`? (server.js:116) → c23
- Q64. Waitlist for a slot one is booked in → 409 `Вы уже записаны на это время`? (server.js:114) → c21
- Q65. Successful POST → 201 with `label`; waitlist → 201 `ok`; DELETE → 200 `ok`? (server.js:78,121,102) → s2-1, s3-2, s4-1

## Old behaviour and always.md
- Q66. `/` still greets by name when signed in and redirects to `/login` when not? (server.js:16-19, refactored to page()) → s1-1; missing → c27
- Q67. No network / server error: `call` and `load` have no catch, so no message, and `Записаться` stays disabled after a failed fetch (booking.js:28-32,64-67,124-129): report "Not handled in code"? → report
- Q68. Session lost while the page is open: `load` renders the 401 body without `days` and throws (booking.js:124-128): report line? → report
- Q69. Double click on `В лист ожидания` and `Отменить`: buttons are not disabled (booking.js:54,79,113); the server refuses the second (409 / 404): report line or step? → report
- Q70. 360 px: 7 tabs and slot rows fit without overlap (buttons wrap, no nowrap in style.css)? → report: Not settled
- Q71. No red errors in the console on the main path? → not a step: every step would show a broken page
- Q72. Month/weekday names in labels are right for all days shown, incl. a month or year change inside the 7 days? (slots.js:5-6,35) → s1-2; others Not user-visible

# Second half

## Recount
All steps were replayed in order through the real handlers of server.js + slots.js with data.json held in memory (the live stand was not written to by the replay), twice: as the code is, and with the three bugs fixed. With the fixes every number, name and text below matches the steps; without them only s3-3, s3-6 and s4-3 differ, as the report says.
- s1-3 11:00..17:30; s1-4 16 slots, 09:00..12:30, 14:00..17:30; s1-5 free 2 / 1 / 0 waitlisted / mine
- s2-1 [16:00 ср, 15:30 пн]; s2-3 three; s2-4 409 `Мест нет`; s2-5 409 `Не больше 3 записей одновременно`, same three
- s3-2 free 1; s3-3 code 409, fixed 201; s3-4 []; s3-6 code 200 and 12:30 gone, fixed: stays
- s4-7 2 / 1 Анна Петрова / 0 Бобур Ахмедов, Нодир Алиев; s4-3 code: Нигора, Дилшод; fixed: Нигора, Тимур, waiting Дилшод
- s4-5 Лев Миронов, Алия Каримова, queue empty; s4-6 mark only on 10:00, пт, 25 дек.

## Claims against the code (file:line)
- s1-1 server.js:4,18; s1-2 slots.js:4-6,34; s1-3 slots.js:14,37; s1-4 slots.js:14-15; s1-5 booking.js:47-51,69
- s2-1 booking.js:48,66,108, server.js:55; s2-2 booking.js:69; s2-3 booking.js:64,66; s2-4 server.js:70, booking.js:50-53; s2-5 server.js:72
- s3-1 booking.js:88; s3-2 booking.js:90, server.js:96; s3-3 intent (server.js:71 bug); s3-4 booking.js:106; s3-5 booking.js:111-116; s3-6 intent (server.js:90-98 bug)
- s4-1 booking.js:50-56; s4-7 booking.js:74-84, server.js:23,44,87,98; s4-2 booking.js:78-83; s4-3 intent (server.js:85 bug); s4-4 booking.js:90, server.js:95; s4-5 booking.js:79,83; s4-6 booking.js:48,109

## Mutants
- LIMIT 2/4 or `>`: s2-3, s2-5. Past filter removed: s2-3. CAPACITY 1/3: s1-5, s2-4. DAYS 6/8: s1-2, c16. Grid end/lunch ±30: s1-4, c12-c15.
- Client time edge flipped or 1 h / 4 h: s3-5; `>=` to `>`: survives (exact millisecond, report). confirm ignored: s3-1. disabled removed: survived the old s2-3, now fails.
- promote only for a manager: survived, now s4-7. promote order: s4-3. Mark on every booking: survived, now s4-6. Names to clients: c6.

## Things to look at per step (counted by hand)
s1-1 2, s1-2 1, s1-3 2, s1-4 1 list, s1-5 1 list, s2-1 3 (was 4), s2-2 2, s2-3 3, s2-4 3, s2-5 2, s3-1 2, s3-2 3, s3-3 2, s3-4 1, s3-5 1 list, s3-6 1, s4-1 3, s4-7 3, s4-2 1 list (was 2 with a block elsewhere), s4-3 1 list, s4-4 2, s4-5 3, s4-6 3

## Critics
- Strict tester: promotion after a client's cancel, past bookings in the limit, double click, mark on ordinary bookings, manager's view of free slots: fixed.
- Person: s2-1 and s4-2 overloaded: fixed. Order of the walk is fine.
- Code auditor: no invented text; the three bug steps expect only what the intent settles.

## Changes against steps.before-review.json
- s2-1: button `Отменить` dropped from expect (fourth thing; s3-5 shows it).
- s2-3: said one booking and `Вы записаны`; now also the message `Вы записаны на 10:00, ср, 23 дек.` and not `Вы уже записаны на это время` (booking.js:64; the server hides the lost button block otherwise).
- s3-4: now reloads the page after the cancels (Q25).
- s4-7: new; manager's free, half-free and full slots, promotion after a client's cancel (server.js:98), no client controls (Q38, Q43).
- s4-2: sign-in and `Мои записи` moved to s4-7.
- s4-6: ordinary booking has no mark (booking.js:109).
- prepared, restore, prepare.js, data.json: Бобур Ахмедов and queued Нодир Алиев tomorrow 16:00, Тимур's past booking yesterday 10:00.
- checks: c6 also excludes Анна Петрова, Камола Юнусова, Нодир Алиев; c27 `/` without signing in.
