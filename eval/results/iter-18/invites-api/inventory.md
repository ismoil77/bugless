# Inventory

## Promises
- P1 Владелец и админы приглашают по email с проверкой адреса, роли и прав; админа зовёт только владелец → s1-2, s1-6, s1-7, s2-1, s2-3, s3-2
- P2 Без учёта регистра нет повторных активных приглашений и приглашений участникам, активных не больше 5, срок 72 часа → s1-3, s1-4, s1-5, s1-12, s5-2, s5-3
- P3 Любой участник видит список (новые сверху, фильтр, страницы, не больше 50); владелец и админ отзывают → s1-1, s1-8, s1-9, s1-10, s1-11, s2-2, s3-1, s3-3, s5-4, s5-5, s5-6
- P4 Приглашённый принимает своим токеном и получает роль; отозванное, просроченное, использованное и чужое не принимаются → s3-4, s4-2, s4-3, s4-4, s4-5, s4-6, s4-8

## Создание: server.js:36-51, invites.js:14-39
- server.js:38 нет токена или он неизвестен, 401 `unauthorized` → check c1, c5
- server.js:32, server.js:40 не член команды или команды нет, 404 `not_found` → s4-1, check c6, c9
- server.js:41 участник, 403 `forbidden`, раньше проверки тела → s3-2, check c19
- server.js:43 битый JSON, 400 `bad_json` → check c14
- server.js:46 invites.js:16 `bad_email` (пусто, не строка, пробел внутри, нет точки в домене) → s1-6, check c15, c16, c17
- invites.js:15 invites.js:31 пробелы вокруг адреса обрезаются (в задаче не сказано) → s2-3
- invites.js:17 `bad_role` (owner, нет роли) → s1-7, check c18
- invites.js:18 `only_owner`: роль приглашающего × роль приглашения: владелец+admin → s1-2; админ+admin → s2-1, check c31; админ+member → s2-3; новый админ+member → s4-7
- invites.js:20 `already_member` без учёта регистра → s1-5
- invites.js:22 `duplicate`, тот же адрес → s1-4
- invites.js:22 сравнение `===`, другой регистр проходит, против задачи → s1-12
- invites.js:11 отозванное не мешает новому → s2-3; просроченное не мешает и не считается в лимит → s5-2
- invites.js:6 invites.js:23 `MAX_PENDING = 5`, `>` вместо `>=`: 5-е можно → s1-2, s5-2; 6-е должно дать `limit` → s5-3
- invites.js:7 invites.js:36 `TTL_HOURS = 72`, умножено на 60 * 1000: выходит 72 минуты → s1-3
- server.js:50 invites.js:41 ответ 201 и поля, ещё `createdAt` сверх задачи → s1-2
- server.js:42 server.js:48 база прочитана до ожидания тела, параллельная запись теряется → report: Likely bugs

## Список: server.js:53-69
- server.js:55 → check c2; server.js:57 чужая → s4-1, check c7, c10
- server.js:59 `bad_status` → check c23
- фильтры pending → s1-3, s5-1; accepted → s4-9, s5-6; revoked → s1-10, s3-1
- просроченные остаются в pending → s5-1, report: Not settled
- server.js:60 page: по умолчанию, 0, минус, не число → s5-4, check c24, c25, c26; дальше конца → check c30
- server.js:62 limit < 1 и границы 1, 50, 51, 100 → s5-4, s5-5, check c24, c25, c27, c28, c29
- порядок: новые сверху → s1-1, s2-4, s5-4
- владелец → s1-1, админ → s2-4, участник → s3-1
- токены приглашений видны участнику → report: Not settled

## Отзыв: server.js:71-86
- server.js:73 → check c3; server.js:75 → check c8; server.js:76 → s3-3
- server.js:78 нет приглашения или оно другой команды → check c11, c12
- server.js:79 `accepted` → s1-11
- server.js:80 ожидающее → s1-8 (владелец), s2-2 (админ); повтор → s1-9; чтение после → s1-10, s3-1
- админ отзывает и приглашение админа → report: Not settled

## Принятие: server.js:88-105
- server.js:90 → check c4; server.js:93 → check c13
- server.js:94 `revoked` → s4-2; server.js:95 `used` → s4-5; server.js:96 `expired` → s4-3
- server.js:97 `wrong_user` → s3-4, check c20; регистр адреса не важен → s4-4
- роль admin → s4-4, s4-6, s4-7; роль member → s4-8, s4-6 (роль в составе команды), s4-9
- server.js:99 уже участник: роль не меняется, приглашение становится принятым → report: Not settled
- после отказов данные прежние → check c21, c22; просроченное не добавило Дилнозу в «Офис» → s5-1, s5-2
- битый `%` в адресе роняет сервер, lib/app.js → report: Not handled

## Not user-visible
- seed.js: демо-данные, на них стоят шаги
- server.js:1-2: подключение модулей; строк `uses` и `removed` в facts.md нет
