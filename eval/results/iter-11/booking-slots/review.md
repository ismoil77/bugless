# Review (second helper)

## 2. Questions (written before reading steps.json)

Intent
- Q1 Menu has «Запись» → /booking, title `Запись на приём` (server.js:4,24) → s1-1
- Q2 7 tabs, first is today `пн, 14 дек.`, last `вс, 20 дек.`; active tab marked (slots.js:31-40, booking.js:38) → s1-1 (active tab has no CSS: report)
- Q3 Slots 09:00–17:30 every 30 min, none 13:00–13:30, 12:30 and 14:00 present, last 17:30 (slots.js:14-15) — on a future day: 16 slots → s1-2 (today), s2-3 (09:00–17:30 on чт)
- Q4 Today's past slots hidden (`start(id) > now`, slots.js:37): at 10:2x first slot today is 10:30; after 10:30 it disappears (on reload) → s1-2 / s1-10; server side s1-11 (new)
- Q5 Capacity 2: `Свободно: 2` / `Свободно: 1` (booking.js:69); full → disabled `Мест нет` (booking.js:50) → s1-2 (`Свободно: 1`, `Свободно: 2`), s2-3
- Q6 Book: toast `Вы записаны на HH:MM, пн, 14 дек.` (booking.js:66) disappears after 3 s; slot then shows `Вы записаны`; booking in `Мои записи` with label (slots.js:28) → s1-4 (toast + 3 s + row), s1-8 (Мои записи, after reload)
- Q7 Booking survives reload (read back from server) → s1-8 (reload added), s1-10, s2-4
- Q8 Limit 3 active: 3rd allowed, 4th `Не больше 3 записей одновременно` (server.js:72) — boundary both sides → s1-4 (3rd, mine=2) / s1-5 (4th, mine=3)
- Q9 Limit counts only ACTIVE bookings — code counts cancelled too (server.js:71 no status filter) → likely bug (Aliya has 2 active + 2 cancelled future) → s2-2 (likely bug, Aliya mine=4)
- Q10 Same time twice `Вы уже записаны на это время` (server.js:69) – page hides button, so API → s1-6
- Q11 Cancel with confirm `Отменить запись: <label>?`; dismissing confirm keeps booking (booking.js:88); OK → `Запись отменена`, removed from Мои записи, free count +1 → s1-8 / s1-9; s3-3
- Q12 2-hour window, page: `>= CANCEL_BEFORE` (booking.js:111): ≥2h → `Отменить`, <2h → `Отменить уже нельзя`; Aliya today 11:00 (<2h), Timur today 12:30 (crosses 2h at 10:30) → s1-2 (2h08m → кнопка), s1-10 (<2h), s2-1
- Q13 2-hour window on server: DELETE has no time check (server.js:90-103) → likely bug, step via API on Aliya's 11:00 → s2-8 (likely bug)
- Q14 Manager sees names per slot, `Отменить` per name, any time, list of waitlist `Лист ожидания: …` (booking.js:74-83) → s3-1, s3-2, s3-5
- Q15 Manager has no `Мои записи` (server.js:23) and cannot book (403 `Менеджер не записывается на приём`, server.js:62/107) → s3-1 (no Мои записи, no `Записаться` — added); 403 → report budget
- Q16 Clients never see other names: GET /api/booking for client has no `booked`/`waiting` (server.js:46-52) → s2-7
- Q17 Waitlist: full slot shows `В лист ожидания`; after click toast `Вы в листе ожидания`, row shows `Вы в листе ожидания` (booking.js:51-57) → s2-3, s2-4
- Q18 Waitlist API refusals: `Есть свободные места — просто запишитесь`, `Вы уже в листе ожидания`, `Вы уже записаны на это время` (server.js:114-116) → s2-5; `Есть свободные места…` → report budget
- Q19 Promotion goes to FIRST in waitlist — code sorts by `at` descending (server.js:85) → likely bug: tomorrow 15:00, Timur (earlier) should get it, code gives Дилшод → s3-4 (likely bug, code picks userId 12)
- Q20 Promoted booking in `Мои записи` with `из листа ожидания` (booking.js:109) → s4-1
- Q21 Promotion respects the limit of 3? (server.js:83-88 no check) → not settled/report → report Not settled
- Q22 Server checks: `Нет такого времени` (bad time 13:00 / 18:00, day+7), `Это время уже прошло` (today 10:00), `bad_json` (slots.js:46-48, server.js:64) → `Это время уже прошло` s1-11 (new); `Нет такого времени`, `bad_json` → report budget
- Q23 DELETE 403 `Это не ваша запись`, 404 `Запись не найдена` (cancelled id) (server.js:94-95) → s1-7; 404 → report budget
- Q24 Unauthenticated: /booking → 302 /login; API 401 `Войдите` (server.js:11-12) → s4-2 (401); 302 → report budget
- Q25 Empty states `Записей нет` (booking.js:106), `На сегодня свободного времени больше нет` (booking.js:98; only after 17:30) → report: Not prepared
- Q26 `Записаться` disabled after click until reload (booking.js:64) / double click → report budget
- Q27 Full slot booking via API → `Мест нет` 409 (server.js:70) → s2-6
- Q28 Manager row shows `Мест нет` text (not a button) for full, `Свободно: N` otherwise (booking.js:75) → s3-2 (`Мест нет`), s3-5 (`Свободно: 2`)

