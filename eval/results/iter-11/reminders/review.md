# Review of the run 2026-12-14-eval-11

Now at review time: 2026-12-14 08:25Z = 13:25 Ташкент = 11:25 Москва.

## 2. Questions (written before reading steps.json)

Q1 (intent; server.js:4, :13-15) Menu has «Напоминания»; /reminders without sign-in → 302 /login; signed in → page with h1 `Напоминания`. → s1-1 (menu in do), s3-1 (302 → `Вход`); h1 not named, same page
Q2 (intent; server.js:16, time.js:2) Select «Часовой пояс» shows Malika's zone `Ташкент (UTC+5)` selected; options `Ташкент (UTC+5)` and `Москва (UTC+3)`. → s1-1, s1-13
Q3 (intent example; reminders.js:10-18, time.js:18-22) Initial list for Malika in Ташкент: groups in order Сегодня / Завтра / Позже with rows `18:00 — Купить хлеб`; `00:30 — Позвонить маме`; `13.12.2026 18:00 — Забрать посылку`, `16.12.2026 01:00 — Оплатить интернет`, `25.12.2026 10:00 — Сдать отчёт`; each with «Удалить». → s1-1 (recomputed with node, see below)
Q4 (server.js:35 filter by userId) Timur's `Тренировка Тимура` not in Malika's list; Timur sees his own only. → s3-2
Q5 (likely bug; time.js:22) A past reminder (yesterday) lands in «Позже» with its date — intent groups only future-meaning Сегодня/Завтра/Позже. → s1-1 shows it; report Not settled (intent does not say what a past one should do)
Q6 (intent: add; server.js:46-59, reminders.js:32-39) Add a valid reminder → appears in the right group with the time entered; form fields cleared (form.reset, :38); error text empty. → s1-2, s1-4
Q7 (intent: stored in UTC, shown in zone; time.js:9,14) The added reminder after reload still shows the same local time (no shift). → s1-3
Q8 (server.js:51) Empty / blank title → `Напишите, о чём напомнить`; fields kept (no reset on error). → s1-5 (trim; mutant without trim → `Выберите дату и время`, step fails)
Q9 (server.js:54, time.js:8) Title filled, date empty → `Выберите дату и время`. → s1-6
Q10 (server.js:56 `<=`) Past: today's current minute or earlier → `Нельзя выбрать прошедшее время`; the next minute → accepted (boundary). → s1-7, s1-8 (`<=`→`<` is an equivalent mutant at minute precision)
Q11 (server.js:57 `>` YEAR) One year ahead minus a minute → accepted; plus a minute / next day → `Не позже чем через год`. → s1-9, s1-10 (YEAR±1 day fails s1-9 or s1-10)
Q12 (server.js:34 err cleared) After an error, a successful send clears the error text. → s1-8
Q13 (server.js:21 maxlength 100) Browser stops at 100 characters; server has no length check → report. → s1-12 (101 chars, node: length 101, slice 100 ends `456`); server → report
Q14 (intent: switch zone; server.js:69-75, reminders.js:42-44) Switch to Москва: times shift −2 h and groups re-sort: `Позвонить маме` 22:30 moves to Сегодня, `Оплатить интернет` 23:00 moves to Завтра. → s1-13
Q15 (server.js:16 selected from u.tz) After reload, Москва stays selected, list still in Moscow time. → s1-14
Q16 (time.js:9 with tz) Entering a time while in Москва is read as Moscow time (e.g. entered 10:00 shows 10:00 in Москва, 12:00 in Ташкент). → s1-15, s1-16
Q17 (reminders.js:22 confirm) Delete → confirm `Удалить напоминание?`; Отмена keeps the row; OK removes it; reload — still gone. → s3-3, s3-4, s3-5
Q18 (reminders.js:9, server.js:27) Empty state `Напоминаний нет` when no items; group headers hidden when a group is empty (reminders.js:12). → s3-4, s3-5
Q19 (server.js:42 etc.) API without session → 401 `{"error":"unauthorized"}`. → s2-3
Q20 (server.js:73) PUT /api/me/tz with an unknown zone → 422 `{"error":"bad_tz"}`. → s2-2
Q21 (server.js:62-66) DELETE of another user's reminder (id 6) → no change for Timur; answer 200 with own list (not 403/404) → report Not handled. → s2-1 + read-back s3-2; report
Q22 (always.md: double click) Button «Добавить» never disabled → report Not handled. → report
Q23 (always.md: network) No catch on fetches (reminders.js:23,35,43,46) → report Not handled. → report
Q24 (always.md: long text) 100 chars without spaces, no overflow-wrap in style.css → report Not settled/Not handled. → report
Q25 (time-dependent data) Report says when the prepared data stops fitting (after 19:00Z / 00:00 Ташкент groups shift). → report (until 23:29 Ташкент)

## 3-4. Claims checked against code
- Recompute (node, time.js + data.json, now 08:30Z, all adds of s1 in order): Ташкент Сегодня 13:31 Проверка даты / 18:00 Купить хлеб / 23:30 Полить цветы; Завтра 00:30, 09:00, 10:00 <img>; Позже 13.12 18:00, 16.12 01:00, 16.12 12:00 Сто символов, 25.12 10:00, 14.12.2027 Через год. Москва: Сегодня 11:31, 16:00, 21:30, 22:30, (23:45 after s1-15); Завтра 07:00, 08:00, 23:00; Позже 13.12 16:00, 16.12 10:00, 25.12 08:00, 14.12.2027. Back in Ташкент Завтра 00:30, 01:45, 09:00, 10:00. All step numbers match.
- POST checks: 13:30 at now 13:30:20 → refused, 13:31 → accepted; 14.12.2027 13:31 → refused, 13:30 → accepted (server.js:56-57).
- s2 session `sid=13348e…` alive: GET /api/reminders with it returns Malika's 5 items; without it 401 `{"error":"unauthorized"}`.
- Texts: all quoted texts found in server.js / static/reminders.js / time.js; `--check` prints no warnings.
- `.error{color:#c00}` in static/style.css settles «красный текст» (s1-5).

## 5. Counting
- s1-2 before: row, title empty + placeholder, date empty, no error = 4 → now 3 (row; both fields empty; placeholder). «Ошибки нет» dropped: there was no error before this step, err clearing is shown in s1-8.
- Others: 1-3 things each.

## 6. Critics
- Strict tester: mutants listed above all fail some step; DELETE of someone else's record caught only by s3-2 read-back → made the link explicit.
- Runner: s1-13 listed 4 rows as if the whole list (Сегодня also has 21:30 Полить цветы and Проверка даты, Завтра 07:00/08:00) → «среди строк». s1-8/s1-10 had `ЧЧ:ММ` inside a quoted text → described in words.
- Code auditor: no claim contradicts the code; no invented message.
- Second pass: nothing new.

## 7. Changes against steps.before-review.json
- s1-2: was 4 things incl. «красной ошибки нет» → 3 things (row, both fields empty, placeholder `О чём напомнить`). Reason: section 5 count.
- s1-8: was quoted `ЧЧ:ММ — Проверка даты` (not a text of the code) and vague position → row with chosen time and `Проверка даты`, first before `18:00 — Купить хлеб` when run before 18:00 Ташкент (recompute above).
- s1-10: was quoted `14.12.2027 ЧЧ:ММ — Через год` → described in words with `14.12.2027` and `Через год`.
- s1-13: was a 4-row list read as the whole list → «среди строк», with which rows moved group (reminders.js:10-18, time.js:22).
- s3-2: added «(запрос Малики в s2-1 её не удалил)» to tie the read-back to s2-1 (server.js:65, Q21).
