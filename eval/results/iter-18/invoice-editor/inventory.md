# Inventory

## Promises
- P1 Список и редактор; бухгалтер создаёт и правит, зритель только смотрит → s1-2, s2-1, s6-2, s6-3, s6-4, s6-5, s6-6
- P2 Поля и пределы: клиент, срок, позиции 1–20, количество 1–999, цена до двух знаков, НДС 0/12, скидка 0–50 → s2-3, s2-4, s2-5, s5-1, s5-2, s5-4, s5-3
- P3 Итоги сразу при вводе; скидка вниз до тийина; НДС после скидки → s3-1, s3-2, s3-3
- P4 Что видно до сохранения, то и сохраняется → s3-3, s3-5
- P5 «Сохранить» активна только при изменениях → s2-1, s2-5, s3-1; ввод с возвратом прежнего значения → report: Not settled
- P6 Номер по порядку, выставленный закрыт в интерфейсе и API; сначала сохранить → s3-3, s4-2, s4-4, check c16, c17, c18

## Texts
- server.js:4 меню `Счета` → s1-2
- server.js:4 меню `Главная` → check c32
- server.js:6 формат `сум` → s1-2, s3-1
- server.js:7 `Черновик`, `Выставлен` → s1-2, s4-4
- server.js:21 `Без номера` → s1-2
- server.js:22 `Новый счёт` → s2-1, s6-3
- server.js:23 `Номер`, `Клиент`, `Итого`, `Статус` → s1-2, s6-3
- server.js:28 `Нет доступа` → check c7
- server.js:42 `Не найдено`, `Счёт не найден` → check c10
- server.js:45 `Только просмотр` → s6-5
- server.js:47-52 `Срок оплаты`, `Позиция`, `Кол-во`, `Цена, сум`, `НДС`, `Скидка, %` → s2-1
- server.js:51 `Добавить строку`, `Не больше 20 строк` → s5-1
- server.js:49, 54-57 `Сумма`, `Скидка`, `НДС`, `Итого` → s3-1
- server.js:59-60 `Сохранить` → s3-1; `Выставить`, `Сначала сохраните` → s3-3
- server.js:98 номер `INV-2026-0008` → s4-2
- calc.js:18, static/invoice.js:106 `Укажите клиента` → s2-3, check c19
- calc.js:19, static/invoice.js:108 `Скидка от 0 до 50%` → s2-3, s2-4, check c20, c21, c22
- calc.js:20 `Добавьте хотя бы одну позицию` → check c23 (на странице недостижимо: «Удалить» неактивна)
- calc.js:21 `Не больше 20 позиций` → check c24
- calc.js:23, static/invoice.js:110 `Опишите позицию` → s2-3, check c25
- calc.js:24, static/invoice.js:111 `Количество от 1 до 999` → s2-3, s2-4, check c26, c27, c35
- calc.js:25, static/invoice.js:112 `Цена больше нуля, не больше двух знаков после запятой` → s2-3, s2-4, check c28, c29
- calc.js:26 `НДС 0% или 12%` → check c30
- static/invoice.js:62 `Удалить` → s3-2, s5-2
- static/invoice.js:84 `Черновик счёта` → s2-1; `Счёт INV-2026-0008` → s4-2
- static/invoice.js:107 `Срок оплаты не раньше сегодняшнего дня` → s2-3, s2-4
- static/invoice.js:125 `Счёт уже выставлен, изменения не сохранены` → s4-4
- static/invoice.js:126 `Нет прав на изменение` → s6-2
- static/invoice.js:130 `Черновик сохранён` → s2-5, s5-2
- static/invoice.js:134 `Выставить счёт? После этого его нельзя изменить.` → s2-2; отказ → s4-1
- static/invoice.js:137 `Заполните счёт полностью и сохраните` → s2-2
- static/invoice.js:138 `Счёт уже выставлен` → s4-3

