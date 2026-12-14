const fs = require('node:fs');
const path = require('node:path');
const { route, start, layout, send, sendJson, json, currentUser, esc, db, readBody } = require('./lib/app');

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/profile', label: 'Профиль' }];
const UPLOADS = path.join(process.cwd(), 'uploads');
const MAX_AVATAR = 2 * 1024 * 1024;

function initials(name) { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join(''); }

route('GET', '/', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/profile', (req, res) => {
  const u = currentUser(req);
  if (!u) return send(res, 302, '', 'text/plain', { Location: '/login' });
  const avatar = u.avatar ? `<img id="avatar" src="/avatars/${esc(u.avatar)}" width="96" height="96">` : `<div id="avatar" class="initials">${esc(initials(u.name))}</div>`;
  send(res, 200, layout('Профиль', `
<h1>Профиль</h1>
<div id="avatar-box">${avatar}</div>
<input type="file" id="file" accept="image/png,image/jpeg"> <button id="remove"${u.avatar ? '' : ' hidden'}>Удалить фото</button>
<div class="error" id="file-error"></div>
<form id="profile">
  <label>Имя <input name="name" value="${esc(u.name)}"></label>
  <div class="error" data-for="name"></div>
  <label>О себе <textarea name="bio" maxlength="160">${esc(u.bio)}</textarea> <small id="left"></small></label>
  <button id="save" disabled>Сохранить</button> <span id="saved"></span>
</form>
<script src="/static/profile.js"></script>`, u));
});

route('PUT', '/api/profile', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const body = (await json(req)) || {};
  const name = String(body.name || '').trim();
  const bio = String(body.bio || '');
  if (name.length < 2 || name.length > 30) return sendJson(res, 422, { errors: { name: 'Имя: от 2 до 30 символов' } });
  if (bio.length > 160) return sendJson(res, 422, { errors: { bio: 'Не длиннее 160 символов' } });
  db.update((d) => { const x = d.users.find((y) => y.id === u.id); x.name = name; x.bio = bio; });
  sendJson(res, 200, { name, bio });
});

route('POST', '/api/profile/avatar', async (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  const type = req.headers['content-type'];
  if (type !== 'image/png' && type !== 'image/jpeg') return sendJson(res, 422, { error: 'Только PNG или JPEG' });
  if (Number(req.headers['content-length'] || 0) > MAX_AVATAR) return sendJson(res, 413, { error: 'Файл больше 2 МБ' });
  const buf = await readBody(req, MAX_AVATAR);
  fs.mkdirSync(UPLOADS, { recursive: true });
  const name = `u${u.id}-${Date.now()}.${type === 'image/png' ? 'png' : 'jpg'}`;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  db.update((d) => { d.users.find((y) => y.id === u.id).avatar = name; });
  sendJson(res, 200, { avatar: name });
});

route('DELETE', '/api/profile/avatar', (req, res) => {
  const u = currentUser(req);
  if (!u) return sendJson(res, 401, { error: 'unauthorized' });
  db.update((d) => { d.users.find((y) => y.id === u.id).avatar = null; });
  sendJson(res, 200, { initials: initials(u.name) });
});

route('GET', '/avatars/:file', (req, res, { file }) => {
  const f = path.join(UPLOADS, path.basename(file));
  if (!fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain');
  send(res, 200, fs.readFileSync(f), f.endsWith('.png') ? 'image/png' : 'image/jpeg');
});

start(Number(process.env.PORT) || 4107);
