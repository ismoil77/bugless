const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');
const { validateSignup } = require('./signup');

global.menuItems = [{ href: '/', label: 'Главная' }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/signup', (req, res) => {
  send(res, 200, layout('Регистрация', `
<h1>Регистрация</h1>
<form id="signup" novalidate>
  <label>Имя <input name="name" maxlength="40" autocomplete="name"> <small id="name-count">0/40</small></label>
  <div class="error" data-for="name"></div>
  <label>Email <input name="email" type="email" autocomplete="email"></label>
  <div class="error" data-for="email"></div>
  <label>Пароль <input name="password" type="password" autocomplete="new-password"></label>
  <div class="error" data-for="password"></div>
  <label><input type="checkbox" name="terms"> Принимаю условия сервиса</label>
  <div class="error" data-for="terms"></div>
  <button id="submit">Создать аккаунт</button>
</form>
<p>Уже есть аккаунт? <a href="/login">Войти</a></p>
<script src="/static/signup.js"></script>`));
});

route('POST', '/api/signup', async (req, res) => {
  const body = await json(req);
  if (!body) return sendJson(res, 400, { errors: { form: 'Не удалось прочитать данные формы' } });
  const errors = validateSignup(body);
  if (Object.keys(errors).length) return sendJson(res, 422, { errors });
  const result = db.update((d) => {
    d.users = d.users || [];
    if (d.users.some((u) => u.email === body.email)) return { conflict: true };
    const user = { id: Math.max(0, ...d.users.map((u) => u.id)) + 1, email: body.email, password: body.password, name: body.name.trim(), role: 'user' };
    d.users.push(user);
    return { user };
  });
  if (result.conflict) return sendJson(res, 409, { errors: { email: 'Этот email уже зарегистрирован' } });
  sendJson(res, 201, { ok: true, redirect: '/welcome?name=' + encodeURIComponent(result.user.name) });
});

route('GET', '/welcome', (req, res, _p, url) => {
  send(res, 200, layout('Добро пожаловать', `<h1>Добро пожаловать, ${esc(url.searchParams.get('name'))}!</h1><p>Теперь войдите со своим email и паролем.</p><a href="/login">Войти</a>`));
});

start(Number(process.env.PORT) || 4101);
