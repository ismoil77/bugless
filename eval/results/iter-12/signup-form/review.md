# Review of steps (bugless reviewer)

## 2. Questions (written before reading steps.json)
Q1 Defaults of /signup: heading «Регистрация», fields Имя/Email/Пароль, checkbox «Принимаю условия сервиса» unchecked, counter `0/40`, button «Создать аккаунт», link «Войти» under «Уже есть аккаунт?» (server.js:13-26) →
Q2 Counter updates on input, counts raw length incl. spaces; input stops at 40 chars (maxlength) (static/signup.js:6, server.js:16) →
Q3 Happy path: valid data + checkbox → redirect /welcome, heading `Добро пожаловать, <name>!`, text `Теперь войдите со своим email и паролем.`, link «Войти» to /login (server.js:43,47; static/signup.js:22) →
Q4 New account is saved: login with new email/password works (server.js:38-39; lib/app.js login) →
Q5 Name stored trimmed: "  Ян  " accepted (2 after trim) and welcome shows `Ян` (signup.js:6, server.js:38) →
Q6 Name boundary low: 1 char → `Имя: от 2 до 40 символов`; 2 chars passes (signup.js:7) →
Q7 Name boundary high: 40 passes; 41 refused – via API only (maxlength in page) 422 `Имя: от 2 до 40 символов` (signup.js:8) →
Q8 Empty email → `Введите email` (signup.js:9) →
Q9 Bad email format → `Проверьте формат email` (signup.js:10) →
Q10 Empty password → `Введите пароль` (signup.js:11) →
Q11 Password boundary: 9 chars → `Пароль: минимум 10 символов`; 10 chars with digit passes (signup.js:12) →
Q12 Password ≥10 without digit → `Пароль должен содержать хотя бы одну цифру` (signup.js:13) →
Q13 Checkbox unchecked → `Нужно принять условия`, no account (signup.js:14) →
Q14 After a refused submit: password field cleared, other fields kept, old errors cleared on the next submit, button back to «Создать аккаунт» (static/signup.js:10,27,31-32) →
Q15 Button disabled + «Создаём…» while request runs / double click makes one account (static/signup.js:11-12) →
Q16 Duplicate email exact `anna@example.com` → 409 `Этот email уже зарегистрирован` (server.js:37,42) →
Q17 Intent: `Anna@Example.com` is the same as `anna@example.com` → must be refused; code compares case-sensitively (server.js:37) → likely bug →
Q18 Same value sent again exactly (new account registered twice) → second time 409 →
Q19 API: invalid JSON → 400 `Не удалось прочитать данные формы` (server.js:32) →
Q20 API: 422 body with all errors at once (empty body {} → four errors) (server.js:34) →
Q21 API: terms sent as string "true" → refused (terms !== true) (signup.js:14) →
Q22 Network failure → alert `Нет связи с сервером. Попробуйте ещё раз.` (static/signup.js:29) →
Q23 Welcome without name / with HTML in name is escaped (server.js:47, esc) →
Q24 Back button after redirect (always.md 10) →
Q25 Password stored in plain text in data.json (server.js:38) → report (security) →
Q26 `if (el)` branch: error field with no slot (form error from 400 never reachable from page) (static/signup.js:25) →

## 3. Answers (step ids)
Q1 s1-1 (fields, checkbox, counter); link «Войти» → was report-only and not in report.txt → added s2-3. Heading/button texts seen in s1-2/s3-3.
Q2 s1-3 (`3/40`, raw length), s1-4 (paste 41 → 40, `40/40`)
Q3 s2-1 ; Q4 s2-2 ; Q5 trim on validation s1-3 (stored-trim invisible in HTML: whitespace collapses) 
Q6 s1-3 (1 after trim), s2-1 (`Ян`, 2) ; Q7 41 → s4-1; 40 allowed → missing → added s4-2
Q8 s1-2 ; Q9 s1-5 ; Q10 s1-2 ; Q11 s1-5 (9) + s2-1 (`yanpass-10`, 10) ; Q12 s1-6 ; Q13 s1-7
Q14 password cleared s1-3; previous hints cleared s1-3; other fields kept → missing → s1-6 now expects `Борис` kept; button restored s3-3
Q15 s3-2 ; Q16 s1-8 ; Q17 s1-9 (likely bug, report server.js:37) ; Q18 s1-8 (seeded email sent exactly)
Q19 missing → added s4-3 ; Q20 s1-2 (same 422 branch, all four messages) ; Q21 not stepped (page always sends boolean; low risk)
Q22 s3-3 ; Q23 escape s3-1; no-name → report ; Q24 no step (no code for it) ; Q25 report ; Q26 report (Not user-visible)

## Mutants
- signup.js:7 `<2`→`<=2`: s2-1 fails (Ян refused). trim removed: s1-3 fails (` Ж ` accepted).
- signup.js:8 `>40`→`>=40`: s4-2 fails (new). `>41`: s4-1 fails.
- signup.js:12 `<10`→`<=10`: s2-1 fails; `<9`: s1-5 fails.
- signup.js:13 removed: s1-6 fails. signup.js:14 removed: s1-7 fails.
- server.js:37 removed: s1-8 fails. server.js:32 removed: s4-3 fails (new; JSON.parse null → would 422 with 4 errors).
- static/signup.js:27 `form.reset()`: s1-6 fails (new claim). static/signup.js:31-32 removed: s3-3 fails.

## 4. Claims checked
- lengths via node: 41-char name 41, `yanpass-10` 10, `boris-pa1` 9, `boris-pass` 10; validateSignup(40 chars) → {} ; (41) → name error.
- Seeded data: one user anna@example.com (data.json). s1-9: under current code creates Борис (bug), no later step depends on him.
- `Вход` heading: lib/app.js:66. `Здравствуйте, Ян`: server.js:9; name in header: lib/app.js:23.
- 400 body: server.js:32; raw string body is sent as-is by page.html:830.
- node: validateSignup with password 12345678901 → {} (number passes length check) → report.

## 5. Count
s1-3 was 4 (counter, one hint, others gone, password cleared) → merged "единственная подсказка" = 3.
s3-3 was 4 (alert, active, text, password kept) → password moved to s3-4.

## 7. Changes vs steps.before-review.json
- s1-3: "Осталась одна подсказка …, остальные исчезли" → "Единственная подсказка — под Имя …" (count 4→3).
- s1-6: + "В поле Имя осталось `Борис`" (static/signup.js:27 clears only password; Q14).
- s3-3: password-kept claim removed (4 things) → s3-4 now checks the password before re-sending.
- s2-3 new: link «Войти» on /signup → `/login` `Вход` (server.js:26; was marked report but report.txt had no line).
- s2-1: "Откройте регистрацию заново" → "Вернитесь на регистрацию" (follows s2-3).
- s4-2 new: 40-char name via API → 201 (signup.js:8 boundary allowed side, Q7).
- s4-3 new: broken JSON → 400 `Не удалось прочитать данные формы` (server.js:32, Q19).
- prepared/cleanup: + `long@example.com`.
- check: `bugless: ok, 4 scenarios, 19 steps`.
