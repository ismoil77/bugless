# Review questions (written before reading steps)

## Intent
Q1 Main path: valid name/email/password + terms -> redirect to /welcome with `Добро пожаловать, <имя>!`, text `Теперь войдите со своим email и паролем.`, link `Войти` -> /login? ->
Q2 New account is saved: sign in at /login with new email+password -> home `Здравствуйте, <имя>` ->
Q3 Name 1 char (after trim) -> `Имя: от 2 до 40 символов`; 2 chars accepted ->
Q4 Name 40 chars accepted; 41st char cannot be typed (maxlength=40), counter 40/40 ->
Q5 Name spaces only / "  А  " -> trimmed -> error; trimmed name stored/shown on welcome ->
Q6 Password 9 chars with digit -> `Пароль: минимум 10 символов`; exactly 10 with digit accepted ->
Q7 Password 10+ chars without digit -> `Пароль должен содержать хотя бы одну цифру` ->
Q8 Terms unchecked -> `Нужно принять условия`, no account created ->
Q9 Duplicate same case anna@example.com -> `Этот email уже зарегистрирован` (409) ->
Q10 Duplicate other case Anna@Example.com -> must be refused (likely bug server.js:37, case-sensitive) ->

## Code branches
Q11 Empty name/email/password -> `Имя: от 2 до 40 символов`, `Введите email`, `Введите пароль`, all at once ->
Q12 Bad email format -> `Проверьте формат email` ->
Q13 After an error: password field cleared, name/email kept, button back to `Создать аккаунт` ->
Q14 Counter `0/40` initially, counts untrimmed input ->
Q15 Busy button `Создаём…` disabled (double click -> one account) ->
Q16 Network down -> alert `Нет связи с сервером. Попробуйте ещё раз.` ->
Q17 API 400 invalid JSON -> `{"errors":{"form":"Не удалось прочитать данные формы"}}` ->
Q18 API 422 body shape / terms must be boolean true (`"terms":"on"` refused) ->
Q19 /welcome without name -> `Добро пожаловать, !` (not settled) ->
Q20 Link `Войти` on signup page -> /login ->
Q21 Email with spaces around not trimmed -> `Проверьте формат email` (not settled) ->
Q22 Login with different-case email after signup fails (exact match lib/app.js:70) ->
Q23 Name HTML escaped on welcome (esc) ->

## Answers
Q1 s1-2 (server.js:43,47) | Q2 s1-3 (lib/app.js:70,74; server.js:9) | Q3 s2-2 + s1-2 `Ян` (signup.js:6-7) | Q4 s3-1, s3-2 (server.js:16, static/signup.js:6) | Q5 s2-2 | Q6 s2-4 (9), s1-2 (10) (signup.js:12) | Q7 s2-5 (signup.js:13) | Q8 s2-6 (signup.js:14) | Q9 s2-7 (server.js:37,42) | Q10 s2-8, Likely bug server.js:37
Q11 s2-1 | Q12 s2-3 (signup.js:10) | Q13 s2-2 (static/signup.js:10,27,31-32) | Q14 was missing 0/40 -> added to s2-1 (server.js:16); untrimmed s2-2 | Q15 s4-2 (static/signup.js:11-12) | Q16 s4-1 (static/signup.js:29) | Q17 s5-2 (server.js:32, lib/app.js:50) | Q18 s5-1 | Q19 report Not settled | Q20 s1-1 (link shown) | Q21 s2-4 + report | Q22 report | Q23 s3-2, s3-3 (lib/app.js:20,23)
Counts: all expects <=3 things (s2-1 now: hints list, counter, button).
Fixes: s2-1 counter 0/40 added; s4-2 "серая" (no CSS for disabled) -> "неактивна"; report line refs server.js:34/35 -> 37/38, 14-25 -> 15-25, static/signup.js:24-27 -> 23-26; report: password type not checked (signup.js:11-13).
