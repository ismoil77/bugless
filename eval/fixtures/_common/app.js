// Tiny zero-dependency web framework shared by the eval fixture apps.
// Routes, a JSON file store, cookie sessions and a login page. Not part of the plugin.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = process.cwd();
const dataFile = path.join(root, 'data.json');

const db = {
  load() {
    try { return JSON.parse(fs.readFileSync(dataFile, 'utf8')); } catch { return {}; }
  },
  save(d) { fs.writeFileSync(dataFile, JSON.stringify(d, null, 2)); },
  update(fn) { const d = db.load(); const r = fn(d); db.save(d); return r; },
};

const sessions = new Map();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout(title, body, user) {
  const menu = user ? `<nav>${(global.menuItems || []).filter((m) => !m.show || m.show(user)).map((m) => `<a href="${m.href}">${m.label}</a>`).join(' ')} <span class="me">${esc(user.name)}</span> <a href="/logout">Выйти</a></nav>` : '';
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="/static/style.css"></head><body>${menu}<main>${body}</main></body></html>`;
}

function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map((c) => c.trim().split('=').map(decodeURIComponent)));
}

function currentUser(req) {
  const sid = parseCookies(req).sid;
  const uid = sid && sessions.get(sid);
  if (!uid) return null;
  return (db.load().users || []).find((u) => u.id === uid) || null;
}

function readBody(req, limit = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too big'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function json(req) {
  const b = await readBody(req);
  if (!b.length) return {};
  try { return JSON.parse(b.toString('utf8')); } catch { return null; }
}

function send(res, status, body, type = 'text/html; charset=utf-8', headers = {}) {
  res.writeHead(status, { 'Content-Type': type, ...headers });
  res.end(body);
}
const sendJson = (res, status, obj, headers) => send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8', headers);

const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ method, re, keys, handler });
};

// Login, shared by every fixture: users live in data.json as { id, email, password, name, role }.
route('GET', '/login', (req, res) => send(res, 200, layout('Вход', `<h1>Вход</h1><form method="post" action="/login"><label>Email <input name="email" type="email"></label><label>Пароль <input name="password" type="password"></label><button>Войти</button></form>`)));
route('POST', '/login', async (req, res) => {
  const p = new URLSearchParams((await readBody(req)).toString());
  const u = (db.load().users || []).find((x) => x.email === p.get('email') && x.password === p.get('password'));
  if (!u) return send(res, 401, layout('Вход', `<h1>Вход</h1><p class="error">Неверный email или пароль</p><a href="/login">Попробовать снова</a>`));
  const sid = crypto.randomBytes(16).toString('hex');
  sessions.set(sid, u.id);
  send(res, 302, '', 'text/plain', { 'Set-Cookie': `sid=${sid}; HttpOnly; Path=/; SameSite=Lax`, Location: global.homePath || '/' });
});
route('GET', '/logout', (req, res) => send(res, 302, '', 'text/plain', { 'Set-Cookie': 'sid=; Path=/; Max-Age=0', Location: '/login' }));
route('POST', '/api/login', async (req, res) => {
  const p = await json(req) || {};
  const u = (db.load().users || []).find((x) => x.email === p.email && x.password === p.password);
  if (!u) return sendJson(res, 401, { error: 'bad_credentials' });
  const sid = crypto.randomBytes(16).toString('hex');
  sessions.set(sid, u.id);
  sendJson(res, 200, { ok: true, token: sid }, { 'Set-Cookie': `sid=${sid}; HttpOnly; Path=/; SameSite=Lax` });
});
route('GET', '/static/:file', (req, res, { file }) => {
  const f = path.join(root, 'static', path.basename(file));
  if (!fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain');
  const type = f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
  send(res, 200, fs.readFileSync(f), type + '; charset=utf-8');
});

// Bearer tokens for API fixtures: the session id from /api/login.
function bearerUser(req) {
  const m = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  const uid = m && sessions.get(m[1]);
  return uid ? (db.load().users || []).find((u) => u.id === uid) || null : null;
}
// Fixed test tokens from data.json (tokens: { "<token>": <user id> }), so tests can use them without logging in.
function tokenUser(req) {
  const m = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const d = db.load();
  const uid = (d.tokens || {})[m[1]];
  return uid ? (d.users || []).find((u) => u.id === uid) || null : bearerUser(req);
}

function start(port) {
  http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      try { return await r.handler(req, res, params, url); } catch (e) {
        if (e.code === 413) return sendJson(res, 413, { error: 'too_large' });
        console.error(e); return send(res, 500, 'Internal error', 'text/plain');
      }
    }
    send(res, 404, layout('Не найдено', '<h1>Страница не найдена</h1>', currentUser(req)));
  }).listen(port, '127.0.0.1', () => console.log(`listening on http://localhost:${port}`));
}

module.exports = { db, route, start, layout, esc, send, sendJson, json, readBody, currentUser, tokenUser, parseCookies };
