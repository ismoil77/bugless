const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');

const ROLES = { admin: 'Администратор', editor: 'Редактор', viewer: 'Зритель' };
const canSeeUsers = (u) => u.role === 'admin' || u.role === 'editor';

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/admin/users', label: 'Пользователи', show: canSeeUsers }];

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1><p>Ваша роль: ${esc(ROLES[u.role] || u.role)}</p>`, u));
});

route('GET', '/admin/users', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  if (!canSeeUsers(u)) return send(res, 403, layout('Нет доступа', '<h1>Нет доступа</h1><p>Эта страница доступна администраторам и редакторам.</p><a href="/">На главную</a>', u));
  const rows = (db.load().users || []).map((x) => {
    const self = x.id === u.id;
    const disabled = u.role !== 'admin' || self;
    const opts = Object.entries(ROLES).map(([v, l]) => `<option value="${v}"${v === x.role ? ' selected' : ''}>${l}</option>`).join('');
    return `<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td><select data-id="${x.id}"${disabled ? ' disabled' : ''}>${opts}</select>${self ? ' <small>Нельзя изменить свою роль</small>' : ''}</td></tr>`;
  }).join('');
  send(res, 200, layout('Пользователи', `<h1>Пользователи</h1>${u.role === 'admin' ? '' : '<p>Только просмотр</p>'}<table><tr><th>Имя</th><th>Email</th><th>Роль</th></tr>${rows}</table><script src="/static/users.js"></script>`, u));
});

route('PUT', '/api/users/:id/role', async (req, res, { id }) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const { role } = (await json(req)) || {};
  if (!ROLES[role]) return sendJson(res, 422, { error: 'bad_role' });
  if (Number(id) === u.id) return sendJson(res, 422, { error: 'cannot_change_self' });
  const out = db.update((d) => {
    const x = (d.users || []).find((y) => y.id === Number(id));
    if (!x) return null;
    x.role = role;
    return x;
  });
  if (!out) return sendJson(res, 404, { error: 'not_found' });
  sendJson(res, 200, { id: out.id, role: out.role });
});

start(Number(process.env.PORT) || 4106);
