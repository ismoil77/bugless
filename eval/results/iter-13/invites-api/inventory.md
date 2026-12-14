# Inventory: приглашения в команду (api)

## Promises
- P1 Приглашать могут только owner и admin; админа — только owner; member и чужие получают отказ → s2-2, s2-3, s2-7, s2-9, s3-7
- P2 Проверки email/роли, дубликаты и уже-участники без учёта регистра, не больше 5 активных → s2-5, s2-6, s2-8, s2-11, s2-12, s2-13
- P3 Список видят все участники, новые сверху, 10 по умолчанию, не больше 50; отзыв идемпотентен, принятое не отзывается → s1-1…s1-4, s3-2…s3-5
- P4 Принятие делает участником с ролью из приглашения; revoked/expired/used/wrong_user → s4-2…s4-7

## POST /api/teams/:id/invites (server.js:36, invites.js:14)
- без токена 401 `unauthorized` (server.js:38) → s2-1
- чужая команда 404 `not_found` (server.js:32,40) → s2-2; несуществующая команда — та же ветка `if (!role)` → report: dropped (35-step cap)
- member 403 `forbidden` (server.js:41) → s2-3
- невалидный JSON 400 `bad_json` (server.js:43) → s2-4
- порядок проверок: email → роль → only_owner → already_member → duplicate → limit (invites.js:16-23) → s2-5
- `bad_email` 422, EMAIL_RE (invites.js:16) → s2-5
- `bad_role` 422, ROLES admin|member (invites.js:17) → s2-6
- `only_owner` 403 (invites.js:18) → s2-7; owner приглашает admin → s2-9
- `already_member` 409, без учёта регистра (invites.js:20) → s2-8
- `duplicate` 409 точное совпадение (invites.js:22) → s2-12
- `duplicate` сравнение с учётом регистра — расходится с задачей (invites.js:22) → s2-13, report: Likely bugs
- лимит `pending.length > MAX_PENDING`, MAX_PENDING = 5 (invites.js:6,23): пропускает 6-е, блокирует 7-е → граница 5 активных: s2-9 (5-е проходит), s2-11 (6-е), report: Likely bugs
- отозванные не считаются активными/дубликатами (isActive, invites.js:11) → s3-7
- просроченные не считаются активными/дубликатами (invites.js:11,21-22) → s2-14 (Камола снова приглашает `dilnoza@example.com` в «Офис» при просроченном id 4)
- 201 view: id, email, role, status, createdAt, expiresAt, token (invites.js:41) → s2-9
- TTL_HOURS = 72, но срок считается как TTL_HOURS * 60 * 1000 = 72 минуты (invites.js:7,36) → s2-9, report: Likely bugs
- email обрезается trim, регистр хранится как прислан (invites.js:15,31) → report: Not settled
- запись читается обратно → s2-10

## GET /api/teams/:id/invites (server.js:53)
- без токена 401 (server.js:55) → report: dropped (35-step cap, место отдано s2-14), та же проверка, что s2-1/s4-1
- не участник 404 `not_found` → s1-6
- member может смотреть → s1-1, s1-2
- `bad_status` 422 для статуса вне pending|accepted|revoked (server.js:59) → s1-5
- page по умолчанию 1, page<1 → 1 (server.js:60) → s1-1, s1-4
- limit по умолчанию 10, `limit < 1` → 10 (server.js:61-62) → s1-1, s1-4
- limit больше 50 → 50 (server.js:63) → s1-3
- сортировка createdAt по убыванию, затем id (server.js:66) → s1-1, s1-3
- фильтр по статусу → s1-3, s2-10, s3-4
- поля элементов списка, вторая страница → s1-2
- токены всех приглашений видны любому участнику (view, invites.js:41) → report: Not settled

## DELETE /api/teams/:id/invites/:inviteId (server.js:71)
- без токена 401 (server.js:73) → report: dropped (35-step cap), та же проверка, что s2-1/s4-1
- не участник 404 (server.js:75) → report: dropped (35-step cap), та же ветка teamFor, что s1-6/s2-2
- member 403 `forbidden` (server.js:76) → s3-1
- приглашение другой команды / нет такого 404 `not_found` (server.js:78) → s3-6
- принятое 409 `accepted` (server.js:79) → s3-5
- pending → revoked (server.js:80-84) → s3-2, перечитано s3-4
- повторный отзыв 200 без изменений → s3-3

## POST /api/invites/:token/accept (server.js:88)
- без токена 401 → s4-1
- неизвестный токен 404 `not_found` (server.js:93) → s4-8
- `revoked` 410 (server.js:94) → s4-5
- `used` 409 (server.js:95) → s4-4
- `expired` 410, `expiresAt <= now` (server.js:96) → s4-6; граница по времени → report: Not settled
- `wrong_user` 403, email без учёта регистра (server.js:97) → s4-7, s4-2 (`Dilnoza@Example.com` против `dilnoza@example.com`)
- добавление в members с ролью из приглашения (server.js:99) → s4-2, перечитано s4-3
- уже участник принимает — роль не меняется, приглашение помечается accepted (server.js:99) → report: Not settled
- тело 200 `{teamId, role, status}` (server.js:102) → s4-2

## Not user-visible
- invites.js:2 crypto — генерация токена; виден только как строка в s2-9
- seed.js — демо-данные, подготовка
