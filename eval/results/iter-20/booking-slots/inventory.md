# Inventory

## Promises
- P1 Пункт меню «Запись», 7 вкладок с сегодняшнего дня, слоты 09:00–17:30 без обеда и без прошедших → s1-1, s1-3, s2-2
- P2 В слоте 2 места: видно `Свободно: 1`, полный слот недоступен (`Мест нет`) → s2-2, s2-3, s2-4
- P3 Запись с сообщением и строкой в «Мои записи»; не больше 3 активных; не дважды на одно время → s2-7, s2-8, s2-9, s1-5
- P4 Клиент отменяет не позже чем за 2 часа, с подтверждением; проверяет и сервер → s1-4, s1-6, s2-10, s2-11
- P5 Менеджер видит имена и отменяет любую запись в любое время; клиенты чужих имён не видят → s3-1, s3-2, s3-3, s2-3, s2-4, checks
- P6 Освободившееся место получает первый в листе ожидания, с пометкой → s3-4, s3-5, s3-6, s3-7
- P7 Все правила проверяет сервер → s1-6, checks

## Texts
- server.js:4 `Главная`, `Запись` в меню → s1-1
- server.js:12 `Войдите` (401) → checks
- server.js:23 `Мои записи` (только у клиента) → s1-4, s3-1
- server.js:24 `Запись на приём` → s1-3
- server.js:62, 107 `Менеджер не записывается на приём` (403) → checks
- server.js:69, 114 `Вы уже записаны на это время` → s2-8, checks
- server.js:70 `Мест нет` в ответе сервера → checks; на странице → s2-4
- server.js:72 `Не больше 3 записей одновременно` → s2-9
- server.js:94 `Запись не найдена` (404) → checks
- server.js:95 `Это не ваша запись` (403) → checks
- server.js:115 `Есть свободные места — просто запишитесь` → checks
- server.js:116 `Вы уже в листе ожидания` → checks; двойной клик по кнопке → report: Not handled
- slots.js:5 дни недели `вс` `пн` `вт` `ср` `чт` `пт` `сб` → s1-3
- slots.js:6 `дек.` → s1-3
- slots.js:46, 48 `Нет такого времени` (формат, не из сетки, дальше 7 дней) → checks
- slots.js:47 `Это время уже прошло` → checks
- static/booking.js:48 `Вы записаны` → s2-3, s2-7
- static/booking.js:51, 56 `Вы в листе ожидания` → s2-3, s2-5
- static/booking.js:53 `В лист ожидания` → s2-4, s2-5
- static/booking.js:62 `Записаться` → s2-7
- static/booking.js:66 `Вы записаны на ${slotLabel(s, day)}` → s2-7, s1-5
- static/booking.js:69, 75 `Свободно: ${s.free}` → s2-2 (1), s2-9 (2), s3-2
- static/booking.js:78, 112 `Отменить` → s1-4, s3-1
- static/booking.js:83 `Лист ожидания: ${s.waiting.join(', ')}` → s3-3, s3-5
- static/booking.js:88 `Отменить запись: ${what}?` → s2-10 (клиент), s3-2 (менеджер, с именем)
- static/booking.js:90 `Запись отменена` → s2-11, s3-2
- static/booking.js:98 `На сегодня свободного времени больше нет` → report: не подготовлено
- static/booking.js:106 `Записей нет` → s3-8
- static/booking.js:109 `из листа ожидания` → s3-6, s3-7; у обычной записи пометки нет → s2-1
- static/booking.js:116 `Отменить уже нельзя` → s1-4, s2-8

## Numbers and comparisons
- server.js:6, 72 LIMIT = 3, `mine.length >= LIMIT`: третья проходит → s2-8, четвёртая нет → s2-9
- server.js:71 в лимит считаются и отменённые записи → s1-5, s3-9, report: Likely bugs
- server.js:7 CANCEL_BEFORE на сервере не используется → s1-6, report: Likely bugs
- static/booking.js:4, 111 `>= CANCEL_BEFORE`: 12:00 нельзя → s2-8, 15:30 можно → s2-10, s2-11; ровно 2 часа → report: не подготовлено
- slots.js:3, server.js:42, 70, 84, 115 CAPACITY = 2, static/booking.js:49, 75 свободно 2, 1, 0 → s2-2, s2-4, s2-9, s3-3; запись на последнее место → s3-9 (сейчас её закрывает баг server.js:71)
- slots.js:4, 34 DAYS = 7 → s1-3; восьмой день → checks
- slots.js:14 09:00–17:30 через 30 минут, 16 слотов → s2-2
- slots.js:15 обед: нет 13:00 и 13:30, 14:00 есть → s2-2
- slots.js:37 прошедшие слоты скрыты → s1-3
- static/booking.js:17 сообщение исчезает через 3000 ms → s2-5

## Branches, combinations and states
- server.js:11 без входа 302 на /login → s1-1
- server.js:12 API без входа → checks
- server.js:43 менеджер получает имена → s3-1, s3-3; клиент нет → s2-3, s2-4, checks
- server.js:64, 109 `bad_json` (400) → checks
- server.js:67, 77, 101, 111, 120 ответ с ошибкой → s2-8, s2-9, checks
- server.js:78, 121 ответы 201 → s2-7, s2-5
- server.js:82-88 promote: очередь из двух → s3-4; из одного → s3-5; очереди нет → s3-2
- server.js:85 сортировка по убыванию времени, место получает последний → s3-4, s3-7, report: Likely bugs
- server.js:87 promote не смотрит на лимит 3 → report: Not settled
- Отмена: клиент × больше 2 часов → s2-11; клиент × меньше 2 часов → s1-4, s1-6; менеджер × меньше 2 часов → s3-2; менеджер × больше → s3-4
- Слот: записан → s2-3; полный и в очереди → s2-3; полный и не в очереди → s2-4; свободный → s2-2
- static/booking.js:64 `b.disabled = true`, двойной клик → s2-7
- server.js:55 «Мои записи» по времени приёма → s2-9
- Новая запись на месте после перезагрузки → s2-10; отменённые не вернулись → s3-6
- static/booking.js:88 отказ в confirm → s2-10; согласие → s2-11
- static/booking.js:82, 83 список имён и очередь только если есть → s3-2, s3-5
- static/booking.js:38 `tab active`: нет стиля в CSS → report: Not handled
- static/booking.js:7 после перезагрузки открыта первая вкладка → report: Not settled
- static/booking.js:29, 125 fetch без catch → report: Not handled
- Выйти из листа ожидания нельзя → report: Not settled

## Routes
- GET /booking → s1-1, s1-3
- GET /api/booking → s1-3, checks
- POST /api/booking → s2-7, checks
- DELETE /api/booking/:id → s2-11, s3-2, s1-6, checks
- POST /api/booking/waitlist → s2-5, checks

## Removed and nearby
- server.js:16 главная `/`: проверка входа вынесена в page(), меню стало длиннее → s1-1

## Not user-visible
- slots.js:6 `янв.` `февр.` `мар.` `апр.` `мая` `июн.` `июл.` `авг.` `сент.` `окт.` `нояб.`: в эти 7 дней не попадают
- slots.js:8 padStart, slots.js:23 разбор id, server.js:42 slice(11), slots.js:48 slice(0, 10): внутренний формат
- static/booking.js:14, 15, 29, 104: устройство сообщения, тело запроса, у менеджера нет блока «Мои записи»
