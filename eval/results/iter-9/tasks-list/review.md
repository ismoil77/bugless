# Review questions (written before reading steps)

Q1. After sign-in (form /login) the person lands on /tasks (lib/app.js:73 Location homePath, server.js:5)?
Q2. Menu shows «Главная» and «Задачи» (server.js:4)?
Q3. /tasks without session redirects to /login (server.js:16)?
Q4. Olga's list: 15 rows on page 1, newest first (Задача 31 .. Задача 17), header `Всего: 31`, `Стр. 1 из 3`, ← disabled (tasks.js:30-37)?
Q5. Row content: checkbox, title, button «Удалить» (tasks.js:40-58)?
Q6. Add: button «Добавить» disabled while field empty / only spaces (tasks.js:79)?
Q7. Add success: new task on top of page 1, total +1, field cleared, button disabled again (tasks.js:83-88, server.js:39-48)?
Q8. Add when on page 2/3: goes back to page 1 (tasks.js:86 page=1)?
Q9. Add: title trimmed on server (server.js:39)?
Q10. 80 limit: browser stops at 80 (maxlength, server.js:19); exactly 80 saved; 81 via API -> 422 `Не длиннее 80 символов` (server.js:41)?
Q11. Empty title via API -> 422 `Введите название` (server.js:40)?
Q12. Add reload: new task kept after reload?
Q13. Done checkbox: line-through, kept after reload (tasks.js:46-50, server.js:62)?
Q14. Un-done (uncheck) -> line-through gone, kept?
Q15. Rename dblclick -> input with old text, focus, Enter saves, reload keeps (tasks.js:61-75, server.js:58-61)?
Q16. Rename Esc after a real change -> old title back (tasks.js:68)?
Q17. Rename to spaces only -> toast `Название от 1 до 80 символов` (server.js:68), input stays?
Q18. Rename 81 via API -> 422 same message; rename limit 80 in input (maxLength tasks.js:64)?
Q19. Delete -> row gone, total -1, toast `Задача удалена` + «Отменить` (tasks.js:52-56)?
Q20. Undo -> task back at its old place (createdAt kept), total back; reload keeps (server.js:87-94)?
Q21. Toast disappears after 5 s (tasks.js:23); after that undo impossible, delete is final after reload?
Q22. Undo broken when deleted task had the max id and a new task was added meanwhile (id reuse server.js:44 + restore no-op server.js:92) -> likely bug.
Q23. Pager: next/prev, `Стр. 2 из 3`, page 3 has 1 row (Задача 1), → disabled on last page; URL ?page=N and reload keeps page (tasks.js:28-29, 9)?
Q24. ?page=99 clamps to last page; URL rewritten (server.js:33, tasks.js:29)?
Q25. Delete last row on last page -> moves to previous page, pager hides when pages<2 (tasks.js:35)?
Q26. Pager hidden at <=15 tasks (pages<2), shown at 16?
Q27. Ivan: empty state `Задач пока нет — добавьте первую`, no total, no pager; doesn't see Olga's tasks (tasks.js:33-35)?
Q28. Ivan cannot PATCH/DELETE Olga's task: 404 `{"error":"not_found"}` (server.js:66,77)?
Q29. Ivan restore with Olga's userId -> 403 `{"error":"forbidden"}` (server.js:89)?
Q30. API without session -> 401 `{"error":"unauthorized"}` (server.js:29)?
Q31. Double click on «Добавить» -> one task (button disabled during request, tasks.js:82)?
Q32. Error on add -> toast with error, button re-enabled (tasks.js:84)?
Q33. Restore accepts any client title (no length check) -> Not handled; checkbox/delete have no error handling -> Not handled.
Q34. Long title without spaces: no overflow-wrap in style.css -> Not handled.

# Answers
Q1 s1-2 | Q2 s1-2 | Q3 s1-1 | Q4 s1-2,s1-3,s2-3 | Q5 s1-3 | Q6 s4-1 | Q7 s4-2 (top, page 1), s4-3 (field empty, button disabled; was missing, added) | Q8 s4-2
Q9 s4-2/s5-1 | Q10 s4-4 (browser 80), s7-5 (server 81; was missing, added) | Q11 missing -> report (step limit) | Q12 s5-1 reload | Q13 s5-4 | Q14 missing -> report
Q15 s5-1 | Q16 s5-2 | Q17 s5-3 | Q18 input maxLength s4-4, PATCH 81 missing -> report | Q19 s3-1 | Q20 s3-2 | Q21 s3-3 | Q22 s6-1 (likely bug)
Q23 s2-1,s2-2 | Q24 s2-4 | Q25 s3-1 | Q26 s7-1/s7-2 | Q27 s7-1 | Q28 s7-3 (DELETE only) | Q29 s7-4 | Q30 missing -> report | Q31 s4-3 | Q32 report | Q33/34 report

# Claims (recomputed in step order)
31 tasks seed -> pages 15/15/1 (server.js:8 PAGE_SIZE, :35-37). s3-1 delete id1 -> 30, page clamp 3->2 (server.js:36). s3-2 restore createdAt kept -> 31. s3-3 -> 30.
s4-2 +1=31, page=1 (tasks.js:86). s4-3 +1=32 (disabled tasks.js:80). s4-4 80-char slice verified by node, +1=33. s4-5 +1=34 (textContent tasks.js:48). s6-1 intent: 34-1+1+1=35; code reuses id 35 (server.js:49) and restore no-ops (server.js:92) -> 34.
s5-3 counted 4 things (message, 5 s, field open, Esc) -> dropped the 5 s (s3-3 shows it). s4-3 total dropped, list shows no duplicate; s4-4 total 33 still catches a duplicate.
