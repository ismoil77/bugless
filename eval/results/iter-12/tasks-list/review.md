# Review of eval-12 (tasks list)

## Questions (written before reading steps.json)
Q1 After login (Olga) the browser lands on /tasks (lib/app.js:74, server.js:5 homePath) — menu has «Задачи» (server.js:4) → s1-2 (вход → /tasks); пункт меню «Задачи» → отчёт
Q2 Olga's list in the prepared state: 15 tasks, newest first (Задача 15 on top, Задача 1 at the bottom), «Всего: 15», pager hidden (15/15 = 1 page; tasks.js:35, server.js:35) → s2-1
Q3 Form defaults: empty field with placeholder «Новая задача», «Добавить» disabled (server.js:19) → s1-3
Q4 Spaces only: button stays disabled (tasks.js:77 trim) → s1-3
Q5 Add a task: appears on top, «Всего: 16», pager appears «Стр. 1 из 2», ← disabled, → enabled (16 = PAGE_SIZE+1 boundary; Math.ceil) → s2-2
Q6 After add: field cleared, button disabled again (tasks.js:80,83) → s1-4
Q7 Page 2: «Стр. 2 из 2», → disabled, ← enabled, URL ?page=2, one task (Задача 1) (tasks.js:30,37,38) → s2-3
Q8 Reload on ?page=2 stays on page 2 (tasks.js:9) ; ?page=99 clamps to last (server.js:36) → s2-3 (обновление), s2-4 (?page=5 → 2)
Q9 Title exactly 80 accepted; 81 refused: UI maxlength cuts (server.js:19), API 422 `Не длиннее 80 символов` (server.js:46) → s2-14, s2-15 (80 проходит), s1-8 (81 → 422)
Q10 Empty title via API 422 `Введите название` (server.js:45) → s1-8
Q11 Done checkbox: line-through, kept after reload; uncheck back (tasks.js:45-49, server.js:68) → s2-8, s2-9
Q12 Rename by double click + Enter: new title, kept after reload, position unchanged (createdAt kept) (tasks.js:62-74) → s2-10, s2-11
Q13 Rename Esc after real change: old title back (tasks.js:69) → s2-12
Q14 Rename to empty/spaces: toast `Название от 1 до 80 символов`, input stays (server.js:65,72, tasks.js:72) → s2-13
Q15 Delete: task disappears, toast `Задача удалена` + «Отменить», count -1 (tasks.js:53-56) → s2-5
Q16 Undo: task returns at its old position, count back; after reload still there (server.js:87-94) → s2-6
Q17 Toast disappears after 5 s, without undo the deletion stays after reload (tasks.js:23) → s2-7
Q18 Ivan sees only his tasks: empty state `Задач пока нет — добавьте первую`, no «Всего», no pager (tasks.js:33-35) → s1-2, s1-5
Q19 Another user's id: PATCH/DELETE as Ivan on Olga's task → 404 not_found (server.js:62,83) → s1-6 (DELETE и PATCH)
Q20 Restore with someone else's userId → 403 forbidden (server.js:91) → s1-6
Q21 Not signed in: GET /tasks → redirect /login (server.js:16); API → 401 unauthorized (server.js:33) → s1-1
Q22 Missing id PATCH → 404 → та же строка find, что Q19 (server.js:62,82) → s1-6
Q23 Double click «Добавить»: one task (tasks.js:80) → s2-2
Q24 Undo after a new task took the deleted id: restore skips (server.js:92 some id) — task lost (likely bug) → s2-17 + отчёт
Q25 Restore accepts any body: no title length check / no createdAt → list 500 (server.js:87-94) — report → s1-9 + отчёт
Q26 Rename input has no blur handler (tasks.js:62-75) — report → отчёт (Not settled)
Q27 No catch on fetches, delete ignores res.ok (tasks.js:46,54) — report → отчёт (Not handled)

## Recompute (node -e)
- длины подготовленных строк: 81 и 81; после maxlength 80 конец `7890` и `hij`
- pages = max(1, ceil(n/15)): 0→1, 1→1, 15→1, 16→2, 17→2, 18→2; ?page=5 при 16 → 2; ?page=2 при 15 → 1
- id: Иван 16, `Купить молоко` 17, 81 символ 18, img 19; после удаления 19 новая задача снова 19 → restore пропускает (s2-17). С s1-9 (id 500) — 501/502/503, коллизия та же.
- счётчики s2: 15 → 16 (s2-2) → 15 (s2-5) → 16 (s2-6) → 15 (s2-7) → 16 (s2-15) → 17 (s2-16) → 18 по задаче (s2-17)

## Mutants
- `> 80` → `>= 80`: s2-14/s2-15 (80 не сохранится); `> 80` → `> 81`: s1-8
- pages `< 2` → `< 1`: s2-1 (листалка видна); ceil → floor: s2-2 (16 → 1 стр.)
- prev `<= 1` → `< 1`: s2-2; next `>=` → `>`: s2-3
- replaceState `page > 1` → `>= 1`: s2-5 (адрес `?page=1`)
- нет userId в find PATCH: s1-6 (теперь проверяется), DELETE: s1-6, restore 403: s1-6
- Esc сохраняет: s2-12; ошибка не показывается: s2-13; trim на клиенте убран: s1-3
- empty.hidden всегда false: s1-5; total всегда текст: s1-2

## Changes against steps.before-review.json
- s1-2: было 4 вещи (страница, текст, нет `Всего:`, нет листалки) → 3; листалка при 1 странице — та же ветка, что в s2-1 (tasks.js:35)
- s1-4: было 5 вещей → строка, поле очищено, кнопка неактивна; `Всего: 1` и исчезнувший текст пустого списка перенесены в s1-5
- s1-5: теперь `Задача Ивана`, `Всего: 1`, текста пустого списка нет (tasks.js:33-34)
- s1-6: было только DELETE → DELETE, PATCH (server.js:62, раньше без шага) и restore чужого userId: `404 404 403`
- s1-7: удалён, слит в s1-6 (тот же ответ 403, server.js:91)
- s1-8 (новый): 422 `Введите название` и `Не длиннее 80 символов` через API (server.js:45-46; раньше только отчёт)
- s1-9 (новый): restore с названием из 81 символа — по задаче не сохраняется (вероятный баг server.js:87-94)
- s2-1: было 6 вещей → список строк, `Всего: 15`, листалки нет; `Задача Ивана` нет — следует из `Всего: 15`; адрес без `?page` перенесён в s2-5
- s2-2, s2-3: было по 5 вещей → стрелки слиты с подписью листалки в одну вещь
- s2-5: было 5 вещей → сообщение, листалки нет, адрес `/tasks` без `?page` (tasks.js:30)
- s2-7: было 4 вещи → убрано «листалки нет» (показано в s2-5)
