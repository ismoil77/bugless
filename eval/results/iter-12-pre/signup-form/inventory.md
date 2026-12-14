# Inventory (signup)

## Promises
- P1 Новый пользователь регистрируется на `/signup` (имя, email, пароль, галочка) и попадает на приветствие с именем и ссылкой на вход → s2-1, s2-2
- P2 Имя 2–40 символов, пароль ≥10 символов и с цифрой, без галочки нельзя → s1-3, s1-4, s1-5, s1-6, s1-7, s2-1, s4-1
- P3 Email уникален без учёта регистра (`Anna@Example.com` = `anna@example.com`) → s1-8, s1-9 (likely bug)

## Texts
- Page title and h1 "Регистрация" → report: not checked separately
- labels Имя, Email, Пароль, `Принимаю условия сервиса` → s1-1
- `Создать аккаунт` (button, also restored in finally) → s3-3
- `Уже есть аккаунт?` / `Войти` link to /login on signup page → report: Not handled (no own branch; shared login page) — link only
- `Создаём…` busy text → s3-2
- `Имя: от 2 до 40 символов` (both branches) → s1-2, s1-3, s4-1
- `Введите email` → s1-2
- `Проверьте формат email` → s1-5
- `Введите пароль` → s1-2
- `Пароль: минимум 10 символов` → s1-5
- `Пароль должен содержать хотя бы одну цифру` → s1-6
- `Нужно принять условия` → s1-2, s1-7
- `Этот email уже зарегистрирован` → s1-8, s1-9
- `Не удалось прочитать данные формы` (400, invalid JSON) → report: Not user-visible from the page (page always sends valid JSON)
- `Добро пожаловать, …!`, `Теперь войдите со своим email и паролем.`, link `Войти` → s2-1
- `Нет связи с сервером. Попробуйте ещё раз.` (alert in catch) → s3-3
- `Добро пожаловать` (tab title) → s2-1 (page opens)

## Branches / order
- Each field validated independently, all messages at once (signup.js:5-15) → s1-2
- name trimmed before length check (signup.js:6) → s1-3; stored trimmed (server.js:38) → s2-1
- name `< 2` → s1-3 (1 after trim); 2 allowed → s2-1 (`Ян`)
- name `> 40`: browser maxlength=40 stops typing → s1-4; server branch only via API → s4-1
- email empty → s1-2; regex fails → s1-5; browser type=email with novalidate does not block
- password empty → s1-2; `< 10` (9 chars) → s1-5; 10 chars without digit → s1-6; 10 chars with digit allowed → s2-1
- terms !== true → s1-7
- duplicate email exact (`===`, server.js:37) → s1-8
- duplicate email other case: code compares exactly → s1-9, report: Likely bug server.js:37
- 422/409 → messages under fields, password cleared (static/signup.js:27) → s1-3
- previous messages cleared on each submit (static/signup.js:10) → s1-3
- 201 → redirect to /welcome?name= (static/signup.js:22) → s2-1
- `if (el)` field without error box (form) → report: Not user-visible (form error has no box; only 400)
- 400 invalid body → report: Not user-visible

## Numbers
- maxlength 40, counter `N/40` counts raw value incl. spaces (static/signup.js:6) → s1-1, s1-3, s1-4
- counter counts spaces, server trims → report: Not settled

## Controls
- button: initial `Создать аккаунт` enabled → s3-3 (same state after failure); during request disabled + `Создаём…` → s3-2; after error/failure enabled again → s3-3
- password field: cleared after server error → s1-3; kept after network failure (catch does not clear) → s3-3
- counter: `0/40` initially → s1-1; after typing → s1-3, s1-4

## Defaults
- all fields empty, checkbox unticked, counter `0/40` → s1-1

## Security
- name shown escaped on welcome (esc) → s3-1
- password stored in plain text in data.json (server.js:38) → report: Not handled
- welcome is open to anyone and shows any `?name=` → report: Not settled

## Not there
- no catch for non-JSON responses (500/413): res.json() throws → same "Нет связи" alert (static/signup.js:21,28) → report: Not handled
- email not lowercased/trimmed on the server (server.js:37-38); sign-in compares exactly (lib/app.js:73) → report: Likely bug (s1-9) / Not settled
- no auto sign-in after signup — intent says link to login → s2-2
- no media queries for narrow screen (static/style.css) → report: Not settled
- `/welcome` without name shows `Добро пожаловать, !` → report: Not settled
- signed-in user on /signup sees no menu (layout without user) → report: Not settled

## Not user-visible
- server.js:34 `Object.keys(errors).length` — internal branch, its outcome is the 422 messages above
- server.js:42 `if (result.conflict)` — same as duplicate branch → s1-8
- static/signup.js:20 fetch POST — the request itself