## Numbers, boundaries, rounding
- calc.js:19, server.js:52 скидка: 50 → s2-5; 51 и -1 → s2-3, s2-4; 0 → s2-1, s3-1
- calc.js:24, static/invoice.js:59 количество: 999 → s2-5; 1000 и 0 → s2-3, s2-4; 1 → s5-2
- calc.js:25, static/invoice.js:21 цена: 0,01 → s2-5; пусто (0) → s2-3; три знака → s2-4; точка → s3-2
- calc.js:2, calc.js:21, static/invoice.js:77-78 строк 20 → s5-1, s5-2, s5-4; 21 → check c24
- static/invoice.js:74 одна строка → s3-2
- static/invoice.js:107 срок: сегодня → s2-5; вчера → s2-3; пусто → s2-4
- calc.js:7, static/invoice.js:26 НДС Math.round: 450,198 → s3-1; 1,2012 → s5-2; от суммы до скидки → s3-2, s1-2 (likely bug)
- calc.js:10 floor → s3-5, check c9; static/invoice.js:28 round → s3-3 (likely bug)
- static/invoice.js:22, 68 разбор и вывод цены → s2-5
- static/invoice.js:16 сообщение на 3 с → s2-2
- server.js:29 срок по умолчанию сегодня → s2-1
- server.js:47 maxlength 120, static/invoice.js:58 maxlength 200: только в браузере → report: Not handled

## Combinations
- роль × статус: бухгалтер+черновик s2-1; бухгалтер+выставлен s4-2; зритель+черновик s6-5; зритель+выставлен s6-4
- НДС × скидка: 12/0 s3-1; 12/10 s3-2; 0/10 s3-3; обе ставки в одном счёте s5-2, вместе со скидкой s1-2

## Control states
- static/invoice.js:35-37 «Сохранить», «Выставить», подсказка → s2-1, s2-5, s3-1, s3-3
- static/invoice.js:122 «Сохранить» неактивна на время запроса → s5-2 (двойное нажатие)
- static/invoice.js:41, 46-50 подсказки и итоги → s2-3, s3-1
- static/invoice.js:66-69, 86-88 значения полей → s2-1, s2-5
- static/invoice.js:91-95 блокировка и скрытие → s4-2, s6-4, s6-5
- static/invoice.js:143 beforeunload → s3-4
- static/invoice.js:127 ответ 422 после проверки на странице: на странице недостижим, проверки те же → check c19-c30

## Status codes and routes
- server.js:9 → s6-1, check c1, c2; главная без входа (server.js:14) → check c3; POST /invoices/new без входа (server.js:27) → report: Not covered; server.js:10 → check c4, c5, c6
- server.js:18, 26, 36, 39 → s1-2, s2-1, s3-1
- server.js:66, 69 → check c11, c12; server.js:73, 75 → check c8; server.js:28 счёт не создан → check c34
- server.js:77 → check c15; server.js:79 → check c13; server.js:80 → s4-4, check c16; server.js:83 → check c19-c31
- server.js:88, 91, 92 → s4-3, check c14, c17; server.js:93 → s2-2
- server.js:88 нет проверки роли → s6-6 (likely bug)
- calc.js:16-29 нет проверки срока → s5-3 (likely bug)
- server.js:82 пробелы вокруг клиента обрезаются → report: Not covered (c19 проверяет только отказ на одни пробелы)
- server.js:21 экранирование клиента в списке → s3-5

## Not there
- fetch без catch (static/invoice.js:123, 135, 145), 401 на открытой странице, длинные слова и узкий экран, lines:[null], потеря неверной цены → report: Not handled
- сегодняшний день по UTC, НДС построчно → report: Not settled

## Nearby
- server.js:13-16 главная переведена на page() → check c3, c32; строк uses и removed в facts.md нет

## Not user-visible
- static/invoice.js:13-14 класс и вставка сообщения; static/invoice.js:55 очистка таблицы перед перерисовкой
- server.js:43 `Счёт` — заголовок вкладки браузера; server.js:44 `Статус:` — подпись, значение проверено в s2-2
