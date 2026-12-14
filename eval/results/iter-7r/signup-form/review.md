# Review questions (written before reading steps) — answers

1. Main path -> /welcome heading/text/link (server.js:47) — s1-2
2. Saved user can log in, home `Здравствуйте, Борис` (server.js:9, lib/app.js:23,70) — s1-3
3. Name trimmed before save (server.js:38,43) — s5-1
4. Name 1 char -> `Имя: от 2 до 40 символов` (signup.js:7) — s2-2
5. Name exactly 2 accepted — s5-1
6. 40 chars accepted, 41st cannot be typed (server.js:16 maxlength) — s4-1, s4-4
7. Counter `0/40`, counts untrimmed (static/signup.js:6) — s1-1 (fixed: `0/40` added), s2-3, s5-1
8. "  Я  " -> error after trim (signup.js:6-7) — s2-3
9. 41 via API -> 422 (signup.js:8, server.js:34) — s7-1
10. Empty email -> `Введите email` (signup.js:9) — s2-1
11. Bad format -> `Проверьте формат email` (signup.js:2,10) — s2-2
12. Empty password -> `Введите пароль` (signup.js:11) — s2-1
13. 9 chars -> `Пароль: минимум 10 символов`, 10 with digit accepted (signup.js:12) — s2-2, s5-1
14. 10 without digit -> digit message (signup.js:13) — s2-3
15. Terms unchecked -> `Нужно принять условия` (signup.js:14) — s2-4
16. Exact duplicate -> 409 `Этот email уже зарегистрирован` (server.js:37,42) — s3-1
17. Case-different duplicate (intent) — s3-2, report Likely bug server.js:37
18. Password cleared, others kept, old hints cleared (static/signup.js:10,27) — s2-2, s2-3, s3-1
19. Busy `Создаём…`, disabled, one request (static/signup.js:11-12) — s4-3 (fixed: "серая" removed, CSS sets no disabled colour)
20. Network down alert, button text back (static/signup.js:29-32) — s4-2 (fixed: 5 things -> 3)
21. API-only refusals 400/422 (server.js:32,34) — s7-1, s7-2
22. All errors at once — s2-1
23. /welcome without name -> `Добро пожаловать, !` (server.js:47, lib/app.js:20 esc(null) = '') — s6-3 (added); HTML escaped — s6-1, s6-2
24. `Уже есть аккаунт? Войти` (server.js:26) — s1-1
25. Long name / 360 px: no CSS rule — report Not handled
26. Password type unchecked / plaintext — report Not handled (added number-password line)
