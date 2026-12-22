# Вопросы к проверке (написаны до чтения шагов)

Формат: вопрос [место в коде] → ответ (id шага, проверка или строка отчёта; заполняется во второй половине).

## Создание: POST /api/teams/:id/invites
- Владелец приглашает member: 201, в ответе id, email, role, status `pending`, expiresAt, token? [server.js:47-50, invites.js:27-41] → s1-1
- Срок действия нового приглашения ровно 72 часа (expiresAt − createdAt)? ВЕРОЯТНЫЙ БАГ: `TTL_HOURS * 60 * 1000` даёт 72 минуты [invites.js:7, 36] → s1-2 (вероятный баг)
- Созданное приглашение читается обратно в списке GET с теми же email, role, status? [server.js:48-49, 64-68] → s1-6
- Админ приглашает member: 201? [server.js:41, invites.js:18] → s1-1
- Владелец приглашает admin: 201, role `admin`? [invites.js:17-18] → s1-2
- Админ приглашает admin: 403 `only_owner`, приглашение не появилось? [invites.js:18] → s1-3, s1-6
- Участник (Бобур) приглашает: 403 `forbidden`, список не изменился? [server.js:41] → s1-4, s1-6
- Чужая команда (Дилноза или Камола в команду 1): 404 `not_found`? [server.js:32, 40] → s1-5
- Несуществующая команда: 404 `not_found`? [server.js:30-32] → c5
- Без токена и с неизвестным токеном: 401 `unauthorized`? [server.js:38, lib/app.js:99-105] → c1, c39
- Тело не JSON: 400 `bad_json`? [server.js:43] → c14
- Email без @, без точки в домене, с пробелом внутри: 422 `bad_email`? [invites.js:8, 16] → s2-1, c17, c19
- Email пустой или не передан, пустое тело: 422 `bad_email`? [invites.js:15-16, lib/app.js:49] → c15, c16
- Пробелы по краям email обрезаются, приглашение создаётся с чистым адресом? [invites.js:15, 31] → s3-5
- Роль `owner`: 422 `bad_role`? [invites.js:4, 17] → s2-2
- Роль не передана или неизвестная: 422 `bad_role`? [invites.js:17] → c18
- Тот же email с активным приглашением, точно тем же написанием: 409 `duplicate`, второй записи нет? [invites.js:22] → s2-3, c40, c21
- Тот же email в другом регистре (FARRUKH@Example.com): 409 `duplicate`? ВЕРОЯТНЫЙ БАГ: сравнение `i.email === email` учитывает регистр [invites.js:22] → s2-4 (вероятный баг)
- Email участника команды: 409 `already_member`? [invites.js:19-20] → c20
- Email участника в другом регистре (ANNA@example.com): 409 `already_member`? [invites.js:20] → s2-5
- Новое приглашение на адрес с отозванным приглашением (old@example.com) проходит, 201? [invites.js:11, 21-22] → s3-5 (адрес с отозванным)
- Новое приглашение на адрес с просроченным приглашением (dilnoza@example.com, команда 2) проходит, 201? [invites.js:11, 21-22] → s5-2
- Активное приглашение на тот же email в другой команде не мешает (farrukh@example.com в команду 2): 201? [invites.js:21] → s3-5 (у Дилнозы было приглашение и в «Офис»)

## Лимит 5 активных
- Пятое активное приглашение проходит: 201 (в seed команды 1 уже одно активное, id 3)? [invites.js:6, 23] → s5-2
- Шестое: 409 `limit`, запись не создана, total прежний? ВЕРОЯТНЫЙ БАГ: `pending.length > MAX_PENDING` пропускает шестое, отказ только на седьмом [invites.js:23] → s5-3, s5-4 (вероятный баг)
- Отозванные и принятые не занимают место в лимите? После отзыва одного из пяти новое приглашение проходит: 201? [invites.js:11, 21] → s3-5 через общий фильтр isActive; при полном лимите отдельно не проверяется
- Просроченное ожидающее не занимает место в лимите (команда 2, id 4)? [invites.js:11] → s5-2
- Лимит отдельный для каждой команды: при полной команде 1 в команду 2 пригласить можно? [invites.js:21] → s5-2 (в «Складе» в это время тоже есть активные)

