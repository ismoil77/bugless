# Review questions (written before reading the steps)

## Intent
Q1 Menu item «Запись» opens /booking (heading `Запись на приём`)? -> s1-1 (server.js:4, :24)
Q2 7 tabs, first = today `пн, 14 дек.`, last `вс, 20 дек.`; tab label format? -> s1-1 (slots.js:10, :31-41)
Q3 Day grid: 09:00..17:30 every 30 min, no 13:00/13:30 (16 slots on a full future day; first 09:00, last 17:30)? -> s1-2 lunch gap + last 17:30, s1-7 09:00 on вт (slots.js:12-19)
Q4 Today: past slots hidden (clock 10:10 -> first slot 10:30)? -> s1-2 09:00-10:00 hidden (slots.js:37)
Q5 Slot with 2 free shows `Свободно: 2`, 1 free `Свободно: 1` + `Записаться`? -> s1-2, s1-6, s1-7 (booking.js:69)
Q6 Full slot: disabled `Мест нет` (client) + `В лист ожидания`; manager sees `Мест нет` text? -> s1-6, s1-10 client (booking.js:50,53); s4-3 manager (booking.js:75)
Q7 Book: toast `Вы записаны на HH:MM, <day label>` (intent example form), slot shows `Вы записаны`, booking in `Мои записи`, survives reload? -> s1-4 toast+slot (booking.js:66,48), s1-5 reload
Q8 Limit 3 active: 3rd active booking allowed (exactly at limit), 4th refused `Не больше 3 записей одновременно` (UI and API 409)? -> s1-4 3rd ok, s1-7 4th refused (server.js:72)
Q9 Cancelled bookings must not count to the limit (server.js:71 counts all statuses) -> likely bug? -> s3-2 expects intent; Likely bug server.js:71 (already in report)
Q10 Same time twice: `Вы уже записаны на это время` (API 409; page shows `Вы записаны` instead of button)? -> s1-2 page, s2-2 API (server.js:69)
Q11 Cancel with confirm `Отменить запись: <label>?`; dismissing confirm keeps booking; accept -> toast `Запись отменена`, gone from Мои записи after reload, slot free +1? -> s1-8 dismiss, s1-9 accept (booking.js:88-91)
Q12 2h window both sides: booking >=2h ahead has `Отменить`; <2h ahead shows `Отменить уже нельзя` (Aliya today 11:00)? -> s1-3, s3-1 (booking.js:111)
Q13 Server refuses client cancel within 2h (DELETE has no time check) -> likely bug, API step? -> s3-3 (now reads back after reload); Likely bug, DELETE has no time check
Q14 Manager: names of booked in each slot, `Отменить` per name, any time (incl. <2h); waitlist line `Лист ожидания: ...`? -> s4-1, s4-2 (<2h), s4-3 waitlist line (booking.js:77-83)
Q15 Client never sees others' names (page and API GET has no names)? -> s1-2 page, s2-1 API (server.js:43-49)
Q16 Client DELETE of another's booking: 403 `Это не ваша запись`; nonexistent/cancelled id 404 `Запись не найдена`? -> 403 s2-7 (server.js:93); 404 missing -> report (limit 25)
Q17 Waitlist: join full slot -> toast `Вы в листе ожидания`, row shows `Вы в листе ожидания`; second join 409 `Вы уже в листе ожидания`; join on free slot 409 `Есть свободные места — просто запишитесь`? -> join s1-10, free slot s2-6; duplicate missing -> report (limit 25)
Q18 Promotion: on cancel, FIRST in waitlist (Тимур, earlier `at`) gets the place; code sorts descending -> last (Дилшод) gets it -> likely bug? -> s4-4 expects Тимур; Likely bug server.js:85 (in report)
Q19 Promoted booking appears in `Мои записи` with `из листа ожидания`, and leaves the waitlist? -> s4-4, s4-5 (booking.js:109)
Q20 Manager POST /api/booking -> 403 `Менеджер не записывается на приём`; manager page has no `Мои записи`? -> page s4-1; API 403 missing -> report
Q21 API rule checks: past slot `Это время уже прошло`, wrong time/off-grid/beyond 7 days `Нет такого времени`, full slot `Мест нет` via API? -> s2-3, s2-4, s2-5; beyond-7-days branch (slots.js:48) missing -> report
Q22 Promotion ignores the 3-limit / same user conflicts (not in intent) -> report Not settled? -> report Not settled
Q23 Double click `Записаться` disabled while request; `В лист ожидания` not disabled -> Not handled? -> s1-4 / report Not handled
Q24 Fully booked day (day+3) — every slot full; empty-state text `На сегодня свободного времени больше нет` only when today has no slots (not reachable at 10:10)? -> s1-10; empty state -> report
Q25 Unauthenticated: /booking -> /login, API 401 `Войдите`? -> missing -> report

## Claims checked (step order)
- s1-1 7 tabs from app clock Mon 14 Dec: slots.js:31-38; labels slots.js:10. ok
- s1-2 filter start>now slots.js:37; 11:00 free 1 (Алия id1), 12:00 mine (Тимур id39, prepare.js). ok
- s1-3 my sorted server.js:53-56; 12:00 is <2h at 10:1x -> booking.js:116; 16:00 вт -> button. ok
- s1-4 button disabled on click booking.js:64; toast 3 s booking.js:17; slot booking.js:48. WAS 4 things (toast, 3 s, slot, new row) -> row moved out, s1-5 shows it after reload.
- s1-5 current=0 after reload booking.js:7; three rows sorted. ok
- s1-6 10:00 Алия free 1, 12:00 cancelled id3 free 2, 15:00 full + waitlisted booking.js:50-51, 16:00 mine. ok
- s1-7 Тимур future bookings 12:00,16:00,15:30 = 3 -> server.js:72. ok
- s1-8 confirm text booking.js:88 with slots.label. ok
- s1-9 toast booking.js:90; cancelled 15:30 -> free 2. ok (cancelled 15:30 still counts to Тимур's limit, no later step depends on it)
- s1-10 day+3 full (seed.js), waitlist POST server.js:111-117. ok
- s2-1..s2-7 bodies match server.js:62-72, 93, 113; slots.js:46-47. sessions verified with GET. ok
- s3-1 ok. s3-2 intent (bug server.js:71). s3-3 WAS no read-back ("запись не отменена" not visible) -> now reloads Мои записи.
- s4-1 relies on s3-3 intended state (Алия 11:00 stays), consistent. s4-2 confirm booking.js:79. s4-3 waitlist array order. s4-4/s4-5 intent (bug server.js:85).

## Things per expect (after fixes)
s1-4: message+text, disappears after 3 s, slot `Вы записаны` = 3
s3-3: refusal, row still in Мои записи = 2
