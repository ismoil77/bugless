# Inventory

## Promises
- P1 Приглашают только владелец и админы, админа приглашает только владелец → s1-1, s1-3, s1-4, s1-5, check c35
- P2 Email и роль проверяются, повтор и участник команды отклоняются без учёта регистра → s1-7, s1-8, s1-9, s1-10, s1-11
- P3 Не больше 5 активных приглашений, срок 72 часа → s3-1, s3-2, s4-2, s1-1
- P4 Список: любой участник, новые сверху, 10 по умолчанию, максимум 50, фильтр → s2-1, s2-2, s2-3, s1-2
- P5 Отзыв: владелец и админы, повтор даёт 200, принятое не отзывается → s4-1 … s4-7
- P6 Принятие делает участником с ролью из приглашения; отказы revoked, expired, used, wrong_user → s5-1 … s5-10

## Создание (server.js:36, invites.js)
- server.js:38 нет токена, 401 unauthorized → check c1
- server.js:32, 40 чужая команда 404 not_found → check c35; несуществующая → check c8
- server.js:41 участник 403 forbidden → s1-5
- server.js:43 неверный JSON 400 bad_json → check c15
- invites.js:15 обрезка пробелов → s1-3; email не строка → check c17
- invites.js:16 bad_email → s1-7; пустое тело → check c16
- invites.js:17 bad_role → s1-8; роли нет → check c18
- invites.js:18 only_owner; роль × приглашаемая роль: owner+admin → s1-1, owner+member → s3-1, admin+member → s1-3, admin+admin → s1-4
- invites.js:20 already_member, другой регистр → s1-9
- invites.js:22 duplicate, тот же адрес → s1-10; другой регистр → s1-11 (вероятный баг)
- invites.js:11 отозванное и просроченное не активны: повторное приглашение → s4-8, s4-9; просроченное не входит в лимит → s3-1
- invites.js:6, 23 MAX_PENDING = 5: пятое → s3-1; шестое → s3-2, не создано → s4-2 (вероятный баг)
- invites.js:7, 36 TTL_HOURS = 72 → s1-1 (вероятный баг: 72 минуты)
- server.js:46, 50 ответ 201 и его поля → s1-1; запись видна в списке → s1-2
- server.js:39-49 база читается до ожидания тела, пишется после → report: Not handled

## Список (server.js:53)
- server.js:55 → check c2; server.js:57 чужая → check c6, несуществующая → check c7
- смотрит member → s2-1, s4-2, поля → check c34; admin → s4-5; owner → s1-2
- server.js:59 bad_status → check c20; пустой status → check c33
- server.js:60 page по умолчанию → s2-1; 0, -1, abc → checks c24, c25, c26; за концом → check c23
- server.js:61-63 limit по умолчанию 10 → s2-1; 100 → s2-3; 0, -5, abc, 1, 50, 51 → checks c27 … c32
- server.js:65 фильтр pending → s1-2, revoked → s2-2, accepted → s5-8, ничего не найдено → check c21
- server.js:66 новые сверху, при равном времени больший id → s2-1
- server.js:67 фильтр × страница → s2-2; × limit → check c22
- просроченные идут как pending → s4-2, report: Not settled
- token в списке видит и member → report: Not settled

## Отзыв (server.js:71)
- server.js:73 → check c3; server.js:75 → check c9; server.js:76 → s4-1, состояние прежнее → s4-2
- server.js:77, 78 приглашение другой команды → checks c10, c11; несуществующее → check c12
- server.js:79 accepted → s4-7, checks c13, c14
- server.js:80 pending → revoked: админ → s4-3, владелец → s4-6, чтение → s4-5; повтор → s4-4

## Принятие (server.js:88)
- server.js:90 → check c4 (данные прежние → check c5); server.js:93 → check c19
- server.js:94 revoked → s5-9; server.js:95 used → s5-5; server.js:96 expired → s5-10, участником не стала → s5-11
- server.js:97 wrong_user → s5-1; тот же адрес в другом регистре → s5-3
- server.js:99 становится участником: member → s5-3, s5-4; admin → s5-6, s5-7; уже участник, роль не меняется → report: Not settled
- server.js:102 поля ответа → s5-3; статус в списке → s5-8
- доступ с уже выданным токеном до и после → s5-2, s5-4

## Рядом
- GET /api/teams/:id (server.js:13) код не менялся, состав меняет принятие → s5-4
- lib/app.js:114 битый % в адресе → report: Not handled

## Not user-visible
- seed.js: демо-данные, использованы в подготовке
- строк `uses` и `removed` в facts.md нет
