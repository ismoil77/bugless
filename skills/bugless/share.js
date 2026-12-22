// Sharing a run with other people: a secret token in the link, LAN addresses, and a proxy that shows the app under test
// on another port, so a reviewer on another computer opens the same stand. No dependencies, like server.js.
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');

const COOKIE = 'bugless_t';
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// IPv4 addresses other computers on the same Wi-Fi can reach. Virtual adapters (Docker, WSL, VPN) come last.
// The addresses others reach this computer by: Wi-Fi and Ethernet. Docker, VM and VPN bridges (docker0, br-…, veth…,
// virbr…, vEthernet (WSL), …) are left out: nobody on the Wi-Fi can open them. A 172.16–31.x.1 address is a bridge's own
// gateway whatever the name. Only when nothing else is there, the virtual ones are used.
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if ((a.family !== 'IPv4' && a.family !== 4) || a.internal) continue;
      const bridge = /^172\.(1[6-9]|2\d|3[01])\.\d+\.1$/.test(a.address);
      out.push({ address: a.address, virtual: bridge || /docker|br-|veth|virbr|vbox|vmnet|wsl|vethernet|utun|tun|tap|zt|tailscale|podman|cni|lxc|lxd/i.test(name) });
    }
  }
  const real = out.filter((a) => !a.virtual);
  return (real.length ? real : out).map((a) => a.address);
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

// Byte lengths, not string lengths: "é" is one character but two bytes, and timingSafeEqual throws on unequal buffers.
const same = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// The owner is the person at this computer: a loopback connection that asked for a loopback name.
// A tunnel connects from loopback too, but with its public Host, so it counts as a guest.
function isOwner(req, port) {
  const host = String(req.headers.host || '');
  return LOOPBACK.has(req.socket.remoteAddress) && (host === `127.0.0.1:${port}` || host === `localhost:${port}`);
}

// A guest proves the link with ?t=<token> once (then a cookie), or the X-Bugless-Token header (take-stand scripts).
// The app proxy uses ?bugless_t= instead, so an app's own ?t= is left alone.
function tokenOf(req, param = 't') {
  let q = null;
  try { q = new URL(req.url, 'http://x').searchParams.get(param); } catch {} // `//` is not an address: no token in it
  return q || req.headers['x-bugless-token'] || cookies(req)[COOKIE] || null;
}

