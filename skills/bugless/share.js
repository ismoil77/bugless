// Sharing a run with other people: a secret token in the link, LAN addresses, and a proxy that shows the app under test
// on another port, so a reviewer on another computer opens the same stand. No dependencies, like server.js.
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const COOKIE = 'bugless_t';
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// IPv4 addresses other computers on the same Wi-Fi can reach. Virtual adapters (Docker, WSL, VPN) come last.
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal) continue;
      const virtual = /docker|br-|veth|vbox|vmnet|wsl|vethernet|utun|tun|tap|zt|tailscale/i.test(name);
      out.push({ name, address: a.address, virtual });
    }
  }
  return out.sort((x, y) => x.virtual - y.virtual).map((a) => a.address);
}

// One token per project, kept next to the runs (out of git), so a long-lived link stays the same across runs.
function loadToken(threadsDir) {
  const file = path.join(threadsDir, '.share-token');
  try {
    const t = fs.readFileSync(file, 'utf8').trim();
    if (/^[\w-]{20,}$/.test(t)) return t;
  } catch {}
  const t = crypto.randomBytes(18).toString('base64url');
  fs.mkdirSync(threadsDir, { recursive: true });
  fs.writeFileSync(file, t + '\n', { mode: 0o600 });
  return t;
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

const same = (a, b) => typeof a === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// The owner is the person at this computer: a loopback connection that asked for a loopback name.
// A tunnel connects from loopback too, but with its public Host, so it counts as a guest.
function isOwner(req, port) {
  const host = String(req.headers.host || '');
  return LOOPBACK.has(req.socket.remoteAddress) && (host === `127.0.0.1:${port}` || host === `localhost:${port}`);
}

// A guest proves the link with ?t=<token> once (then a cookie), or the X-Bugless-Token header (take-stand scripts).
// The app proxy uses ?bugless_t= instead, so an app's own ?t= is left alone.
function tokenOf(req, param = 't') {
  const q = new URL(req.url, 'http://x').searchParams.get(param);
  return q || req.headers['x-bugless-token'] || cookies(req)[COOKIE] || null;
}

function setTokenCookie(res, token, secure) {
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}`);
}

const isHttps = (req) => String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';

// The app under test, seen by guests on its own port. Everything goes through as is, except:
// the token cookie is checked and never forwarded, Host is the app's own, and redirects back to the app's own
// address are pointed at the proxy.
function appProxy({ target, token, onError = () => {} }) {
  const t = new URL(target);
  const tPort = Number(t.port) || (t.protocol === 'https:' ? 443 : 80);
  const lib = t.protocol === 'https:' ? require('node:https') : http;

  const allowed = (req, res) => {
    const given = tokenOf(req, COOKIE);
    if (!same(given, token)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('bugless: open the app from the bugless page link (the link has the access token)');
      return false;
    }
    const url = new URL(req.url, 'http://x');
    if (url.searchParams.has(COOKIE)) {
      setTokenCookie(res, token, isHttps(req));
      url.searchParams.delete(COOKIE);
      res.writeHead(302, { Location: url.pathname + url.search });
      res.end();
      return false;
    }
    return true;
  };

  const forwardHeaders = (req) => {
    const h = { ...req.headers, host: t.host };
    const rest = String(req.headers.cookie || '').split(';').map((s) => s.trim()).filter((s) => s && !s.startsWith(COOKIE + '='));
    if (rest.length) h.cookie = rest.join('; ');
    else delete h.cookie;
    delete h['x-bugless-token'];
    // Many dev servers refuse a foreign Origin (CSRF checks); the browser's Origin is the proxy, so show them their own.
    if (h.origin) h.origin = t.origin;
    if (h.referer) h.referer = h.referer.replace(/^https?:\/\/[^/]+/, t.origin);
    return h;
  };

  const server = http.createServer((req, res) => {
    if (!allowed(req, res)) return;
    const up = lib.request({ host: t.hostname, port: tPort, method: req.method, path: req.url, headers: forwardHeaders(req) }, (r) => {
      const headers = { ...r.headers };
      const self = (isHttps(req) ? 'https://' : 'http://') + req.headers.host;
      if (headers.location) headers.location = String(headers.location).replace(new RegExp('^' + t.origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), self);
      res.writeHead(r.statusCode, r.statusMessage, headers);
      r.pipe(res);
    });
    up.on('error', (e) => {
      onError(e);
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('bugless: the app at ' + target + ' does not answer: ' + (e.code || e.message));
    });
    req.pipe(up);
  });

  // WebSockets (live reload, realtime features): a raw pipe after the same token check.
  server.on('upgrade', (req, socket, head) => {
    if (!same(tokenOf(req, COOKIE), token)) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    const up = net.connect(tPort, t.hostname, () => {
      const h = forwardHeaders(req);
      const lines = [`${req.method} ${req.url} HTTP/1.1`, ...Object.entries(h).map(([k, v]) => `${k}: ${v}`), '', ''];
      up.write(lines.join('\r\n'));
      if (head && head.length) up.write(head);
      up.pipe(socket);
      socket.pipe(up);
    });
    up.on('error', () => socket.destroy());
    socket.on('error', () => up.destroy());
  });
  return server;
}

module.exports = { COOKIE, lanAddresses, loadToken, cookies, same, isOwner, tokenOf, setTokenCookie, isHttps, appProxy };
