# Review questions (written before reading the steps)

## Intent
Q1. Main path: valid name/email/password + ticked box → welcome page `Добро пожаловать, <имя>!` with `Теперь войдите со своим email и паролем.` and link `Войти`. →
Q2. The new account really exists: sign in with the new email/password from the welcome link → home `Здравствуйте, <имя>`. →
Q3. Name 2 chars accepted (after trim), 1 char refused `Имя: от 2 до 40 символов`. →
Q4. Name 40 chars accepted; 41 cannot be typed (maxlength=40, counter `40/40`); 41 via API → 422 name error. →
Q5. Name of spaces around 1 letter (` Я `) → trimmed to 1 → refused; name stored trimmed on welcome. →
Q6. Password 10 chars with digit accepted; 9 chars refused `Пароль: минимум 10 символов`. →
Q7. Password ≥10 without digit → `Пароль должен содержать хотя бы одну цифру`. →
Q8. Empty password → `Введите пароль`. →
Q9. Box not ticked → `Нужно принять условия`, no account. →
Q10. Email exact duplicate `anna@example.com` → `Этот email уже зарегистрирован` (409). →
Q11. Email case-insensitive duplicate `Anna@Example.com` → must be refused (code: server.js:36 `===` accepts it → likely bug). →
Q12. Welcome page example with the name; link to login goes to /login. →

## Code
Q13. Empty email → `Введите email`; bad format → `Проверьте формат email` (signup.js:9-10). →
Q14. Counter `0/40` initially, updates on input (static/signup.js:6). →
Q15. All fields empty → four messages at once (all checks run). →
Q16. After a refused submit: password field cleared, other fields kept, button back to `Создать аккаунт` (static/signup.js:30-33). →
Q17. Busy state: button `Создаём…`, disabled (static/signup.js:11-12). →
Q18. Errors cleared before each new submit (static/signup.js:10). →
Q19. API: invalid JSON → 400 `{"errors":{"form":"Не удалось прочитать данные формы"}}`. →
Q20. API: terms as string "true" → 422 terms error (terms !== true). →
Q21. Network down → alert `Нет связи с сервером. Попробуйте ещё раз.`, input kept. →
Q22. Link `Войти` under the form (`Уже есть аккаунт?`). →
Q23. Mutation check: each refusal step must fail if the limit shifted by one. →
Q24. Data read back: refused attempts create no account (sign-in with refused data fails / later duplicate). →

## Answers (after reading the steps)
Q1 s1-3 · Q2 s1-4 · Q3 s2-3 (Ли ok), s2-2 (Я refused) · Q4 s5-1, s5-2, s6-2 · Q5 s2-4, s6-4 · Q6 s2-4 (10 ok), s2-2 (9) · Q7 s2-3 · Q8 s2-1 · Q9 s2-5 (all else valid) · Q10 s3-1 · Q11 s3-2 (bug, report) · Q12 s1-3, s1-4
Q13 s2-1, s2-2 · Q14 s1-1, s1-2 · Q15 s2-1 · Q16 s2-2 (kept), s3-1 (password cleared), s4-2 (button back) · Q17 s4-1 · Q18 s2-3 · Q19 s6-1 · Q20 s6-3 · Q21 s4-2, s4-3 · Q22 s1-1 · Q23 checked per step · Q24 not readable in UI, no step (refusals return before db.update, server.js:32-34)

## Claims against code
- s1-1 server.js:15-26 · s1-2 static/signup.js:6, len("Иван Петров")=11 · s1-3 server.js:43,47 · s1-4 lib/app.js:67-72, server.js:9, layout nav lib/app.js:23
- s2-1 novalidate server.js:15, signup.js:7,9,11,14 · s2-2 signup.js:7,10,12 (len 9), static/signup.js:30 · s2-3 signup.js:13-14, static/signup.js:10, len 13
- s2-4 len 7, trim signup.js:6, password len 10 · s2-5 "😀".length=2 · s3-1 server.js:37,42, static/signup.js:30 · s3-2 intent; code registers (server.js:37) → report Likely bugs
- s4-1 static/signup.js:11-12 · s4-4 server.js:43, static/signup.js:22 · s4-2 static/signup.js:28-33 (catch keeps password) · s4-3 retry
- s5-1 maxlength server.js:16, slice(0,40)="Анна-Мария Константиновна Римская-Корсак" · s5-2 server.js:47 · s5-3 esc lib/app.js:21
- s6-1 lib/app.js:50, server.js:32 · s6-2 41 chars, signup.js:8 · s6-3 signup.js:14 · s6-4 server.js:38,43 encodeURIComponent → Maria%20Api · s6-5 lib/app.js:75-80

## Counts
- s2-3 was 4 (password msg, terms msg, no hint under Имя, no hint under Email) → one `- ` list of what is under each field
- s4-1 was 4 (inactive, `Создаём…`, one request, welcome) → s4-1 (2) + s4-4 (2)
- others ≤3