## 3–4. Recomputed (node -e with slots.js and the server's own filters, on a copy of data.json in memory)
- Timur `mine` before s1-4: 2 → 3rd allowed; at s1-5: 3 → `Не больше 3 записей одновременно` (server.js:72). Tue 09:00 free 2.
- Aliya `mine` at s2-2: 4 (ids 1, 2, 3 cancelled, 40 cancelled) → code refuses, intent allows (server.js:71).
- After 10:30: today's first slot `2026-12-14T11:00`; `check("2026-12-14T10:30")` = `Это время уже прошло`; `check("2026-12-21T09:00")` = `Нет такого времени`.
- `12:30` − 10:31 ≥ 2h: false → `Отменить уже нельзя` (booking.js:111).
- promote on tue 15:00 picks userId 12 (Дилшод) — sort by `at` descending (server.js:85); intent: Тимур (at 48h ago).
- GET /api/booking (Timur, Aliya sessions from steps): 7 tabs `пн, 14 дек.`…`вс, 20 дек.`, 13 slots today at 10:22, 16 on other days; client slot keys id/time/start/free/mine/waitlisted (no names). Sessions in `request` valid.
- Labels: `slots.label("2026-12-15T15:00")` = `15:00, вт, 15 дек.`.
- Mutants: CAPACITY±1 → s1-2; LIMIT±1 or `>=`→`>` → s1-4/s1-5; lunch `<`→`<=` → s1-2 (14:00); `<= 17:30`→`<` → s1-2; CANCEL_BEFORE 1h/3h → s1-10/s1-2; promote removed → s3-4; dup check removed → s1-6 (would answer the limit); past check removed → s1-11 (would answer the limit); names leaked to client → s2-7. Exact-instant edges `>=`/`>` survive (not reachable by hand).

## 5. Counts (after fixes)
- s1-2: rows list, Мои записи list = 2. s1-4: toast, 3 s, row = 3. s1-8: list after reload, dialog text, kept after «Отмена» = 3. s1-10: first row, 15:30 row, `Отменить уже нельзя` = 3. s3-1: no Мои записи, no `Записаться`, Тимур + `Отменить` = 3.
- Before: s1-4 had 4 (toast, 3 s, row, Мои записи); s1-10 had 4 (+ `16:00` button, already shown in s1-2).

## 6. Critics
- Strict tester: server check of past slots had no step (intent: «все правила проверяет и сервер») → s1-11. New booking never read back after reload → s1-8. Manager without booking buttons not stated → s3-1.
- Runner: s1-4 and s1-10 had 4 things → fixed. Timing windows are tight (data prepared 08:24 UTC); listed in report.
- Code auditor: all quoted texts found in code (`--check` ok); response bodies pretty-printed by the bugless page, `{"error": "…"}` form matches.
- Second pass: nothing new.

## 7. Changes against steps.before-review.json
- s1-2: was slot rows only → now slot rows + «Мои записи» (merged old s1-3, same page, same moment; frees a step).
- s1-3: removed (merged into s1-2).
- s1-4: was toast + 3 s + row + new entry «between» (4 things) → toast + 3 s + row `Вы записаны`; the entry order moved to s1-8.
- s1-8: was dialog text + kept after «Отмена» → now reload first, three entries in order (read-back of the s1-4 booking from the server, Q7), dialog text, kept.
- s1-10: dropped `16:00` `Отменить` (4th thing, already in s1-2).
- s1-11: new — POST today `10:30` after 10:30 → `400` `Это время уже прошло` (slots.js:47, Q22/Q4; was report budget).
- s3-1: dropped `Свободно: 1` (manager `Свободно` shown in s3-5), added «no `Записаться` button» (Q15).
- inventory.md and report.txt updated accordingly.
