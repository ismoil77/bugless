# Review

## Questions (written before reading steps)
Q1 POST без токена → 401 `unauthorized` (server.js:38) →
Q2 POST member (bobur, команда 1) → 403 `forbidden` (server.js:41) →
Q3 POST в чужую команду (anna → команда 2) / несуществующую → 404 `not_found` (server.js:32) →
Q4 POST плохой email → 422 `bad_email` (invites.js:16) →
Q5 POST роль не admin/member (например owner) → 422 `bad_role` (invites.js:17) →
Q6 POST admin приглашает admin → 403 `only_owner` (invites.js:18); owner приглашает admin → 201 →
Q7 POST уже участник (другой регистр, ANNA@...) → 409 `already_member` (invites.js:20) →
Q8 POST тот же email ещё раз точно → 409 `duplicate`; другой регистр → по замыслу 409, код сравнивает строго (invites.js:22) — баг →
Q9 Лимит 5 активных: 5-е ещё проходит, 6-е → 409 `limit`; код `>` пускает 6-е (invites.js:23) — баг →
Q10 Просроченное pending не считается в лимит/дубликат (invites.js:11) →
Q11 Ответ 201: поля, status pending, expiresAt = +72 ч; код ставит +72 минуты (invites.js:36) — баг →
Q12 Невалидный JSON → 400 `bad_json` (server.js:43) →
Q13 GET список: member видит, новые сверху, {items,total,page,limit}, по умолчанию limit 10 page 1 (server.js:53-69) →
Q14 GET фильтр status один (pending) + total; неверный status → 422 `bad_status` (server.js:59) →
Q15 GET limit>50 → 50; limit<1/0 → 10 (server.js:62-63) →
Q16 GET чужая команда → 404; без токена 401 →
Q17 DELETE member → 403; pending → revoked, читается обратно; повтор → 200; accepted → 409 `accepted`; несуществующий id → 404 (server.js:71-86) →
Q18 Accept: свой токен → 200, становится участником с ролью (GET /api/teams/:id) (server.js:99-103) →
Q19 Accept revoked → 410 `revoked`; expired → 410 `expired`; accepted → 409 `used`; чужой email → 403 `wrong_user`; неизвестный токен → 404 (server.js:91-97) →
Q20 Accept email без учёта регистра (Dilnoza@Example.com vs dilnoza@) (server.js:97) →
Q21 Окно 72 ч: обе стороны (pending не просрочено принимается, просроченное — нет) →

## Answers
Q1 s6-1 | Q2 s3-1 | Q3 s4-1 (несуществующая команда — тот же `if (!role)` server.js:32, report) | Q4 missing → report (лимит 20) | Q5 missing → report | Q6 s1-2, s1-3 | Q7 s1-4 | Q8 s1-5, s4-3 | Q9 s4-2 (6-е); 5-е → report | Q10 missing → report | Q11 s1-1 | Q12 report | Q13 s3-2 | Q14 s3-3; bad_status report | Q15 s3-3; <1 report | Q16 report | Q17 s2-1, s2-2, read back s3-2; member 403 / repeat / 404 → report | Q18 s5-1, s5-2 | Q19 s3-5, s5-4, s5-3, s3-4; 404 report | Q20 s5-1 | Q21 s5-1 (внутри), s5-4 (снаружи)

## Mutants
- invites.js:23 `>` → s4-2 fails today (ok); MAX 5→4 survives (no 5th-allowed step, report)
- invites.js:22 case → s4-3; branch removed → s1-5
- invites.js:36 TTL → s1-1
- invites.js:11 expiry ignored → survives under `>=` (report)
- server.js:41 member check → s3-1; `!== 'owner'` → s1-2 fails (forbidden instead of only_owner)
- invites.js:18 → s1-2 / s1-3

## Recompute (node -e with checkInvite and the list sort on data.json + earlier steps)
- s4-2 now: null (201, bug) | s4-3 after s4-2 bug: {409, limit} | s4-3 if s4-2 refused: null (201, bug)
- team 1 list after s1-1, s1-3, s2-1: 6 — new.admin pending, new.member pending, Dilnoza@Example.com pending, farrukh revoked, old revoked, anna accepted; pending 3 → s3-2, s3-3 hold
- TTL 72*60*1000 ms = 72 min → s1-1 likely bug

## Problem found
- s1-6 (case duplicate in team 1): under the bug the code creates `Farrukh@Example.com`, so s3-2 (`total: 6`) and s3-3 (`total: 3`) would fail too, from a different bug. Moved to team 2 after s4-2 as s4-3: no stray invite in any combination of the two bugs, and it still fails while invites.js:22 is case-sensitive.
- inventory claimed s4-2 shows "expired not counted"; it does not (under `>=` 6 or 5 active both refuse). Moved to report.

## Changes vs steps.before-review.json
- s1-6 removed: was `Farrukh@Example.com` в команду 1 → 409 duplicate; its later list counts depended on the bug.
- s4-3 added: `Office1@Example.com` в команду 2 от Камолы → `409`, `{"error":"duplicate"}`, не создано (invites.js:22, intent).
