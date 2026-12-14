# Inventory: список задач /tasks

## Promises
- P1 На `/tasks` можно добавить задачу, отметить «сделано», переименовать двойным кликом, удалить с отменой; список листается по страницам → s1-4, s2-2, s2-3, s2-5, s2-6, s2-8, s2-10, s2-11, s2-17
- P2 Каждый пользователь видит и меняет только свои задачи → s1-2, s1-6, s1-7, s2-1
- P3 Новые задачи сверху, название до 80 символов → s2-1, s2-2, s2-14, s2-15
- P4 После входа открывается список задач → s1-2

## Тексты
- меню Главная / Задачи (server.js:3): пункты меню отдельно не проверяются → report: no step, видно при каждом входе
- заголовок `Задачи` (server.js:18) → s1-2
- placeholder `Новая задача`, кнопка `Добавить` (server.js:19) → s1-3
- `Задач пока нет — добавьте первую` (server.js:21) → s1-2
- `Всего: ${data.total}` (tasks.js:34), пусто при 0 → s1-2, s1-4, s2-1
- `Стр. ${data.page} из ${data.pages}` (tasks.js:36) → s2-2, s2-3, s2-4
- `Удалить` (tasks.js:52) → s1-4, s2-5
- `Задача удалена` + `Отменить` (tasks.js:56) → s2-5, s2-6
- `Название от 1 до 80 символов` (server.js:72, toast в tasks.js:73) → s2-13
- `Введите название`, `Не длиннее 80 символов` (server.js:45-46) — в UI недостижимы (кнопка неактивна при пустом/пробелах, maxlength 80) → report: Not handled / только API
- `{"error":"unauthorized"}` (server.js:33) → s1-1

## Ветки и коды
- GET /tasks без входа → 302 /login (server.js:16) → s1-1
- /api/* без входа → 401 (server.js:33 и др.) → s1-1
- вход → homePath `/tasks` (server.js:4, lib/app.js POST /login) → s1-2
- DELETE чужой id → 404 not_found (server.js:81-83) → s1-6
- PATCH чужой/несуществующий id → 404 (server.js:62,71) — та же проверка `userId`, что у DELETE → report: same branch as s1-6
- restore чужой userId → 403 forbidden (server.js:91) → s1-7
- restore, если id уже занят → молча не восстанавливает, 200 (server.js:92) → s2-17 (Likely bug)
- PATCH title пустой → 422 (server.js:65,72) → s2-13
- PATCH done boolean (server.js:68) → s2-8, s2-9
- Escape в редактировании → load(), прежнее имя (tasks.js:69) → s2-12
- Enter → PATCH (tasks.js:70-74) → s2-11
- if(!res.ok) toast в редактировании (tasks.js:73) → s2-13
- if(!res.ok) toast при добавлении (tasks.js:82) — недостижимо из UI → report
- if (t.done) зачёркивание (tasks.js:49) → s2-8, s2-9
- if(action) кнопка в тосте (tasks.js:16) → s2-5 (с кнопкой), s2-13 (без кнопки)

## Числа и границы
- PAGE_SIZE = 15, Math.ceil (server.js:6,35): 15 → 1 стр., 16 → 2 стр. → s2-1, s2-2
- pager hidden при pages < 2 (tasks.js:35) → s1-2, s2-1, s2-2, s2-7
- prev disabled page<=1, next disabled page>=pages (tasks.js:37-38) → s2-2, s2-3
- page в адресе `?page=N`, только если > 1 (tasks.js:30) → s2-3, s2-5
- page за пределами → прижимается к последней (server.js:36) → s2-4
- удаление единственной задачи последней страницы → страница 1 (server.js:36) → s2-5
- maxlength 80 у поля добавления (server.js:19) → s2-15
- maxLength 80 у поля переименования (tasks.js:65) → s2-14
- title.length > 80 на сервере (server.js:46,65) — из UI не достичь → report
- trim названия (server.js:44,64) — пробелы по краям в span не видны → report: Not settled (не видно глазами)
- тост исчезает через 5000 мс (tasks.js:23) → s2-7
- empty.hidden = total > 0 (tasks.js:33) → s1-2

## Состояния элементов
- `Добавить`: изначально disabled (server.js:19) → s1-3; пробелы → disabled (tasks.js:77) → s1-3; текст → активна → s1-4; при отправке disabled (tasks.js:80) → s2-2 (двойной клик); после успеха остаётся disabled, поле очищено (form.reset) → s1-4; после ошибки снова активна (tasks.js:82) — недостижимо → report
- поле редактирования: значение = текущее имя, фокус (tasks.js:64,67) → s2-10; после ошибки остаётся открытым → s2-13
- галочка checked = done (tasks.js:45) → s2-8, s2-9

## Значения по умолчанию
- новая задача done=false, сверху (server.js:50) → s1-4, s2-2
- страница по умолчанию 1, адрес без ?page (tasks.js:9,30) → s2-1
- пустое поле, кнопка неактивна → s1-3

## Чего нет в коде
- нет catch у fetch (tasks.js:27,46,54,56,72,81): нет сети/500 → report: Not handled
- load() при 401 (после выхода в другой вкладке) падает на data.items (tasks.js:28-32) → report: Not handled
- нет подтверждения удаления (только тост 5 с) → report: by design, отмена в s2-6
- restore принимает любое тело (title > 80, любое createdAt/done) без проверки (server.js:87-95) → report: Not handled
- нет overflow-wrap / media query для длинных названий без пробелов (static/style.css) → report: Not handled
- нет Cache-Control: «Назад» после выхода может показать список из кэша → report: Not settled
- блюр поля переименования ничего не делает (поле остаётся) → report: Not settled
- XSS: название через textContent (tasks.js:48) → s2-16
- двойной клик «Удалить» — второй DELETE 404, тост показывается снова → report: no step (без вреда)

## Not user-visible
- server.js:53 201 — статус ответа, видно как новая строка (s1-4)
- tasks.js:14 className toast — оформление
- server.js:66 t.title = title — видно в s2-11
- server.js:81 `i < 0` — ветка 404, s1-6