## Список: GET /api/teams/:id/invites
- Владелец видит `{ items, total, page, limit }`, по умолчанию page 1, limit 10? [server.js:60-61, 68] → s6-1, s5-1
- Новые сверху: порядок строк по именам адресов (farrukh, old, anna в seed команды 1)? [server.js:66] → s1-6, s6-1
- Админ видит список: строки и значения (email, role, status)? [server.js:53-68] → s3-3 (другая роль, код один)
- Участник `member` видит список, 200: те же строки и значения? [server.js:57, нет проверки роли] → s1-6
- Участник `member` получает в списке `token` каждого приглашения: в задаче это не оговорено; принять чужое мешает `wrong_user`, но строка в отчёт нужна? [invites.js:41, server.js:67] → report: Not settled
- Приглашения чужой команды не попадают в список (dilnoza@example.com, id 4, не виден в команде 1)? [server.js:65] → s1-6
- `status=pending`: только ожидающие, total по фильтру, old и anna отсутствуют? [server.js:65] → s5-1, c12
- `status=accepted` и `status=revoked` доступны (один и тот же код, хватит одного значения отдельно)? [server.js:65, invites.js:5] → s3-3, s4-9, c42
- Просроченное ожидающее видно в `status=pending` команды 2 (статуса `expired` в коде нет)? [server.js:65] → s5-1, report
- Неизвестный status: 422 `bad_status`? [server.js:59] → c45
- Пустой `status=` равен отсутствию фильтра? [server.js:59, 65] → c38
- `limit=1&page=2`: вторая строка, total полный, без повтора первой страницы? [server.js:67] → c31, s6-2
- Больше 10 записей: без параметров ровно 10 строк, остальные на `page=2`? [server.js:61, 67] → s6-1, c31
- `limit=50` отдаёт limit 50; `limit=51` (и 1000) тоже limit 50? [server.js:63] → s6-3, s6-4, c36
- При более чем 50 записях `limit=51` отдаёт ровно 50 строк? (или только поле limit, если таких данных нет) [server.js:63, 67] → s6-4
- `limit=1` работает как 1; `limit=0`, отрицательный и не число дают 10? [server.js:61-62] → c35, c32, c33, c34
- `page=0`, отрицательная и не число дают page 1? [server.js:60] → c27, c28, c29
- Страница за концом списка: 200, items пустой, total прежний? [server.js:67-68] → c30
- Без токена: 401 `unauthorized`? [server.js:55] → c2, c39
- Чужая и несуществующая команда: 404 `not_found`? [server.js:57] → c7, c6

## Отзыв: DELETE /api/teams/:id/invites/:inviteId
- Владелец отзывает ожидающее: 200, status `revoked`, в списке тоже `revoked`? [server.js:80-85] → s3-6 (владелец проходит проверку роли, server.js:76); успешный отзыв: s3-1 от админа, та же ветка
- Админ отзывает ожидающее: 200, `revoked`? [server.js:76] → s3-1, s3-3
- Админ отзывает приглашение на роль admin: код разрешает, задача не запрещает? [server.js:76] → report: Not settled (добавлено)
- Повторный отзыв: 200, status `revoked`, ничего не изменилось? [server.js:80, 85] → s3-2
- Принятое (id 1): 409 `accepted`, запись осталась `accepted`, Анна в команде? [server.js:79] → s3-6, c41, c42
- Участник отзывает: 403 `forbidden`, приглашение осталось `pending`? [server.js:76] → c9, c12
- Несуществующий id приглашения: 404 `not_found`? [server.js:77-78] → c11
- Приглашение другой команды через свою (id 4 через команду 1): 404 `not_found`, запись не изменилась? [server.js:77-78] → c10, c13
- Чужая и несуществующая команда: 404 `not_found`? [server.js:75] → c8; несуществующая: та же ветка teamFor, c5, c6
- Без токена: 401 `unauthorized`? [server.js:73] → c3
- Просроченное ожидающее можно отозвать: 200, `revoked`? [server.js:80] → report: Not settled

