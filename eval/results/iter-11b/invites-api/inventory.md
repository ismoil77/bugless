# Опись изменения: приглашения в команду (invites.js, server.js, seed.js)

## POST /api/teams/:id/invites (server.js:36-51, invites.js:14-25)
- Нет/неверный токен → 401 `{"error":"unauthorized"}` (server.js:38) → report: не вошло в 20 шагов
- Не участник команды (чужая) → 404 `{"error":"not_found"}` (server.js:29-31) → s4-1
- Несуществующая команда → 404 `{"error":"not_found"}` (та же ветка teamFor) → report: не вошло, та же ветка, что s4-1
- Роль member → 403 `{"error":"forbidden"}` (server.js:41) → s1-2
- Неверный JSON → 400 `{"error":"bad_json"}` (server.js:43) → report: не вошло в 20 шагов
- Порядок проверок: email → role → only_owner → already_member → duplicate → limit (invites.js:15-23) → s2-4, s2-5, s3-1, s2-3, s2-2, s4-6
- Email обрезается (`trim`), регулярка `^[^\s@]+@[^\s@]+\.[^\s@]+$` → 422 `{"error":"bad_email"}` → s2-4 (обрезка → s4-4)
- Роль не `admin`/`member` → 422 `{"error":"bad_role"}` → s2-5
- Админа приглашает не owner → 403 `{"error":"only_owner"}` → s3-1
- Адрес участника без учёта регистра → 409 `{"error":"already_member"}` → s2-3
- Повтор активного приглашения: сравнение `i.email === email` С учётом регистра (invites.js:22) — против задачи → s2-2 (вероятный баг)
- Лимит: `pending.length > MAX_PENDING` (invites.js:23) пускает шестое — против задачи (5) → s4-4 (пятое проходит), s4-6 (шестое, вероятный баг)
- Активное = pending и expiresAt > now; просроченное не в счёт (invites.js:11) → s4-4
- Ответ 201 `{ id, email, role, status:'pending', createdAt, expiresAt, token }` (invites.js:41) → s4-4
- Срок: TTL_HOURS * 60 * 1000 = 72 минуты, а не 72 часа (invites.js:36) → s4-4 (вероятный баг)
- Email сохраняется в исходном регистре, без пробелов (invites.js:31) → s4-4; созданное читается обратно в списке → s4-5
- Админ приглашает участника → 201 → report: не вошло в 20 шагов (админ проходит проверку прав в s3-1, s3-5)

## GET /api/teams/:id/invites (server.js:53-68)
- 401 без токена; 404 не участник → report: не вошло (ветки общие с POST, s4-1)
- Неизвестный status → 422 `{"error":"bad_status"}` (server.js:59) → report: не вошло в 20 шагов
- Смотреть может member → s1-1
- page по умолчанию 1, `page<1`/мусор → 1 → report: не вошло
- limit по умолчанию 10, `<1`/мусор → 10, больше 50 → 50 → s1-1 (10), s4-5 (50)
- Фильтр по status → s4-5 (pending; просроченное pending в него попадает → отчёт: Не решено)
- Сортировка по createdAt, новые сверху → s1-1, s4-5
- Ответ `{ items, total, page, limit }` → s1-1, s4-5
- В `items` виден `token` каждого приглашения любому участнику → report: Не решено

## DELETE /api/teams/:id/invites/:inviteId (server.js:70-85)
- 401; 404 команда → report: не вошло (общие ветки)
- member → 403 `{"error":"forbidden"}` (server.js:75) → report: не вошло (тот же ответ, что s1-2)
- Нет приглашения в этой команде → 404 `{"error":"not_found"}` (server.js:77) → report: не вошло
- Принятое → 409 `{"error":"accepted"}` (админом) → s3-5
- pending → revoked, 200 (владельцем) → s4-2, чтение обратно s4-5; успешный отзыв админом → report: не вошло
- Повторный отзыв → 200 без изменений → s4-3
- Отзыв просроченного pending тоже даёт revoked → report: Не решено

## POST /api/invites/:token/accept (server.js:87-104)
- 401 без токена → report: не вошло
- Нет такого токена → 404 `{"error":"not_found"}` → report: не вошло в 20 шагов
- revoked → 410 `{"error":"revoked"}` → s5-2
- accepted → 409 `{"error":"used"}` → s5-3
- просрочено → 410 `{"error":"expired"}` → s5-1
- другой email → 403 `{"error":"wrong_user"}`, сравнение без регистра → s5-4, s5-5
- Порядок: revoked → used → expired → wrong_user (чужой человек на просроченное получает expired) → report: Не решено
- Успех: 200 `{teamId, role, status:'accepted'}`, участник с ролью из приглашения → s5-5, s5-6
- Уже участник принимает: роль не меняется, приглашение всё равно accepted → report: Не решено

## Числа
- MAX_PENDING 5 → s4-4 (пятое), s4-6 (шестое); TTL 72 ч → s4-4; limit 10/50 → s1-1, s4-5
