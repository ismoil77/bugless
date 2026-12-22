# Что делает изменение

## Promises
- P1 Приглашают владелец и админы, админа только владелец; участник и чужие получают отказ → s1-1, s1-2, s2-1, s2-6, check c4
- P2 Проверка email и роли, без учёта регистра нет повторов и приглашений участников → s2-2, s2-3, s2-4, s2-5, s3-1
- P3 Не больше 5 активных приглашений, срок 72 часа → s3-3, s3-4, s3-5, s5-8, s1-2
- P4 Список виден любому участнику: фильтр, новые сверху, 10 по умолчанию, максимум 50 → s1-3, s4-1, s4-2, s4-3, s4-4
- P5 Отзыв владельцем и админом, повтор безвреден, принятое не отозвать → s5-2, s5-3, s5-4, s5-6
- P6 Принятие своим токеном даёт роль из приглашения; отозванное, просроченное, использованное, чужое отклоняются → s6-1, s6-2, s6-3, s6-4, s6-5, s6-7, s6-8

## POST /api/teams/:id/invites (server.js:36), порядок: 401, 404, 403, 400, проверки invites.js:14
- server.js:38 нет токена, 401 `unauthorized` → check c1
- server.js:32, server.js:40 чужая команда, 404 `not_found` → check c4; несуществующая → check c5
- server.js:41 участник, 403 `forbidden` → s2-6
- server.js:43 битый JSON, 400 `bad_json` (страница не отправит) → checks
- server.js:46 отказы checkInvite; после них список прежний → s2-9
- invites.js:16 422 `bad_email` → s2-4; пустой, отсутствует, не строка → checks
- invites.js:17 422 `bad_role` → s2-5; роли нет → checks
- invites.js:18 роль приглашения × роль зовущего: владелец+admin → s1-1; админ+member → s1-2; админ+admin `only_owner` → s2-1; владелец+member → s3-2
- invites.js:20 409 `already_member`, другой регистр → s2-3
- invites.js:22 409 `duplicate`, тот же адрес → s2-2; другой регистр: сравнение `===`, баг → s3-1
- invites.js:6, invites.js:23 `pending.length > MAX_PENDING` вместо `>=`, баг: пятое → s3-3, шестое 409 `limit` → s3-4, список после отказа → s3-5, место после отзыва → s5-8
- invites.js:11 просроченное не считается активным → s3-3
- отозванное не мешает пригласить снова, пробелы вокруг email срезаются → s3-2
- проверка повтора внутри одной команды → s6-6
- invites.js:7, invites.js:36 срок: 72 * 60 * 1000 это 72 минуты, баг → s1-2
- server.js:50, invites.js:41 ответ 201, поля id, email, role, status, createdAt, expiresAt, token → s1-1
- server.js:39-49 данные читаются до ожидания тела → report: Likely bugs
- нет ограничения длины email → report: Not handled

## GET /api/teams/:id/invites (server.js:53)
- server.js:38 (+3 more) 401 и server.js:40 (+2 more) 404 на этом маршруте → checks
- участник видит список → s1-3
- server.js:59 422 `bad_status` → check c25
- фильтр: pending → s1-3; accepted вместе со страницей → s4-4; revoked → s5-5
- сортировка createdAt по убыванию, умолчания page 1 и limit 10 → s4-1; последняя страница → s4-2
- верхний предел 50: первое значение за ним, 51 → s4-3; page и limit вместе → check c52
- server.js:62 `limit < 1`: ровно 1 → check c53; 0, меньше, нечисловые, page 0 и меньше, за концом → checks
- токены видны участнику, просроченные остаются в `status=pending` → report: Not settled

## DELETE /api/teams/:id/invites/:inviteId (server.js:71)
- server.js:41 (+1 more) участник 403 → s5-1; 401 и чужая команда → checks
- server.js:80 ожидающее: владелец → s5-2, админ → s5-3; повтор → s5-4; чтение после → s5-5
- server.js:78 приглашение другой команды 404 → check c38; несуществующий id → checks
- server.js:79 409 `accepted` → s5-6

## POST /api/invites/:token/accept (server.js:88)
- 401 без токена, 404 неизвестный токен (server.js:78 +1 more) → checks
- server.js:94 410 `revoked` → s6-1
- server.js:95 409 `used` → s6-7
- server.js:96 410 `expired` → s6-2
- server.js:97 403 `wrong_user` → s6-3; другой регистр своего email подходит → s6-4
- server.js:99 вступление с ролью из приглашения → s6-4 (admin), s6-8 (member), состав → s6-5, до принятия 404 → check c54; статус в списке → s6-9; новая роль действует сразу → s6-6
- server.js:99 уже в команде: роль не меняется, а ответ называет роль из приглашения → report: Not settled
- кривой токен `%` в адресе, lib/app.js:114 → report: Not handled

## Not user-visible
- server.js:1 импорт `json` в строке require: без изменения поведения
- `uses` и `removed` в facts.md нет; старые маршруты /api/me и /api/teams/:id не менялись