## Принятие: POST /api/invites/:token/accept
- Приглашённый (Дилноза) принимает действующее: 200, `{ teamId, role, status: 'accepted' }`? [server.js:102] → s4-3
- После принятия он есть в GET /api/teams/:id с ролью из приглашения? [server.js:99, 19-23] → s4-8
- Роль берётся из приглашения и для `admin`, а не всегда `member` (принятый админ может приглашать)? [server.js:99] → s4-5, s4-8
- После принятия приглашение в списке `accepted`? [server.js:100] → s4-9
- Регистр email при принятии не важен (приглашение на DILNOZA@example.com принимает Дилноза)? [server.js:97] → s4-3
- Отозванное (`inv-revoked`): 410 `revoked`? [server.js:94] → c43
- Только что отозванное приглашение приглашённый уже не примет: 410 `revoked`, в команде его нет? [server.js:94] → s3-4, c44
- Уже принятое (`inv-accepted`, и повтор сразу после своего принятия): 409 `used`, второго участника нет? [server.js:95, 99] → s4-4, c23, s4-8
- Просроченное (`inv-expired`, Дилноза): 410 `expired`, в команде 2 её нет, приглашение `pending`? [server.js:96] → s4-2, c25, c26, c13
- Другая сторона срока: ещё действующее принимается, в том числе созданное более 72 минут, но менее 72 часов назад? (ловит срок в минутах, см. баг invites.js:36) [server.js:96] → s4-3 (48 часов), s1-2
- Приглашение на другой email (`inv-farrukh` от Дилнозы): 403 `wrong_user`, приглашение осталось `pending`, в команде её нет? [server.js:97] → s4-1, c24, c26, c13
- Неизвестный токен приглашения: 404 `not_found`? [server.js:93] → c22
- Без токена входа: 401 `unauthorized`, приглашение осталось `pending`? [server.js:90] → c4, c12
- Уже состоящий в команде принимает своё ожидающее приглашение: 200, дубля участника нет, прежняя роль сохраняется, хотя ответ называет роль приглашения? (нужны подготовленные данные; иначе строка в отчёте) [server.js:99, 102] → s4-7, s4-8, report

## Прочее
- Старые маршруты живы: GET /api/health, /api/me, /api/teams/:id отвечают как раньше? (дифф server.js их не менял, добавлен только импорт `json`) [server.js:4-24] → c26 и s4-8 (/api/teams/:id); health и /api/me не изменены
- Одновременные POST: данные читаются до ожидания тела (`teamFor` до `await json`), медленный запрос может затереть чужое сохранение или обойти лимит; строка в отчёте? [server.js:39, 42, 49] → report: Not handled
- Перезапуск `node seed.js` сбрасывает данные к исходным (для restore)? [seed.js:6] → cleanup в steps.json

# Утверждения и сколько смотреть (раздел 4 и 5)

