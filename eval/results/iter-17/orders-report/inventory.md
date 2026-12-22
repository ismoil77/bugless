# Inventory

## Promises
- P1 Период «С»–«По», обе даты включительно → s2-6, s2-7
- P2 Не больше 31 дня → s3-1, s3-2
- P3 Таблица (дата, номер, клиент, сумма) и «Итого» → s2-1, s2-2
- P4 «Скачать CSV»: те же заказы, `;`, кириллица в Excel → s2-3, s2-4, s2-8, s4-2
- P5 Меню и страница только у менеджеров, у остальных «Нет доступа» → s1-2, s5-2, s5-3, s5-4

## Texts
- server.js:5 `Главная`, `Отчёт по заказам` (меню) → s1-2, s1-3
- server.js:16 `Нет доступа`, `Отчёт доступен менеджерам.` → s5-3, check c2
- server.js:18 `С`, `По`, `Показать` → s1-3
- server.js:25 `Укажите обе даты`: со страницы недостижимо, кнопка неактивна → check c5, c6, c12, c13
- server.js:26 `Неверная дата` → s3-4, check c7, c14
- server.js:27 `Дата «С» позже даты «По»` → s3-3, check c8, c15
- server.js:28 `Период не больше 31 дня` → s3-2, check c9, c16
- report.js:19 `Дата`, `Номер`, `Клиент`, `Сумма` (CSV) → s2-4; те же заголовки таблицы static/report.js:21 → s2-1
- static/report.js:5 `сум`, разряды через пробел → s2-1
- static/report.js:17 `Ошибка` (ответ без message) → s5-1
- static/report.js:19 `Заказов за период нет` → s3-5
- static/report.js:27 строка `Итого` → s2-2, s2-6; «2 заказов» → report: Not settled
- static/report.js:30 `Скачать CSV` → s2-2, s2-3

## Branches and statuses
- server.js:15 без входа 302 на /login → s1-1, check c1
- server.js:16 не менеджер 403 → s5-3, check c2
- server.js:4 canReport пускает admin → s5-4, report: Likely bugs
- server.js:33 401 unauthorized → check c3, c10
- server.js:34 403 forbidden → check c4, c11
- server.js:39 guard на обоих маршрутах → check c3, c4, c10, c11
- server.js:41 422 на обоих маршрутах → check c5-c9, c12-c16
- report.js:6 dates_required → check c5, c6, c12, c13
- report.js:7 bad_date → s3-4, check c7, c14; несуществующая дата проходит → report: Not handled
- report.js:8 from_after_to → s3-3; равные даты разрешены → s2-7
- report.js:10 31 день можно → s3-1, check c17, c18; 32 нельзя → s3-2, check c9, c16
- report.js:11 `o.date < to` теряет последний день → s2-6, s2-7, в CSV s2-8, report: Likely bugs; `>= from` → s2-1
- report.js:11 сортировка по дате и номеру (в данных порядок перемешан) → s4-1
- report.js:16 кавычки и `;` вместе → s2-4, check c19; только `;`, только кавычки, перенос строки → s4-2
- report.js:20 BOM → s2-4
- report.js:19 CSV без строк → check c20
- server.js:51 имя файла → s2-3, s4-2
- static/report.js:17 ошибка убирает таблицу, даты остаются → s3-2
- static/report.js:18 успех убирает ошибку → s3-5
- static/report.js:24 имя клиента как текст → s4-1
- static/report.js:29 ссылка на показанный период, а не на поля → s2-5, report: Not settled

## Control states
- static/report.js:8 кнопка: пусто → s1-3; одна дата → s1-4; обе → s1-5; очистка «С» при заполненной «По» → s3-6
- кнопка во время запроса не блокируется → report: Not handled
- static/report.js:14 fetch → s2-1; без catch → report: Not handled

## Routes
- server.js:13 /reports → s1-3; server.js:38 /api/reports/orders → s2-1; server.js:45 /api/reports/orders.csv → s2-3

## Not there / not settled
- после перезагрузки период не сохраняется → report: Not settled
- ведущий ноль номера в Excel → report: Not settled
- формулы в CSV, узкий экран → report: Not handled

## Not user-visible
- report.js:1 DAY: внутренняя константа
- static/report.js:5 toLocaleString: в данных только целые суммы, округлять нечего
- README.md: документация
- uses / removed: в facts.md таких строк нет