function setTokenCookie(res, token, secure) {
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}`);
}

const isHttps = (req) => String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';

const loop = (h) => ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(h);
const portOf = (u) => u.port || (u.protocol === 'https:' ? '443' : '80');
const sameApp = (a, b) => a.protocol === b.protocol && portOf(a) === portOf(b) && (a.hostname === b.hostname || (loop(a.hostname) && loop(b.hostname)));

// The app under test, seen by guests on its own port. Everything goes through as is, except:
// the token cookie is checked and never forwarded, Host is the app's own, and redirects back to the app's own
// address are pointed at the proxy.
function appProxy({ target, token, onError = () => {} }) {
  const t = new URL(target);
  const tHost = t.hostname.replace(/^\[|\]$/g, ''); // sockets take ::1 without the brackets of an address
  const tPort = Number(t.port) || (t.protocol === 'https:' ? 443 : 80);
  const lib = t.protocol === 'https:' ? require('node:https') : http;

  const allowed = (req, res) => {
    if (!same(tokenOf(req, COOKIE), token)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('bugless: open the app from the bugless page link (the link has the access token)');
      return false;
    }
    let url;
    try { url = new URL(req.url, 'http://x'); } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('bugless: bad address');
      return false;
    }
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
    const up = lib.request({ host: tHost, port: tPort, method: req.method, path: req.url, headers: forwardHeaders(req) }, (r) => {
      const headers = { ...r.headers };
      const self = (isHttps(req) ? 'https://' : 'http://') + req.headers.host;
      if (/^https?:\/\//i.test(headers.location || '')) {
        try {
          // The app may call itself 127.0.0.1 in one place and localhost in another: both are this app.
          const loc = new URL(headers.location);
          if (sameApp(loc, t)) headers.location = self + loc.pathname + loc.search + loc.hash;
        } catch {}
      }
      res.writeHead(r.statusCode, r.statusMessage, headers);
      r.on('error', () => res.destroy()); // cut off in the middle: the guest sees a broken answer, not an endless one
      r.pipe(res);
    });
    res.on('close', () => up.destroy()); // the guest left: an endless stream of the app must not stay open
    up.on('error', (e) => {
      if (res.destroyed) return;
      onError(e);
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('bugless: the app at ' + target + ' does not answer: ' + (e.code || e.message));
    });
    req.pipe(up);
  });

  // WebSockets (live reload, realtime features): a raw pipe after the same token check.
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (!same(tokenOf(req, COOKIE), token)) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    const up = net.connect(tPort, tHost, () => {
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
const CF_ASSET = { 'win32-x64': 'cloudflared-windows-amd64.exe', 'linux-x64': 'cloudflared-linux-amd64', 'linux-arm64': 'cloudflared-linux-arm64',
  'darwin-x64': 'cloudflared-darwin-amd64.tgz', 'darwin-arm64': 'cloudflared-darwin-arm64.tgz' };
const cfHome = () => path.join(os.homedir(), '.bugless', 'bin');
const localBin = (name) => path.join(cfHome(), process.platform === 'win32' ? name + '.exe' : name);
const lastLines = (log) => log.trim().split('\n').slice(-2).join(' ');

// A tool from its environment variable, PATH, or ~/.bugless/bin (null if none).
function findBin(name, envVar) {
  if (process.env[envVar]) return process.env[envVar];
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.split(/\r?\n/)[0].trim();
  return fs.existsSync(localBin(name)) ? localBin(name) : null;
}

async function fetchTo(url, file, what) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`cannot download ${what} (${resp.status})`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.part', Buffer.from(await resp.arrayBuffer()));
  fs.renameSync(file + '.part', file);
}

// Runs a tunnel and resolves with parse(log) once it gives an answer; rejects if it stops or says nothing in 60 s.
function spawnUntil(bin, args, keep, what, logMax, parse) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    keep.push(child);
    let log = '';
    const timer = setTimeout(() => (child.kill(), reject(new Error(`${what} gave no address in 60 s: ` + lastLines(log)))), 60000);
    const read = (d) => {
      log = (log + d).slice(-logMax);
      const found = parse(log);
      if (found) (clearTimeout(timer), resolve(found));
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (e) => (clearTimeout(timer), reject(e)));
    child.on('exit', (code) => (clearTimeout(timer), reject(new Error(`${what} stopped (${code}): ` + lastLines(log)))));
  });
}

function cloudflaredInstall() {
  if (process.platform === 'win32') return 'winget install --id Cloudflare.cloudflared';
  if (process.platform === 'darwin') return 'brew install cloudflared';
  return 'https://github.com/cloudflare/cloudflared/releases (or your distribution: pacman -S cloudflared, apt install cloudflared)';
}

// cloudflared from BUGLESS_CLOUDFLARED, PATH, or ~/.bugless/bin; if none, the official release from GitHub (one file).
async function cloudflared(note = () => {}) {
  const found = findBin('cloudflared', 'BUGLESS_CLOUDFLARED');
  if (found) return found;
  const exe = localBin('cloudflared');
  const asset = CF_ASSET[`${process.platform}-${process.arch}`];
  if (!asset) throw new Error(`no cloudflared for ${process.platform}-${process.arch}; install it: ${cloudflaredInstall()}`);
  note('downloading cloudflared');
  const file = path.join(cfHome(), asset);
  await fetchTo('https://github.com/cloudflare/cloudflared/releases/latest/download/' + asset, file, `cloudflared; install it: ${cloudflaredInstall()}`);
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
  return spawnUntil(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], keep, 'cloudflared', 4000, (log) => {
    const m = log.match(/https:\/\/((?!api\.)[a-z0-9-]+\.trycloudflare\.com)/); // api.trycloudflare.com is where it asks, not the answer
    return m && m[1];
  });
}

// --- A link that stays: a persistent Microsoft Dev Tunnel (https://<id>-<port>.<region>.devtunnels.ms). Free, signs in once
// with GitHub or Microsoft; the tunnel lives 30 days after the last use and keeps its address between runs.
const DT_ASSET = { 'win32-x64': 'win-x64', 'linux-x64': 'linux-x64', 'darwin-x64': 'osx-x64', 'darwin-arm64': 'osx-arm64' };
async function devtunnel(note = () => {}) {
  const found = findBin('devtunnel', 'BUGLESS_DEVTUNNEL');
  if (found) return found;
  const exe = localBin('devtunnel');
  const asset = DT_ASSET[`${process.platform}-${process.arch}`];
  if (!asset) throw new Error(`no devtunnel for ${process.platform}-${process.arch}: https://learn.microsoft.com/azure/developer/dev-tunnels/get-started`);
  note('downloading devtunnel');
  await fetchTo('https://aka.ms/TunnelsCliDownload/' + asset, exe, 'devtunnel');
  fs.chmodSync(exe, 0o755);
  return exe;
}

