# Inventory

## Promises
- P1 Владелец и админы приглашают, участник и чужие нет → s1-1, s1-8, s1-9, s1-10, s4-6
- P2 Email и роль проверяются, админа приглашает только владелец → s1-5, s1-6, s1-7, s1-8
- P3 Повторы без учёта регистра, уже состоящие в команде → s1-3, s1-4, s1-13
- P4 Не больше 5 активных приглашений → s3-1, s3-2, s3-4
- P5 Приглашение действует 72 часа → s1-2
- P6 Список с фильтром и страницами доступен всем участникам → s1-12, s2-4, s4-1, s4-2, s4-3, s4-4
- P7 Отзыв, в том числе повторный и отказ для принятого → s2-2, s2-3, s2-5, s3-3
- P8 Принятие своим токеном, все отказы → s5-1, s5-2, s5-3, s5-4, s5-6, s5-7, s5-8

## Routes
- server.js:36 `POST /api/teams/:id/invites` → s1-1
- server.js:53 `GET /api/teams/:id/invites` → s4-1
- server.js:71 `DELETE /api/teams/:id/invites/:inviteId` → s2-2
- server.js:88 `POST /api/invites/:token/accept` → s5-2

## POST invites (порядок проверок: 401, 404, 403, 400, bad_email, bad_role, only_owner, already_member, duplicate, limit)
- server.js:38 401 `unauthorized` → check c1; остальные маршруты (server.js:55, 73, 90) → checks
- server.js:32, 40 404 `not_found`, чужая команда → s4-6; несуществующая команда и чужая на POST/DELETE → checks
- server.js:41 403 `forbidden` → s1-10
- server.js:43 400 `bad_json` → checks
- server.js:46, 50, invites.js:41 201 и поля ответа (в коде ещё `createdAt`) → s1-1
- invites.js:15, 31 пробелы вокруг email обрезаются → s1-9
- invites.js:16 422 `bad_email` → s1-5
- invites.js:17 422 `bad_role` → s1-6
- invites.js:18 403 `only_owner`: админ+admin → s1-8; админ+member → s1-9; владелец+admin → s1-7; владелец+member → s1-1
- invites.js:20 409 `already_member`, без учёта регистра → s1-4
- invites.js:22 409 `duplicate`, тот же адрес → s1-3; активное приглашение в другую команду не мешает → s5-6
- invites.js:22 сравнение `===`, другой регистр проходит: вероятный баг → s1-13
- invites.js:6, 23 `MAX_PENDING = 5`, `pending.length > MAX_PENDING`: пятое → s3-1; шестое, вероятный баг → s3-2
- invites.js:11 просроченное, отозванное и принятое не занимают место, просроченное не считается повтором → s3-1; отзыв освобождает место, отозванный адрес приглашается снова → s3-4
- invites.js:7, 36 `TTL_HOURS = 72`, умножение на 60 * 1000 даёт 72 минуты: вероятный баг → s1-2
- server.js:39-49 данные читаются до ожидания тела → report: Not handled

## GET invites
- server.js:59 422 `bad_status` → check c47
- server.js:60-61 по умолчанию страница 1, 10 строк → s4-1
- server.js:62 `limit < 1` → 10, `page` меньше 1 → 1, страница за концом → checks
- server.js:63 не больше 50 → s4-2
- server.js:65 фильтр: pending → s4-3; accepted → s4-4, после принятия → s5-9; revoked → s2-4
- server.js:65 просроченное остаётся в `pending` → s4-3, report: Not settled
- server.js:66 новые сверху → s4-1
- server.js:67 фильтр вместе со страницей → s4-4
- Роли: владелец → s1-2; админ → s2-4; участник → s4-1
- invites.js:41 `token` виден участнику → report: Not settled

## DELETE invite
- server.js:76 403 `forbidden` → s2-1
- server.js:78 404 `not_found`, приглашение другой команды → check c34
- server.js:79 409 `accepted` → s2-5
- server.js:80 ожидающее становится `revoked`: админ → s2-2, владелец → s3-3; чтение → s2-4
- server.js:80 повторный отзыв → s2-3
- server.js:76 админ отзывает приглашение админа → report: Not settled

## Accept
- server.js:93 404 `not_found`, неизвестный токен → checks
- server.js:94 410 `revoked` → s5-7
- server.js:95 409 `used` → s5-3
- server.js:96 410 `expired` → s5-8; сам момент истечения → report
- server.js:97 403 `wrong_user` → s5-1; регистр email не важен → s5-2
- server.js:99-102 роль member → s5-2; роль admin → s5-4; состав команды → s5-5
- Права новой роли с тем же токеном: до → s4-6; после → s5-6
- server.js:99 принятие тем, кто уже в команде, роль не меняет → report: Not settled

## What could have broken, what is gone
- `GET /api/teams/:id` показывает новых участников → s5-5
- Удалена только старая строка `require`, заменена такой же с `json` → Not user-visible

## Not user-visible
- `revokedAt`, `acceptedAt`, `invitedBy`: пишутся в data.json, в ответах их нет
- seed.js: только демо-данные
