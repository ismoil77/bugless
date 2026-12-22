POST приглашения владельцем (tok-olim) с ролью member: 201, поля id, email, role, status `pending`, expiresAt, token? — server.js:36, server.js:50, invites.js:41
Лишнее против задачи поле createdAt в ответе 201: замечено в отчёте или шаге? — invites.js:41
POST приглашения админом (tok-anna) с ролью member: 201? — server.js:41, server.js:46
Владелец приглашает с ролью admin: 201 и role `admin`? — invites.js:18
Админ приглашает с ролью admin: 403 `only_owner`, и приглашение не появилось в списке? — invites.js:18
Участник (tok-bobur) приглашает: 403 `forbidden`, список не изменился? — server.js:41
POST без токена и с неизвестным токеном: 401 `unauthorized`? — server.js:38
POST в чужую команду (tok-kamola в команду 1, tok-olim в команду 2): 404 `not_found`? — server.js:32, server.js:40
POST в несуществующую команду: 404 `not_found`? — server.js:32
POST с битым JSON: 400 `bad_json`? — server.js:43
POST без тела или без email: 422 `bad_email`? — invites.js:15, invites.js:16
POST с неправильным email (без @, без точки в домене, с пробелом внутри): 422 `bad_email`? — invites.js:8, invites.js:16
Email с пробелами по краям: принимается и сохраняется обрезанным? — invites.js:15, invites.js:31
POST с ролью `owner`: 422 `bad_role`? — invites.js:4, invites.js:17
POST без роли: 422 `bad_role`? — invites.js:17
Повторное приглашение точно на тот же адрес: 409 `duplicate`, второе приглашение не создано? — invites.js:22
Повторное приглашение на тот же адрес в другом регистре (Farrukh@Example.com): 409 `duplicate`, как требует задача? — invites.js:22
Адрес, приглашённый в другой команде, не считается дублем в этой? — invites.js:21
Приглашение на адрес после отзыва прежнего (old@example.com): 201, а не `duplicate`? — invites.js:11, invites.js:22
Приглашение на адрес с просроченным приглашением (dilnoza@example.com, команда 2, tok-kamola): 201, а не `duplicate`? — invites.js:11, invites.js:21
Адрес участника команды (bobur@example.com): 409 `already_member`? — invites.js:20
Адрес участника в другом регистре (BOBUR@example.com): 409 `already_member`? — invites.js:20
Пятое активное приглашение в команде: 201? — invites.js:6, invites.js:23
Шестое активное приглашение: 409 `limit`, как требует задача, и активных остаётся 5? — invites.js:6, invites.js:23
Просроченные, отозванные и принятые приглашения не занимают место в лимите 5? — invites.js:11, invites.js:21
Приглашения другой команды не занимают место в лимите? — invites.js:21
После отзыва одного из пяти активных снова можно пригласить: 201? — invites.js:21, server.js:81
expiresAt нового приглашения ровно на 72 часа позже createdAt, как требует задача? — invites.js:7, invites.js:36
Созданное приглашение после POST видно первым в списке GET с теми же email, ролью и статусом? — server.js:48, server.js:66
GET списка владельцем: все приглашения команды по именам, новые сверху (farrukh, old, anna в исходных данных), и total? — server.js:64, server.js:66, server.js:68
GET списка админом: те же строки, 200? — server.js:53
GET списка участником member (tok-bobur): 200, те же строки с email, ролью и статусом? — server.js:53
Участник member видит в списке token чужих приглашений: замечено в отчёте? — server.js:67, invites.js:41
GET списка не содержит приглашений другой команды (dilnoza@example.com из команды 2)? — server.js:65
GET списка без токена: 401 `unauthorized`? — server.js:55
GET списка чужой и несуществующей команды: 404 `not_found`? — server.js:32, server.js:57
Фильтр status=pending один: только ожидающие, верный total, нет принятых и отозванных? — server.js:65
Фильтры status=accepted и status=revoked: anna@example.com и old@example.com соответственно? — invites.js:5, server.js:65
Просроченное приглашение в списке остаётся со статусом `pending` и попадает в status=pending? — server.js:65
Неизвестный status: 422 `bad_status`? — server.js:59
Пустой status (`?status=`): отдаётся весь список? — server.js:59, server.js:65
Без page и limit: page 1, limit 10, при 11 и больше записях в items ровно 10, total полный? — server.js:60, server.js:61, server.js:67
page и limit вместе (page=2&limit=2): вторая порция без повторов и пропусков, total полный? — server.js:67
Фильтр status вместе с page и limit: total считается по фильтру? — server.js:65, server.js:67, server.js:68
limit=50: отдаётся limit 50? — server.js:63
limit=51 (или 100): 200 и limit 50, не ошибка? — server.js:63
При более чем 50 записях limit=100 возвращает ровно 50 items? — server.js:63, server.js:67
limit=1: одна запись и limit 1? — server.js:62
limit=0, отрицательный и не число: limit 10? — server.js:61, server.js:62
page=0, отрицательный и не число: page 1? — server.js:60
page за концом списка: 200, items пустой, total прежний? — server.js:67
DELETE ожидающего приглашения владельцем: 200 и status `revoked`? — server.js:80, server.js:81, server.js:85
DELETE ожидающего приглашения админом: 200 и status `revoked`? — server.js:76, server.js:80
После отзыва GET показывает приглашение как `revoked`, и его нет в status=pending? — server.js:83, server.js:65
Повторный DELETE того же приглашения: снова 200 и `revoked`, список не изменился? — server.js:80, server.js:85
DELETE участником member: 403 `forbidden`, приглашение осталось `pending`? — server.js:76
DELETE принятого приглашения (id 1): 409 `accepted`, запись осталась `accepted`? — server.js:79
DELETE несуществующего inviteId: 404 `not_found`? — server.js:78
DELETE приглашения другой команды через свою (tok-olim, команда 1, id 4): 404 `not_found`, запись не изменилась? — server.js:77, server.js:78
DELETE в чужой команде: 404 `not_found`? — server.js:32, server.js:75
DELETE без токена: 401 `unauthorized`? — server.js:73
Принятие своего приглашения (tok-dilnoza): 200, teamId, role, status `accepted`? — server.js:88, server.js:102
После принятия GET /api/teams/:id показывает нового участника с ролью из приглашения, и сам он видит команду (до этого 404)? — server.js:99, server.js:18
Принятие приглашения с ролью admin даёт роль admin, и новый админ может приглашать? — server.js:99, server.js:41
После принятия приглашение в списке со статусом `accepted`? — server.js:100
Приглашение на email в другом регистре принимает владелец адреса (Dilnoza@Example.com, tok-dilnoza): 200? — server.js:97
Повторное принятие того же токена: 409 `used`, участник не задвоен? — server.js:95, server.js:99
Принятие отозванного (inv-revoked): 410 `revoked`? — server.js:94
Принятие приглашения, отозванного только что через DELETE: 410 `revoked`, человек не стал участником? — server.js:94, server.js:81
Принятие просроченного (inv-expired, tok-dilnoza): 410 `expired`, человек не стал участником команды 2? — server.js:96
Принятие незадолго до срока проходит, сразу после срока даёт 410 `expired` (обе стороны границы)? — server.js:96
Приглашение, созданное через POST, ещё принимается через 2 часа и позже в пределах 72 часов? — invites.js:36, server.js:96
Принятие приглашения на другой email (inv-farrukh, tok-dilnoza): 403 `wrong_user`, приглашение осталось `pending`, состав команды прежний? — server.js:97
Принятие несуществующего токена: 404 `not_found`? — server.js:93
Принятие без токена авторизации: 401 `unauthorized`, приглашение не изменилось? — server.js:90
Если приглашённый уже в команде к моменту принятия: второй записи участника нет, прежняя роль сохраняется? — server.js:99
Одновременные POST одного адреса или на последнее место лимита: данные читаются до ожидания тела, возможна потеря записи или обход лимита; есть строка в отчёте? — server.js:39, server.js:42, server.js:49
Старые GET /api/me и GET /api/teams/:id отвечают как раньше (состав, роли, 401, 404)? — server.js:6, server.js:13
Исправлено: шестое приглашение не создано после отказа, ответа не было → s4-2 — invites.js:23
Исправлено: после отказа expired человек не стал участником, ответа не было → s5-11 — server.js:96
Исправлено: поля строки списка у member → c34, пустой status → c33 — invites.js:41, server.js:59
Перенесено: s1-6 (чужая команда, та же ветка, что c8) → c35 — server.js:32
Перегружены: s1-2 (4 вещи, срок ушёл в s1-1), s2-1 (число строк ушло в список) — invites.js:36, server.js:67