- s1-1 [server.js:41,50; invites.js:27-41]: Код `201` / в ответе поля / список одного вида
- s1-2 [invites.js:18; срок: задача против invites.js:36]: Код `201` / `role` равно `admin`, а `expiresAt` ровно на 3 суток (72 часа) позже `createdAt`: время то же, дата на три дня больше
- s1-3 [invites.js:18]: Код `403`, тело `{"error":"only_owner"}`
- s1-4 [server.js:41]: Код `403`, тело `{"error":"forbidden"}`
- s1-5 [server.js:32,40]: Код `404`, тело `{"error":"not_found"}`
- s1-6 [server.js:64-68]: Код `200` / `total` равно `6` / в `items` сверху вниз (`email` / `role` / `status`) / список одного вида
- s2-1 [invites.js:8,16]: Код `422`, тело `{"error":"bad_email"}`
- s2-2 [invites.js:17]: Код `422`, тело `{"error":"bad_role"}`
- s2-3 [invites.js:22]: Код `409`, тело `{"error":"duplicate"}`
- s2-4 [задача против invites.js:22]: Код `409`, тело `{"error":"duplicate"}`
- s2-5 [invites.js:20]: Код `409`, тело `{"error":"already_member"}`
- s3-1 [server.js:80-85]: Код `200` / в ответе `id` равно `5` / `status` равно `revoked`
- s3-2 [server.js:80,85]: Снова код `200` / `status` по-прежнему `revoked`
- s3-3 [server.js:65-68]: Код `200` / `total` равно `2` / в `items` только / список одного вида
- s3-4 [server.js:94]: Код `410`, тело `{"error":"revoked"}`
- s3-5 [invites.js:11,15,31]: Код `201` / `email` без пробелов: `dilnoza@example.com` / `status` равно `pending`
- s3-6 [server.js:79]: Код `409`, тело `{"error":"accepted"}`
- s4-1 [server.js:97]: Код `403`, тело `{"error":"wrong_user"}`
- s4-2 [server.js:96]: Код `410`, тело `{"error":"expired"}`
- s4-3 [server.js:97,102]: Код `200` / в ответе поля / список одного вида
- s4-4 [server.js:95]: Код `409`, тело `{"error":"used"}`
- s4-5 [server.js:41,99]: Код `201` / `email` равно `shahlo@example.com` / `status` равно `pending`
- s4-6 [server.js:99-102]: Код `200` / в ответе поля / список одного вида
- s4-7 [server.js:99,102]: Код `200` / `role` равно `member` / `status` равно `accepted`
- s4-8 [server.js:19-23,99]: Код `200` / в `members` ровно трое (`name` / `email` / `role`) / список одного вида
- s4-9 [server.js:65-66,100]: Код `200` / `total` равно `3` / в `items` только / список одного вида
- s5-1 [server.js:65-66]: Код `200` / `total` равно `5` / в `items` / список одного вида
- s5-2 [invites.js:11,21-23]: Код `201` / `email` равно `rustam@example.com` / `status` равно `pending`
- s5-3 [задача против invites.js:23]: Код `409`, тело `{"error":"limit"}`
- s5-4 [server.js:46,65-66; задача против invites.js:23]: Код `200` / `total` равно `6` / в `items` только (без `umid@example.com`) / список одного вида
- s6-1 [server.js:60-68]: Код `200` / в ответе 10 строк / список одного вида
- s6-2 [server.js:60,67]: Код `200` / `page` равно `6` / в `items` только / список одного вида
- s6-3 [server.js:63]: Код `200` / `limit` равно `50` / последняя строка `arhiv-50@example.com`
- s6-4 [server.js:63]: Код `200` / `limit` равно `50` / последняя строка по-прежнему `arhiv-50@example.com`
- s6-5 [server.js:65,67]: Код `200` / `total` равно `12` / в `items` только / список одного вида

# Пересчёт прогоном

Команда: `node tmp-review/run.js` (временная копия приложения и текущего data.json на другом порту; стенд не тронут). Подряд идут все проверки, затем все шаги: как есть, с исправленными тремя багами и с 33 поломками по одной.
- Проверки: 45 из 45 проходят на обоих вариантах.
- Ответы шагов на исправленной копии сверены с `expect`; полный вывод в `tmp-review/out.txt`.
- На текущем коде с `expect` расходятся s1-2, s2-4, s5-3, s5-4: это три вероятных бага.

