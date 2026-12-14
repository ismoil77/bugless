# Inventory: отчёт по заказам

## Promises
- P1 Менеджер выбирает период «С»–«По» (обе даты включительно, не больше 31 дня), «Показать» даёт таблицу дата/номер/клиент/сумма и строку «Итого» → s1-5, s1-6, s2-1, s2-4, s2-5
- P2 «Скачать CSV» отдаёт те же заказы файлом для Excel: разделитель `;`, кириллица без кракозябр → s1-7, s1-8, s1-9
- P3 Пункт меню и страница только для менеджеров, остальным «Нет доступа» → s1-1, s5-1, s5-2, s5-3

## Texts
- `Отчёт по заказам` пункт меню (server.js:5), заголовок страницы и h1 (server.js:19) → s1-1, s1-2
- `Нет доступа` title/h1 и `Отчёт доступен менеджерам.` (server.js:16) → s5-2
- поля `С`, `По`, кнопка `Показать` (server.js:18) → s1-2
- `Укажите обе даты` (server.js:25) → s3-2 (с страницы недостижимо: кнопка неактивна без обеих дат)
- `Неверная дата` (server.js:26) → s3-3 (с страницы недостижимо: input type=date)
- `Дата «С» позже даты «По»` (server.js:27) → s2-2
- `Период не больше 31 дня` (server.js:28) → s2-5, s3-1
- CSV заголовки `Дата`, `Номер`, `Клиент`, `Сумма` (report.js:19) → s1-8, s1-9; те же заголовки таблицы (static/report.js:22) → s1-5
- `сум` в суммах, toLocaleString('ru-RU') с пробелами между разрядами (static/report.js:5) → s1-5, s1-6
- `Ошибка` — запасной текст, когда в ответе нет message (401/403) (static/report.js:17) → s4-1
- `Заказов за период нет` (static/report.js:19) → s2-6
- `Итого: ${data.count} заказов на ${money(data.sum)}` (static/report.js:27) → s1-6, s2-3, s2-4; без склонения («2 заказов») → report: Not settled
- `Скачать CSV` ссылка (static/report.js:30) → s1-6, s1-7; в пустом периоде её нет → s2-6

## Branches and codes
- GET /reports без входа → 302 /login (server.js:15) → s6-1
- GET /reports не менеджер → 403 страница «Нет доступа» (server.js:16) → s5-2
- guard API: нет входа 401 `{"error":"unauthorized"}` (server.js:33) → s6-2; не менеджер 403 `{"error":"forbidden"}` (server.js:34) → s5-3
- 422 с error+message у /api/reports/orders (server.js:41) → s2-2, s2-5 (через страницу); у .csv (server.js:50) → s3-1, s3-2, s3-3
- dates_required: нет одной даты (report.js:6) → s3-2
- bad_date: не YYYY-MM-DD (report.js:7) → s3-3; `2026-13-01` проходит регэксп, Date.parse даёт NaN, проверка 31 дня не срабатывает (обход лимита через API) → report: Not handled
- from_after_to: from > to; from == to разрешено (report.js:8) → s2-2, s2-1
- range_too_long: days > 31, days = (to-from)/DAY + 1 (report.js:9-10): 31 день 05.11–05.12 проходит → s2-4; 32 дня 05.11–06.12 ошибка → s2-5
- фильтр `o.date >= from && o.date < to` (report.js:11): «С» включительно → s2-4 (0990 от 05.11, первая строка списка); «По» исключается, а задача говорит «включительно» → Likely bug, s1-5, s1-6, s2-1, s2-4
- сортировка по дата+номер (report.js:11) → s1-5 (данные уже отсортированы, поломку не поймать) → report: Not settled
- CSV cell: поле с `"` `;` переводом строки в кавычках, `"` удваивается (report.js:16) → s1-8, s1-9
- CSV: BOM в начале, разделитель `;`, строки через CRLF, даты дд.мм.гггг, сумма без разделителей (report.js:18-21) → s1-8, s1-9
- Content-Disposition filename `orders_${from}_${to}.csv` (server.js:51) → s1-7
- res.ok false → сообщение в #err, #out очищен (static/report.js:16-17) → s2-2, s2-5
- успех → #err очищен (static/report.js:18) → s2-3
- count 0 → «Заказов за период нет», нет таблицы, итога, ссылки (static/report.js:19) → s2-6

## Numbers
- MAX_DAYS = 31 (report.js:2), DAY (report.js:1) → s2-4 (31), s2-5 (32)
- Итого 01.12–08.12 по задаче: 7 заказов, 2 982 500 сум (node -e) → s1-6; код даёт 6 и 2 906 500 → Likely bug
- 01.12–01.12 по задаче: 2 заказа, 2 450 000 сум → s2-1; код: пусто
- 01.12–02.12: 2 заказа, 2 450 000 сум (и по коду, и по задаче) → s2-3
- 05.11–05.12 по задаче: 5 заказов, 2 599 500 сум → s2-4; код: 4, 2 500 500

## Combinations
- роль × маршрут: manager × (меню, /reports, API) → s1-1, s1-2, s3-1; viewer × (меню, /reports, API .csv) → s5-1, s5-2, s5-3; без входа × (/reports, API) → s6-1, s6-2
- role admin тоже проходит canReport (server.js:4), а задача говорит «только менеджерам»; admin в seed нет → report: Not settled

## Control states
- `Показать`: изначально disabled (server.js:18) → s1-2; одна дата — disabled → s1-3; обе — активна → s1-4; очищена дата — снова disabled → s1-10; во время запроса не блокируется → report: Not handled
- ссылка CSV берёт даты последнего «Показать», при смене дат без «Показать» остаётся старой (static/report.js:29) → report: Not settled

## Not there
- fetch без catch, res.json() без защиты (static/report.js:14-15): нет сети — ничего не показывается → report: Not handled
- кнопка не блокируется на время запроса (static/report.js:11) → report: Not handled
- /reports без Cache-Control: «Назад» после выхода может показать страницу из кэша (server.js:17) → report: Not handled
- номер `0990` Excel покажет как 990 (CSV без защиты ведущих нулей, report.js:20) → report: Not settled
- имя клиента выводится через textContent (static/report.js:24) → s1-5 (`ООО "Ромашка"; филиал` как текст)

## Three people
- обычный пользователь: выход в другой вкладке и «Показать» → s4-1
- тестировщик: границы 31/32 дня, С = По, С > По, пустой период → s2-1…s2-6
- без прав: прямые ссылки на страницу и выгрузку → s5-2, s5-3, s6-1, s6-2

## Not user-visible
- DAY константа (report.js:1) — только для расчёта числа дней
- `fetch GET '/api/reports/orders?' + q` (static/report.js:14) — запрос, видно по результату шагов
- README.md — документация
