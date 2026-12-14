# Review: questions (written before reading steps.json)

## Intent
Q1. Main path: valid name/email/password + terms -> /welcome with "Добро пожаловать, <имя>!", text and link "Войти" -> s1-3 (server.js:43,47)
Q2. New account really saved: sign in with the new email/password works, home shows "Здравствуйте, <имя>" -> s1-4 (lib/app.js:70-74, server.js:9, lib/app.js:23)
Q3. Name exactly 2 chars accepted; 1 char refused with `Имя: от 2 до 40 символов` -> s2-3 (2 проходит), s2-2 (` Я ` → 1) (signup.js:6-7)
Q4. Name 40 chars accepted; 41st char cannot be typed (maxlength=40), counter 40/40 -> s3-1 (maxlength server.js:16), s3-3 (40 проходит), s5-1 (сервер signup.js:8)
Q5. Name of spaces / trimmed below 2 (e.g. " А ") refused (trim) -> s2-2 (signup.js:6)
Q6. Password 9 chars with digit refused `Пароль: минимум 10 символов`; 10 chars with digit accepted -> s2-2 `короткий1`=9 (signup.js:12), s2-4 `parol12345`=10
Q7. Password 10+ chars without digit refused `Пароль должен содержать хотя бы одну цифру` -> s2-3 (signup.js:13)
Q8. Terms unchecked refused `Нужно принять условия` -> s2-4 (signup.js:14)
Q9. Email duplicate same case -> `Этот email уже зарегистрирован` -> s2-5 (server.js:37,42)
Q10. Email duplicate different case (`Anna@Example.com`) must be refused (intent); code server.js:37 compares exactly -> likely bug -> s2-6 — вероятный баг, server.js:37, есть в отчёте
## Code
Q11. Empty form: four messages `Введите email`, `Введите пароль`, name msg, terms msg -> s2-1 (signup.js:7,9,11,14)
Q12. Bad email format `Проверьте формат email` -> s2-2 (signup.js:10)
Q13. Counter `0/40` initially, updates on input -> s1-1, s1-2 `13/40` (static/signup.js:6)
Q14. Button while busy `Создаём…` disabled; double click -> one account -> s3-3, s3-4 (static/signup.js:11-12); исправлено: журнал очищается, «серая» не решается CSS
Q15. After a server error: password cleared, other fields kept (static/signup.js:27) -> s2-2, s2-5 (static/signup.js:27)
Q16. Network down: alert `Нет связи с сервером. Попробуйте ещё раз.`, button back -> s3-2 (static/signup.js:28-32)
Q17. API refusals: 422 body, 409 body, 400 invalid JSON body `Не удалось прочитать данные формы` -> s5-1, s5-2, s5-3, s5-5 (server.js:32,34,42)
Q18. terms must be boolean true (API "true" string refused) -> s5-2 (signup.js:14)
Q19. Name stored trimmed (welcome shows trimmed name) -> s5-4 (server.js:38,43)
Q20. /welcome escapes name (no HTML injection) -> s4-1 (lib/app.js:20, server.js:47)
Q21. Link "Войти" on /signup and on /welcome leads to /login -> s1-4 (welcome); на /signup только наличие, s1-1
Q22. Messages cleared on next submit -> s2-3, s2-5 (static/signup.js:10)

## Things counted (fixed)
s2-2: было 4 (список подсказок, пароль пуст, Имя сохранено, Email сохранён) → 2 списка
s3-3: «кнопка серая» — цвет не задан в style.css → «неактивна»; журнал Network не очищался → s3-4 «ровно один» был неверен (неудачный POST из s3-2)