- `killed   MAX_PENDING = 5 => MAX_PENDING = 4 | s5-2 s5-4`
- `killed   MAX_PENDING = 5 => MAX_PENDING = 6 | s5-3 s5-4`
- `killed   TTL_HOURS = 72 => TTL_HOURS = 71 | s1-1 s1-2 s3-5 s4-5 s5-2`
- `killed   inv.status === 'pending' &&  =>  | s3-5`
- `killed    && Date.parse(inv.expiresAt) > now =>  | s5-2 s5-4`
- `killed   body.role === 'admin' &&  =>  | s1-1 s1-6 s4-5`
- `killed   body.role === 'admin' && inviterRole !== 'owner' => false | s1-3 s1-6`
- `killed   e.toLowerCase() === email.toLowerCase() => e === email | s2-5`
- `killed   i.teamId === team.id &&  =>  | s1-1 s1-2 s1-6 s3-5 s4-5 s5-2`
- `killed   body.email.trim(), => body.email, | s3-5`
- `killed   ['admin', 'member'] => ['admin', 'member', 'owner'] | s2-2`
- `killed   limit < 1 => limit < 2 | c35`
- `killed   if (limit < 1) limit = 10; =>  | c33`
- `killed   Math.min(limit, 50) => Math.min(limit, 51) | s6-4 c36`
- `killed   Math.min(limit, 50) => Math.min(limit, 49) | s6-3 s6-4 c36`
- `killed   ) || 10 => ) || 11 | s1-6 s3-3 s4-9 s5-1 s5-4 s6-1`
- `killed   i.teamId === t.team.id && (!status => (!status | s1-6 s3-3 s4-9 s5-1 s5-4 s6-1`
- `killed   (!status || i.status === status) => true | s3-3 s4-9 s6-5 c12 c42 c37`
- `killed   b.createdAt.localeCompare(a.createdAt) => a.createdAt.localeCompare(b.createdAt) | s1-6 s3-3 s4-9 s5-1 s5-4 s6-1`
- `killed   Math.max(1,  => Math.max(0,  | c28`
- `killed    && i.teamId === t.team.id); => ); | s4-1 s4-3 s4-4 s4-5 s4-8 s4-9`
- `killed   if (inv.status === 'accepted') return sendJson(res, 409, { error: 'accepted' }); =>  | s3-6 c41`
- `killed   inv.status = 'revoked'; =>  | s3-1 s3-2 s3-3 s3-4 s3-5`
- `killed   if (inv.status === 'revoked') return => if (false) return | s3-4 s3-5 c43`
- `killed   if (inv.status === 'accepted') return { => if (false) return { | s4-4 c23`
- `killed   if (Date.parse(inv.expiresAt) <= Date.now()) => if (false) | s4-2 s4-5 s4-8 s4-9 c25 c26`
- `killed   <= Date.now() => >= Date.now() | s4-1 s4-2 s4-3 s4-4 s4-5 s4-6`
- `killed   inv.email.toLowerCase() !== user.email.toLowerCase() => inv.email !== user.email | s4-3 s4-4 s4-5 s4-8 s4-9`
- `killed   inv.email.toLowerCase() !== user.email.toLowerCase() => false | s4-1 s4-3 s4-5 s4-8 c24 c26`
- `killed   if (!team.members.some((m) => m.userId === user.id))  =>  | s4-8`
- `killed   role: inv.role }); => role: 'member' }); | s4-5 s4-8`
- `killed   inv.status = 'accepted'; =>  | s4-3 s4-4 s4-6 s4-7 s4-9`
- `killed   if (status && !STATUSES.includes(status)) => if (false) | c45`

# Три критика

- Тестировщик: после отказа `limit` список не перечитывался (→ s5-4); у отказов `duplicate`, `accepted`, `revoked` не было чтения назад (→ c40, c41, c42, c43, c44); состояние «Офиса» читалось до отказов в принятии (→ c13 перенесена после c26).
- Кто идёт по шагам: s6-1, s6-2, s6-5 перегружены (→ сокращены).
- Аудитор кода: утверждений, которым код противоречит, кроме трёх багов, нет.

# Предупреждения --check

- Маршруты `POST /api/teams/:id/invites` и другие: шаблон маршрута из server.js:36, 53, 71, 88; в шагах он есть как адрес с подставленными id в `request`.
- `TTL_HOURS * 60 * 1000`: выражение из invites.js:36, а не текст ответа; s1-2 проверяет его результат (72 часа).

# Изменения против steps.before-review.json

- s5-4: шага не было; теперь список ожидающих «Магазина» после отказа, `total` 6 без `umid@example.com` (server.js:46, invites.js:23, вопрос о лимите).
- s6-6: был шагом «Код 422, тело {"error":"bad_status"}»; стал проверкой c45: статус вне задачи (server.js:59), место отдано s5-4, предел 35 шагов.
- s6-1: было «Код 200, 10 строк от arhiv-01@example.com (самое новое) до arhiv-10@example.com, под ними:»; теперь все значения одним списком (раздел 5).
- s6-2, s6-5: «в items 5 строк» и «2 строки» заменены на «только»: число строк видно по списку (раздел 5).
- checks.json: добавлены c39–c45, c12 требует отсутствия `old@` и `anna@` (server.js:65), c13 идёт после отказов в принятии.
