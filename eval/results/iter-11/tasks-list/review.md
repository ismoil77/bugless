# Review of eval-11 (tasks-list)

## Questions (written before reading steps.json)

Q1 Login of Olga lands on /tasks (homePath, server.js:5) — s1-1, s2-2
Q2 Menu has `Главная` and `Задачи` (server.js:4) — s1-4
Q3 /tasks signed out -> redirect /login (server.js:16) — s2-1
Q4 Olga's list page 1: 15 rows `Задача 16`..`Задача 2` newest first, header `Всего: 16`, `Стр. 1 из 2` (server.js:22-36, tasks.js:34-36) — s2-2, s2-3
Q5 Pager: ← disabled on page 1, → enabled; page 2 shows `Задача 1`, → disabled, URL `?page=2` (tasks.js:30,37,38) — s2-3, s2-8, s2-9
Q6 Reload on ?page=2 keeps page 2 (tasks.js:9) — s2-9
Q7 ?page out of range (99 / 0 / abc) clamped, URL rewritten (server.js:36, tasks.js:30) — upper clamp s2-10; ?page=-1 → report (limit)
Q8 PAGE_SIZE boundary: 15 tasks -> pager hidden, 16 -> visible (tasks.js:35, server.js:35 ceil) — s2-11 (15 hidden), s2-14 (16 shown)
Q9 Add: button `Добавить` disabled when empty / spaces only, enabled on text (tasks.js:77, server.js:19) — s1-2
Q10 Add success: new task at top of page 1, field cleared, button disabled again, total +1 (tasks.js:80-86) — s1-3, s1-4, s2-14
Q11 Add from page 2 jumps to page 1 (tasks.js:85) — missing (s2-14 adds from page 1) — not added, limit; low risk
Q12 Add 80 chars ok; 81st char not typable (maxlength=80) (server.js:19) — was missing (add field maxlength only in report) → now s1-3
Q13 API POST 81 chars -> 422 `Не длиннее 80 символов`; empty -> 422 `Введите название` (server.js:45-46) — 81 was missing → now s1-10; empty → report (unreachable from UI)
Q14 Trim on add (spaces around saved trimmed) (server.js:44) — missing, trim not visible; not added
Q15 Double-click Добавить: one task (tasks.js:80) — s1-5
Q16 Done checkbox: line-through, survives reload; uncheck back (tasks.js:46,49, server.js:68) — s2-4, s2-13
Q17 Rename dblclick -> input with old title, focused; Enter saves; reload keeps (tasks.js:61-75, server.js:63-66) — s2-7
Q18 Rename Esc after real edit returns old title (tasks.js:69) — s2-6 (after clearing the text = real change)
Q19 Rename empty -> toast `Название от 1 до 80 символов`, input stays (tasks.js:72, server.js:72) — s2-5
Q20 Rename 81 via API -> 422 same message; 80 via UI ok (maxLength) (server.js:65) — 80 via UI s2-7; 81 via API → report
Q21 Delete: row gone, toast `Задача удалена` + `Отменить`, total -1 (tasks.js:53-57) — s2-10, s2-12
Q22 Undo: task back in its old place with old done/title state; reload keeps (server.js:87-94) — s2-13
Q23 Toast disappears after 5 s; undo no longer possible (tasks.js:23) — s2-11
Q24 Delete last task on page 2 -> page clamped to 1, pager hidden when <=15 (server.js:36, tasks.js:35) — s2-10, s2-11
Q25 Empty state for Ivan: `Задач пока нет — добавьте первую`, no total, no pager (tasks.js:33-35) — s1-1, s1-2
Q26 Isolation: Ivan does not see Olga's tasks; PATCH/DELETE Olga's id -> 404 `not_found` (server.js:62,71,80,84) — s2-2, s1-6, s1-7
Q27 Restore with other userId -> 403 `forbidden` (server.js:91) — s1-8
Q28 API without session -> 401 `unauthorized` (server.js:33 etc.) — report (Not handled)
Q29 Restore bypasses 80-char limit / accepts any body (server.js:89-93) — likely bug/report — s1-9 + Likely bugs
Q30 Undo after id reuse: delete newest (max id) task, add new one, undo -> deleted task lost silently (server.js:49, server.js:92) — likely bug — s2-15 + Likely bugs
Q31 Ivan adding first task: empty text hides, `Всего: 1` (tasks.js:33-34) — s1-3
Q32 No catch around fetches (load, checkbox, delete) -> report Not handled (tasks.js:27,46,54) — report
Q33 Pager visible before first load (server.js:23 no hidden) — report — report (added)

