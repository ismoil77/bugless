# Inventory: booking-slots (/booking)

## Promises
- P1 Клиент видит 7 вкладок дней (первая сегодня), слоты 09:00–17:30 через 30 мин без обеда, по 2 места, прошедшие сегодня скрыты → s1-1, s1-12
- P2 Запись: сообщение, «Мои записи», не больше 3 активных, не дважды на одно время, сервер проверяет сам → s1-3, s1-4, s1-5, s1-6, s1-7, s1-8, s2-5
- P3 Отмена с подтверждением не позже чем за 2 часа (сервер тоже); менеджер видит имена, отменяет любую запись в любое время; клиенты чужих имён не видят → s1-9, s1-10, s2-1, s2-2, s3-1, s3-2, s1-1, s1-11
- P4 Лист ожидания на полный слот; освободившееся место получает первый в листе, у него `из листа ожидания` → s1-12, s1-13, s3-3, s3-4

## Texts
- `Запись` (пункт меню), `Запись на приём` → s1-1
- `Мои записи` (только у клиента, у менеджера блока нет) → s1-3, s3-2
- Вкладки `вс`…`сб`, `дек.`: `пн, 14 дек.` … `вс, 20 дек.` → s1-12; остальные месяцы `янв.`, `февр.`, `мар.`, `апр.`, `мая`, `июн.`, `июл.`, `авг.`, `сент.`, `окт.`, `нояб.` → report: Not settled (only December is reachable on the stand)
- `tab active` / aria-pressed — CSS class of the selected tab; `.tab`/`.tabs` have no styles in style.css → report: Not settled (no CSS for `.tab.active`: the chosen tab is not visibly highlighted)
- `Свободно: N` → s1-1, s1-5, s1-10, s1-12, s3-1
- `Записаться` → s1-1, s1-3
- `Вы записаны` → s1-3, s1-12, s3-4
- `Вы записаны на ${slotLabel}` → s1-3, s2-5
- `Мест нет` (disabled button, client; text, manager; API 409) → s1-7, s1-12, s1-13, s3-3
- `В лист ожидания` → s1-13
- `Вы в листе ожидания` (toast and text) → s1-12, s1-13
- `Отменить` → s1-3, s1-9, s3-1
- `Отменить запись: ${what}?` → s1-9, s3-1
- `Запись отменена` → s1-10, s3-1
- `Отменить уже нельзя` → s2-1, s2-5
- `из листа ожидания` → s3-4
- `Лист ожидания: ${names}` → s3-2, s3-3
- `Записей нет` → report: Could not prepare (every login that can sign in has bookings; reaching zero needs cancelling all)
- `На сегодня свободного времени больше нет` → report: Could not prepare (needs the stand clock after 17:30)
- toast hides after 3000 ms → s1-3

## API branches
- 401 `Войдите` (all /api/booking*) → s3-6; GET /booking signed out → 302 /login → report: no step (shared code, budget)
- POST /api/booking 403 `Менеджер не записывается на приём` → s3-5; same on /waitlist → report: same branch, no step
- 400 `bad_json` (both POSTs) → report: no step (budget; not reachable from the page)
- 400 `Нет такого времени` (time not in grid: 13:00) → s1-8; date outside 7 days → report: no step (same message, budget)
- 400 `Это время уже прошло` → report: no step (budget; page hides past slots)
- 409 `Вы уже записаны на это время` (checked first) → s1-6
- 409 `Мест нет` (checked before limit) → s1-7
- 409 `Не больше 3 записей одновременно` (`mine.length >= LIMIT`, 3rd allowed s1-4, 4th refused s1-5) → s1-4, s1-5; counts cancelled bookings (no status filter, server.js:71) → s2-5 Likely bug (Алия: отменённая вт 12:00 из данных + отменённая в s2-5 вт 10:00)
- 201 + label → s1-3
- DELETE 404 `Запись не найдена` (missing or not active) → s2-4
- DELETE 403 `Это не ваша запись` → s2-3
- DELETE 200: no 2-hour check on the server for clients (server.js:90-103) → s2-2 Likely bug
- Manager may cancel any time → s3-1 (11:00, less than 2 hours ahead)
- waitlist 409 `Вы уже записаны на это время` → report: no step (page shows `Вы записаны` instead; same text checked in s1-6)
- waitlist 409 `Есть свободные места — просто запишитесь` → s1-14
- waitlist 409 `Вы уже в листе ожидания` → s1-15
- waitlist 201 → s1-13
- promote(): picks the NEWEST waitlist entry (`b.at.localeCompare(a.at)`, server.js:85) → s3-3, s3-4 Likely bug
- promote(): no check of the promoted client's 3-booking limit → report: Not handled

## Numbers / boundaries
- CAPACITY 2: `free <= 0` → full → s1-12, s1-13; `free > 0` → s1-1
- LIMIT 3: 3rd ok → s1-4, 4th refused → s1-5
- CANCEL_BEFORE 2 h (`>=` on the page): 12:30 at 10:10 → 2h20m → `Отменить` s1-4; 12:00 → 1h50m → `Отменить уже нельзя` s2-1; exact-minute boundary → report: Not settled (clock runs)
- DAYS 7 → s1-1
- grid `m <= 17:30`, lunch `13:00 <= m < 14:00` → s1-1 (12:30 then 14:00, last 17:30); first 09:00 on a future day → s1-12
- today's past slots filtered (`start > now`) → s1-1

## Controls
- `Записаться` disabled while the request runs, re-rendered after load → s1-5 (active again after refusal)
- `В лист ожидания` never disabled → report: Not handled (double click sends two requests)
- confirm cancel → s1-9 (Отмена keeps), s1-10 (OK)

## Not there
- no `catch` around fetch in `call`/`load` (static/booking.js:28-32, 124-129) → report: Not handled
- no way to leave the waitlist → report: Not settled
- client JSON has no names (server.js:92-98) → s1-11 (API), s1-1 (page)

## Not user-visible
- `.slice(11)`, `.slice(0, 10)`, `padStart` — id parsing
- `i < DAYS` loop — covered by 7 tabs
- `fetch GET url`, `el.className = 'toast'`, `el.textContent` — internals of toast/call
- `body ? …` — JSON body helper