const run = (bin, args) => spawnSync(bin, args, { encoding: 'utf8', timeout: 60000 });
const loggedIn = (bin) => { const r = run(bin, ['user', 'show']); return r.status === 0 && /logged in as/i.test(r.stdout) && !/not logged in/i.test(r.stdout); };

// Sign-in with a device code: onCode({ url, code }) for the page; resolves when the person has signed in.
// onCode gets { url, code } once both are in the output, and { text } with whatever it printed in any case, so the page
// can show a sign-in prompt in a wording this parser does not know yet.
function devtunnelLogin(bin, onCode, keep = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['user', 'login', '-g', '-d'], { stdio: ['ignore', 'pipe', 'pipe'] });
    keep.push(child);
    let log = '';
    const read = (d) => {
      log += d;
      const text = log.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').trim().slice(-600);
      const url = log.match(/https:\/\/[^\s"']*(device|login|microsoft)[^\s"']*/i), code = log.match(/\b([A-Z0-9]{4,}-[A-Z0-9]{4,})\b/);
      onCode(url && code ? { url: url[0].replace(/[.,]$/, ''), code: code[1], text } : { text });
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', reject);
    child.on('exit', (c) => (c === 0 ? resolve() : reject(new Error('devtunnel sign-in failed: ' + lastLines(log)))));
  });
}

// The project's tunnel: made once (anonymous access, 30 days), with the given ports; its id is kept in `state`.
function devtunnelEnsure(bin, state, ports) {
  if (state.id && run(bin, ['show', state.id]).status !== 0) state.id = null; // expired or deleted: make a new one
  if (!state.id) {
    const r = run(bin, ['create', '-a', '--expiration', '30d', '-d', 'bugless']);
    const m = (r.stdout + r.stderr).match(/Tunnel ID\s*:\s*(\S+)/i);
    if (r.status !== 0 || !m) throw new Error('devtunnel create failed: ' + lastLines(r.stderr || r.stdout));
    state.id = m[1];
  } else run(bin, ['update', state.id, '--expiration', '30d']); // every use renews the 30 days
  const have = run(bin, ['port', 'list', state.id]).stdout || '';
  for (const p of ports) if (!new RegExp(`\\b${p}\\b`).test(have)) run(bin, ['port', 'create', state.id, '-p', String(p), '--protocol', 'http']);
  return state;
}

// Hosts it; resolves with { port: host } once every port has its https address.
function devtunnelHost(bin, id, ports, keep = []) {
  return spawnUntil(bin, ['host', id], keep, 'devtunnel', 8000, (log) => {
    const hosts = {};
    for (const m of log.matchAll(/https:\/\/([a-z0-9-]+-(\d+)\.[a-z0-9.-]*devtunnels\.ms)/gi)) hosts[m[2]] = m[1].toLowerCase();
    return ports.every((p) => hosts[p]) && hosts;
  });
}

module.exports = { devtunnel, loggedIn, devtunnelLogin, devtunnelEnsure, devtunnelHost, cloudflared, quickTunnel, cloudflaredInstall, lanAddresses, loadToken, same, isOwner, tokenOf, setTokenCookie, isHttps, appProxy };