## Mutants (facts.md branch/limit lines)
- server.js:46 `>80`→`>=80`: s1-3 (80 digits refused) fails. `>80`→`>81`: s1-10 fails. Before review both survived.
- server.js:19 maxlength 80→79/81: s1-3 fails (was: survives).
- server.js:65 `>80`→`>=80`: s2-7 fails; `>81`: survives (API only) → report.
- server.js:35/36 ceil→floor / clamp removed: s2-3 (`Стр. 1 из 2`), s2-10 (page 1 after deleting the only row on page 2).
- tasks.js:35 `<2`→`<=2`: s2-14 fails; `<1`: s2-11 fails. tasks.js:37/38: s2-3, s2-8.
- tasks.js:69 Esc removed/saves: s2-6 fails. tasks.js:72 toast removed: s2-5. tasks.js:77/80: s1-2, s1-4, s1-5.
- tasks.js:23 5000→other: s2-5, s2-11. server.js:91 check removed: s1-8. server.js:92: s2-15 (bug).
- filter by userId removed (server.js:28): s2-2 (`Всего: 16`, Ivan's rows absent).

## Recount (node -e simulation of code formulas over data.json + steps, see transcript)
s1-3 total 1; s1-5 total 2; s2-3 Задача 16..2, pages 2; s2-7 row 2 = 80 digits; s2-8 [Задача 1] p2/2; s2-10 page 1, total 15, pages 1; s2-12 14, last Задача 3; s2-13 15, last Задача 2; s2-14 16, top Купить хлеб id 19, pages 2; s2-15 Купить молоко gets id 19 = collision; code gives 16 without Купить хлеб, intent 17 (step expects intent, bug in report).
Ivan sid f443… checked by GET /api/tasks → {"items":[],"total":0} (valid, Ivan).

## Claims check
All quoted texts found in server.js / static/tasks.js (check: bugless ok, no warnings). 404/403 bodies from server.js:71,84,91. s1-2 Enter with disabled default button: no implicit submission (HTML spec), and even then 422 would add nothing.

## Things count
s2-3 and s2-8 had 4 things (rows, page text, ← state, → state): arrows turned into one `- ` list. s1-3 old had 4 (text, no alert, total, empty gone): XSS moved to s1-5 where "буква в букву (не картинка)" is one claim.

## Changes against steps.before-review.json
- s1-3: was XSS text via «Добавить» (+ no alert); now pastes the 81-char string → one row of 80 digits, `Всего: 1`, empty text gone. Why: add field maxlength 80 and server.js:46 80-boundary had no step (Q12).
- s1-5: was `Позвонить маме` double Enter; now the XSS text with double Enter, shown literally, once, above the 80-digit row. Keeps the XSS check, 3 things.
- s1-10 (new, after s1-5): API POST 81 chars → `422` `{"error":"Не длиннее 80 символов"}` (server.js:46, Q13).
- s1-9: expect no longer names the 81-char string (Ivan now has an 80-digit row); now "no row ending in `Ж`", `Всего: 2`.
- s2-2: names Ivan's tasks as `<img ...>` and the 80-digit row instead of `Позвонить маме`.
- s2-3, s2-8: arrow states as one list (4 things → 3).
- inventory.md lines for 80-limit, XSS, P3 updated; report.txt: 2 review lines added.
