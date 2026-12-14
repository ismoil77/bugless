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


// --- HTTPS without an account: a Cloudflare quick tunnel (https://<random>.trycloudflare.com -> 127.0.0.1:<port>).
// It lives while bugless runs; the address changes on every start. For a link that stays, see docs/share.md.
const { spawn, spawnSync } = require('node:child_process');
const CF_ASSET = { 'win32-x64': 'cloudflared-windows-amd64.exe', 'linux-x64': 'cloudflared-linux-amd64', 'linux-arm64': 'cloudflared-linux-arm64',
  'darwin-x64': 'cloudflared-darwin-amd64.tgz', 'darwin-arm64': 'cloudflared-darwin-arm64.tgz' };
const cfHome = () => path.join(os.homedir(), '.bugless', 'bin');

function cloudflaredInstall() {
  if (process.platform === 'win32') return 'winget install --id Cloudflare.cloudflared';
  if (process.platform === 'darwin') return 'brew install cloudflared';
  return 'https://github.com/cloudflare/cloudflared/releases (or your distribution: pacman -S cloudflared, apt install cloudflared)';
}

// cloudflared from BUGLESS_CLOUDFLARED, PATH, or ~/.bugless/bin; if none, the official release from GitHub (one file).
async function cloudflared(note = () => {}) {
  if (process.env.BUGLESS_CLOUDFLARED) return process.env.BUGLESS_CLOUDFLARED;
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['cloudflared'], { encoding: 'utf8' });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.split(/\r?\n/)[0].trim();
  const exe = path.join(cfHome(), process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
  if (fs.existsSync(exe)) return exe;
  const asset = CF_ASSET[`${process.platform}-${process.arch}`];
  if (!asset) throw new Error(`no cloudflared for ${process.platform}-${process.arch}; install it: ${cloudflaredInstall()}`);
  note('downloading cloudflared');
  const resp = await fetch('https://github.com/cloudflare/cloudflared/releases/latest/download/' + asset);
  if (!resp.ok) throw new Error(`cannot download cloudflared (${resp.status}); install it: ${cloudflaredInstall()}`);
  fs.mkdirSync(cfHome(), { recursive: true });
  const file = path.join(cfHome(), asset);
  fs.writeFileSync(file + '.part', Buffer.from(await resp.arrayBuffer()));
  fs.renameSync(file + '.part', file);
  if (asset.endsWith('.tgz')) {
    const t = spawnSync('tar', ['-xzf', file, '-C', cfHome()]);
    fs.rmSync(file, { force: true });
    if (t.status !== 0) throw new Error('cannot unpack cloudflared');
  } else if (file !== exe) fs.renameSync(file, exe);
  fs.chmodSync(exe, 0o755);
  return exe;
}

// Starts a quick tunnel to 127.0.0.1:<port>; resolves with its public host once cloudflared prints it.
function quickTunnel(bin, port, keep = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    keep.push(child);
    let log = '';
    const timer = setTimeout(() => (child.kill(), reject(new Error('cloudflared gave no address in 60 s: ' + log.trim().split('\n').slice(-2).join(' ')))), 60000);
    const read = (d) => {
      log = (log + d).slice(-4000);
      const m = log.match(/https:\/\/((?!api\.)[a-z0-9-]+\.trycloudflare\.com)/); // api.trycloudflare.com is where it asks, not the answer
      if (m) (clearTimeout(timer), resolve(m[1]));
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (e) => (clearTimeout(timer), reject(e)));
    child.on('exit', (code) => (clearTimeout(timer), reject(new Error(`cloudflared stopped (${code}): ` + log.trim().split('\n').slice(-2).join(' ')))));
  });
}

module.exports = { cloudflared, quickTunnel, cloudflaredInstall, COOKIE, lanAddresses, loadToken, cookies, same, isOwner, tokenOf, setTokenCookie, isHttps, appProxy };
