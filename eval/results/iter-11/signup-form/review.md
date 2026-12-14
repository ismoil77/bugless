# Review: signup-form (eval-11)

## Questions (written before reading steps.json)

Intent
- Q1 /signup shows fields Имя, Email, Пароль, checkbox «Принимаю условия сервиса», button «Создать аккаунт», link «Войти» (server.js:13-26) → s1-1
- Q2 Name 2 chars (trimmed) accepted; 1 char rejected `Имя: от 2 до 40 символов` (signup.js:7) → s1-3 (Я), s1-4 (Ян)
- Q3 Name 40 accepted; 41 cannot be typed (maxlength=40, server.js:16); 41 via API → 422 name error (signup.js:8) → s1-6, s1-7, s3-1
- Q4 Name of spaces around 1 letter (" А ") rejected: server trims (signup.js:6) while counter counts raw length → s1-5
- Q5 Counter `0/40` initially, updates while typing (static/signup.js:6) → s1-1, s1-5, s1-6
- Q6 Password 10 chars with digit accepted; 9 chars rejected `Пароль: минимум 10 символов` (signup.js:12) → s1-3 (9), s1-5/s1-7 (10 с цифрой)
- Q7 Password ≥10 chars without digit → `Пароль должен содержать хотя бы одну цифру` (signup.js:13) → s1-4
- Q8 Empty password → `Введите пароль` (signup.js:11) → s1-2
- Q9 Terms unchecked → `Нужно принять условия`, no account (signup.js:14) → s1-2, s1-3
- Q10 Email empty → `Введите email`; bad format → `Проверьте формат email` (signup.js:9-10) → s1-2, s1-3
- Q11 Duplicate exact email `anna@example.com` → `Этот email уже зарегистрирован` 409 (server.js:37,42) → s1-10
- Q12 Duplicate in other case `Anna@Example.com` → must be refused (intent); code compares === (server.js:37) → likely bug → s1-14 + report Likely bugs
- Q13 Success → /welcome with `Добро пожаловать, <имя>!`, `Теперь войдите со своим email и паролем.`, link «Войти» (server.js:43,47) → s2-1
- Q14 Saved state read back: log in with new account via «Войти» → home `Здравствуйте, <имя>` (lib/app.js:70, server.js:9) → s2-4
- Q15 Name saved trimmed (server.js:38) visible on welcome/home → missing → s2-1 now types a trailing space, expects no space before `!`

Code / facts
- Q16 Busy state: button disabled, text `Создаём…`; errors cleared before send (static/signup.js:10-12) → s1-9
- Q17 After an error: password cleared, other fields kept, button back to `Создать аккаунт` and enabled (static/signup.js:27,31-32) → s1-3, s1-10, s1-13
- Q18 All field errors shown at once (server returns all) (signup.js:5-15, static/signup.js:23-26) → s1-2
- Q19 Network error → alert `Нет связи с сервером. Попробуйте ещё раз.`; password kept (static/signup.js:29) → s1-12, s1-13
- Q20 400 `Не удалось прочитать данные формы` for unparseable body (server.js:32) — API only → s3-2
- Q21 422 body `{errors:{…}}` via API (server.js:34) → s3-1
- Q22 201 body `{ok:true, redirect:'/welcome?name=…'}` (server.js:43) → s2-1 (redirect visible; body not shown)
- Q23 Welcome escapes name (esc, server.js:47); `/welcome` without name → s2-2, s2-3
- Q24 Server-side checks reachable without page (terms missing via API) → UI only sends boolean; covered s1-2/s1-3; string `"true"` via API not stepped (minor)
- Q25 Double click → one account (button disabled) → s1-9, s1-11
- Q26 «Уже есть аккаунт? Войти» link → /login (server.js:26) → s1-1 shows the link; not clicked (href mutant survives; low value, left)
- Q27 Previous errors cleared on resubmit (static/signup.js:10) → s1-4, s1-9, s1-12
- Q28 Order of checks for password: empty → length → digit (signup.js:11-13) → s1-2, s1-3, s1-4

## Mutants (node -e validateSignup recomputation, all match steps)
- signup.js:7 `<2`→`<=2`: s1-4 (Ян) fails. Trim removed: s1-5 fails. `<2`→`<1`: s1-3 fails.
- signup.js:8 `>40`→`>=40`: s1-7 fails; `>41`: s3-1 fails.
- signup.js:12 `<10`→`<=10`: s1-4/s1-5 fail; `<9`: s1-3 fails. Digit check removed: s1-4 fails.
- signup.js:14 removed: s1-2/s1-3 fail. signup.js:9/10 swapped: s1-2/s1-3 fail.
- server.js:37 exact compare (actual bug): s1-14 fails today. server.js:42 removed: s1-10 fails.
- server.js:38 trim removed: survived before review → s2-1 strengthened.
- static/signup.js:11-12, 27, 31-32: s1-9, s1-3/s1-10, s1-13. catch removed: s1-12.
Recompute: `node -e` with validateSignup: {} → 4 errors; Я/anna@example/abcdefgh1(9)/false → 4; Ян/abcdefghij/true → email+digit; "  Я  " (5) → name+email; 40 chars → email only; 😀 (length 2) → email only; 41 chars → name only. `/welcome` without name → `<h1>Добро пожаловать, !</h1>` (GET).

## Count
- s1-5 had 4 things (counter, name msg, email msg, password none) → dropped email msg (shown in s1-4/s1-7).
- Others ≤3 (lists counted as one).

## Changes vs steps.before-review.json
- s1-5 expect: "…под Имя …, под Email `Проверьте формат email`, под Паролем пусто" → "…под Имя `Имя: от 2 до 40 символов`, под Паролем сообщения нет" (4 things → 3).
- s2-1 do/expect: name `Борис Петров` → `Борис Петров` + trailing space; expect adds "(без пробела перед `!`)" (server.js:38 trim on save had no step, Q15).
