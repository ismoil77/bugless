# Инвентарь: приглашения в команду

## Promises
- P1 приглашают только владелец и админы, админа приглашает только владелец → s1-1, s1-2, s1-3, s1-4, s1-5
- P2 email и роль проверяются, повторы и участники отклоняются без учёта регистра → s2-1, s2-2, s2-3, s2-4, s2-5
- P3 не больше 5 активных, срок 72 часа → s5-2, s5-3, s1-2
- P4 список с фильтром и страницами виден любому участнику → s1-6, s3-3, s6-1 … s6-5, check c45
- P5 отзыв: ожидающее отзывается, повтор безопасен, принятое нельзя → s3-1, s3-2, s3-6
- P6 принятие даёт роль из приглашения, отказы 410/409/403 → s4-1 … s4-8, s3-4

## Маршруты и ветки
- server.js:36 `POST /api/teams/:id/invites`, 201 и поля ответа (server.js:50) → s1-1
- server.js:53 `GET /api/teams/:id/invites` → s1-6, s6-1
- server.js:71 `DELETE /api/teams/:id/invites/:inviteId` → s3-1
- server.js:88 `POST /api/invites/:token/accept` → s4-3, s4-6
- server.js:38, 55, 73, 90 `if (!user)`, 401 `unauthorized` на четырёх маршрутах → check c1, c2, c3, c4, c39
- server.js:32 `if (!role)`, 404 `not_found`: чужая и несуществующая команда (server.js:40, 57, 75 `if (t.error)`) → s1-5, check c5, c6, c7, c8
- server.js:41, 76 `t.role === 'member'`, 403 `forbidden` → s1-4, check c9, c12
- server.js:43 `body === null`, 400 `bad_json` → check c14
- server.js:46 `if (bad)`: отказ ничего не создаёт → check c21
- server.js:59 `bad_status` → check c45; пустой `status=` это без фильтра → check c38
- server.js:60 page: по умолчанию, 0, -1, не число, за концом → s6-1, s6-2, check c27, c28, c29, c30, c31
- server.js:61-63 limit: по умолчанию 10, `limit < 1`, не число, 1, 50, 51, 1000 → s6-1, s6-3, s6-4, check c32, c33, c34, c35, c36
- server.js:65 фильтр по статусу и команде, вместе со страницей; пустой результат → s3-3, s4-9, s6-5, check c37
- server.js:66 новые сверху → s1-6, s6-1
- server.js:78 `if (!inv)`, 404 `not_found`: чужое и несуществующее приглашение → check c10, c11, c13
- server.js:79 409 `accepted` → s3-6, check c41, c42
- server.js:80 отзыв ожидающего и повтор → s3-1, s3-2, s3-3
- server.js:93 неизвестный токен → check c22
- server.js:94 410 `revoked` → s3-4, check c43, c44
- server.js:95 409 `used` → s4-4, check c23
- server.js:96 `Date.parse(inv.expiresAt) <= Date.now()`, 410 `expired` → s4-2, check c25
- server.js:97 403 `wrong_user`, регистр не важен → s4-1, s4-3, check c24, c26
- server.js:99 уже участник: роль в команде не меняется → s4-7, s4-8
- invites.js:15 trim адреса → s3-5; не строка → check c15, c16
- invites.js:16 `bad_email` → s2-1, check c17; порядок email, потом роль → check c19
- invites.js:17 `bad_role` → s2-2, check c18
- invites.js:18 `only_owner` → s1-3
- invites.js:20 `already_member` → s2-5, check c20
- invites.js:22 `duplicate`: тот же регистр → s2-3, check c40; другой регистр, вероятный баг → s2-4
- invites.js:23 `MAX_PENDING = 5`, `pending.length > MAX_PENDING`, `limit`: пятое → s5-2; шестое, вероятный баг → s5-3, s5-4
- invites.js:36 `TTL_HOURS = 72`, `TTL_HOURS * 60 * 1000`, вероятный баг → s1-2
- invites.js:11 просроченное не считается активным → s5-2
- отозванный адрес можно пригласить снова → s3-5

## Комбинации
- роль приглашающего × роль приглашения: владелец+admin → s1-2; админ+member → s1-1; админ+admin → s1-3; участник → s1-4; посторонний → s1-5
- статус × действие: отзыв pending, revoked, accepted → s3-1, s3-2, s3-6; принятие pending, revoked, accepted, просроченное → s4-3, s3-4, s4-4, s4-2
- права новичка с тем же токеном после принятия → s4-5

## В отчёт
- `%` в пути роняет сервер, lib/app.js:114 → report: Not handled
- нет предела длины email, invites.js:16 → report: Not handled
- база читается до чтения тела, server.js:39-49 → report: Not handled
- `status=pending` содержит просроченные → s5-1, report: Not settled
- список отдаёт `token` любому участнику, invites.js:41 → report: Not settled
- `createdAt` в ответе не описан → s1-1, report: Not settled
- отзыв просроченного делает его `revoked`, server.js:80 → report: Not settled
- админ может отозвать приглашение на роль `admin`, server.js:76 → report: Not settled
- `removed` и `uses` в facts.md нет

## Not user-visible
- server.js:66 порядок по id при одинаковом `createdAt`: внутренняя подстраховка
- seed.js: демо-приглашения, только данные стенда
