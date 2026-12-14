const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { standCompose, windowsScript, unixScript } = require('./stand.js');

const SERVER = path.join(__dirname, 'server.js');
const RUN = '2026-12-14-1700-share';
const STEPS = { title: 'Demo', summary: 's', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'x', expect: 'y', url: 'http://127.0.0.1:1/' }, { id: 's1-2', do: 'x', expect: 'y' }] }] };
const PUBLIC = 'demo.example.test';
const APP_PUBLIC = 'app.example.test';

function makeRun() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bl-share-'));
  const dir = path.join(root, '.bugless', 'threads', RUN);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(STEPS));
  return { root, dir };
}

const children = new Set();
process.on('exit', () => children.forEach((c) => c.kill()));

async function startServer(dir, ...flags) {
  const child = spawn(process.execPath, [SERVER, dir, '--no-open', ...flags]);
  children.add(child);
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  const want = flags.includes('--app') ? /share app port (\d+)/ : /bugless: share https/;
  await new Promise((resolve, reject) => {
    const check = () => want.test(out) && /bugless: http:\/\/127\.0\.0\.1:\d+\//.test(out) && resolve();
    child.stdout.on('data', check);
    child.on('exit', (code) => reject(new Error(`exited ${code}: ${out}`)));
  });
  const port = Number(out.match(/bugless: http:\/\/127\.0\.0\.1:(\d+)\//)[1]);
  const token = out.match(/\?t=([\w-]+)/)[1];
  const appPort = out.match(/share app port (\d+)/)?.[1];
  return { child, port, token, appPort: appPort && Number(appPort), output: () => out };
}

// A request to 127.0.0.1 with any Host: that is what a tunnel (cloudflared, devtunnel) sends.
function req(port, p, { method = 'GET', host, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { host, ...headers } }, (res) => {
      let data = '';
      res.on('data', (d) => (data += d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    r.on('error', reject);
    r.end(body);
  });
}

const guestHeaders = (s, extra = {}) => ({ cookie: 'bugless_t=' + s.token, 'x-bugless-run': RUN, ...extra });
const name = (n) => ({ 'x-bugless-reviewer': encodeURIComponent(n) });

test('a guest needs the token; the link puts it into a cookie', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  assert.equal((await req(s.port, '/', { host: PUBLIC })).status, 403);
  assert.equal((await req(s.port, '/?t=wrong', { host: PUBLIC })).status, 403);
  const link = await req(s.port, '/?t=' + s.token, { host: PUBLIC });
  assert.equal(link.status, 302);
  assert.equal(link.headers.location, '/');
  assert.match(link.headers['set-cookie'][0], new RegExp('bugless_t=' + s.token + '; Path=/; HttpOnly'));
  const page = await req(s.port, '/', { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } });
  assert.equal(page.status, 200);
  const run = JSON.parse((await req(s.port, '/run', { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } })).body);
  assert.equal(run.guest, true);
  assert.equal(run.shared, true);
  // The owner on 127.0.0.1 needs nothing.
  const own = JSON.parse((await req(s.port, '/run', { host: '127.0.0.1:' + s.port })).body);
  assert.equal(own.guest, false);
  // The token is kept for the next run, so a long-lived link stays the same.
  assert.equal(fs.readFileSync(path.join(dir, '..', '.share-token'), 'utf8').trim(), s.token);
});

test('a site that rebinds its name to 127.0.0.1 is a guest without the token', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  assert.equal((await req(s.port, '/results.json', { host: 'evil.test:' + s.port })).status, 403);
  const put = await req(s.port, '/results.json', { method: 'PUT', host: 'evil.test:' + s.port, headers: { origin: 'http://evil.test:' + s.port, 'x-bugless-run': RUN }, body: '{}' });
  assert.equal(put.status, 403);
});

test('each guest has their own results; finishing does not end the run', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const h = (n, extra) => guestHeaders(s, { ...name(n), origin: 'https://' + PUBLIC, ...extra });
  assert.equal((await req(s.port, '/results.json', { method: 'PUT', host: PUBLIC, headers: guestHeaders(s), body: '{}' })).status, 400, 'no name');
  const a = { updatedAt: '2026-12-14T17:00:00Z', current: 's1-2', steps: { 's1-1': { status: 'pass' }, 's1-2': { status: 'fail' } }, finished: true };
  assert.equal((await req(s.port, '/results.json', { method: 'PUT', host: PUBLIC, headers: h('Алишер'), body: JSON.stringify(a) })).status, 204);
  const b = { updatedAt: '2026-12-14T17:01:00Z', steps: { 's1-1': { status: 'issue', comment: 'slow' } } };
  assert.equal((await req(s.port, '/results.json', { method: 'PUT', host: PUBLIC, headers: h('Dilnoza'), body: JSON.stringify(b) })).status, 204);
  assert.equal(fs.existsSync(path.join(dir, 'results.json')), false, 'guests never touch the owner results');
  const mine = JSON.parse((await req(s.port, '/results.json', { host: PUBLIC, headers: h('Алишер') })).body);
  assert.equal(mine.reviewer, 'Алишер');
  assert.equal(mine.steps['s1-2'].status, 'fail');
  const reviews = JSON.parse((await req(s.port, '/reviews', { host: PUBLIC, headers: h('Dilnoza') })).body);
  assert.deepEqual(reviews.map((r) => [r.name, r.finished, r.counts.pass, r.counts.issue, r.counts.fail, r.total]).sort(),
    [['Dilnoza', false, 0, 1, 0, 2], ['Алишер', true, 1, 0, 1, 2]]);
  assert.equal(reviews.find((r) => r.name === 'Алишер').current, 's1-2');
  assert.equal(s.child.exitCode, null, 'a guest Finish keeps the server running');
  // A guest question says who asked.
  const ask = await req(s.port, '/asks/1-s1-1.json', { method: 'PUT', host: PUBLIC, headers: h('Dilnoza'), body: JSON.stringify({ step: 's1-1', kind: 'free', text: 'why?' }) });
  assert.equal(ask.status, 204);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'asks', '1-s1-1.json'), 'utf8')).from, 'Dilnoza');
  // A write from the wrong origin is refused even with the token.
  const foreign = await req(s.port, '/results.json', { method: 'PUT', host: PUBLIC, headers: h('X', { origin: 'https://other.test' }), body: '{}' });
  assert.equal(foreign.status, 403);
});

test('the app proxy needs the token, hides it from the app and keeps redirects on the proxy', async (t) => {
  const seen = [];
  const app = http.createServer((q, r) => {
    seen.push({ url: q.url, host: q.headers.host, cookie: q.headers.cookie, origin: q.headers.origin });
    if (q.url === '/login') { r.writeHead(302, { Location: `http://127.0.0.1:${app.address().port}/home` }); return r.end(); }
    r.end('app ' + q.url);
  });
  await new Promise((res) => app.listen(0, '127.0.0.1', res));
  t.after(() => app.close());
  const target = `http://127.0.0.1:${app.address().port}`;
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC, '--app', target, '--app-host', APP_PUBLIC);
  t.after(() => s.child.kill());

  const run = JSON.parse((await req(s.port, '/run', { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } })).body);
  assert.deepEqual(run.app, { from: target, to: 'https://' + APP_PUBLIC, token: s.token });

  assert.equal((await req(s.appPort, '/', { host: APP_PUBLIC })).status, 403);
  const first = await req(s.appPort, '/page?x=1&t=app-own&bugless_t=' + s.token, { host: APP_PUBLIC });
  assert.equal(first.status, 302);
  assert.equal(first.headers.location, '/page?x=1&t=app-own');
  const page = await req(s.appPort, '/page', { host: APP_PUBLIC, headers: { cookie: `sid=42; bugless_t=${s.token}`, origin: 'https://' + APP_PUBLIC } });
  assert.equal(page.body, 'app /page');
  assert.deepEqual(seen.at(-1), { url: '/page', host: '127.0.0.1:' + app.address().port, cookie: 'sid=42', origin: target });
  const login = await req(s.appPort, '/login', { host: APP_PUBLIC, headers: { cookie: 'bugless_t=' + s.token, 'x-forwarded-proto': 'https' } });
  assert.equal(login.headers.location, 'https://' + APP_PUBLIC + '/home');
});

test('take-stand scripts come with the address, the token and the stand name', async (t) => {
  const { root, dir } = makeRun();
  const bundle = path.join(root, '.bugless', 'stand', 'bundle');
  fs.mkdirSync(bundle, { recursive: true });
  fs.writeFileSync(path.join(bundle, 'stand.json'), JSON.stringify({ name: 'shop', url: 'http://127.0.0.1:3000/' }));
  fs.writeFileSync(path.join(bundle, 'files.tar'), 'tar');
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const auth = { cookie: 'bugless_t=' + s.token };
  assert.equal(JSON.parse((await req(s.port, '/run', { host: PUBLIC, headers: auth })).body).stand, true);
  const cmd = await req(s.port, '/stand/take-stand.cmd', { host: PUBLIC, headers: auth });
  assert.equal(cmd.status, 200);
  assert.match(cmd.headers['content-disposition'], /attachment; filename="take-stand.cmd"/);
  assert.match(cmd.body, new RegExp(`set "BASE=https://${PUBLIC}"\r\n`));
  assert.match(cmd.body, new RegExp(`set "TOKEN=${s.token}"`));
  assert.match(cmd.body, /set "NAME=shop"/);
  assert.doesNotMatch(cmd.body, /[^\r]\n/, 'cmd.exe needs CRLF');
  const shScript = await req(s.port, '/stand/take-stand.sh', { host: PUBLIC, headers: auth });
  assert.match(shScript.body, /^#!\/bin\/sh\n/);
  assert.equal((await req(s.port, '/stand/files.tar', { host: PUBLIC, headers: { 'x-bugless-token': s.token } })).body, 'tar');
  assert.equal((await req(s.port, '/stand/files.tar', { host: PUBLIC })).status, 403);
  assert.equal((await req(s.port, '/stand/..%2Fsteps.json', { host: PUBLIC, headers: auth })).status, 404);
});

test('without --share nothing changes: a foreign host is refused and no token is made', async (t) => {
  const { dir } = makeRun();
  const child = spawn(process.execPath, [SERVER, dir, '--no-open']);
  children.add(child);
  t.after(() => child.kill());
  let out = '';
  await new Promise((resolve) => child.stdout.on('data', (d) => ((out += d), /bugless: http/.test(out) && resolve())));
  const port = Number(out.match(/:(\d+)\//)[1]);
  assert.equal((await req(port, '/', { host: PUBLIC })).status, 403);
  assert.equal(fs.existsSync(path.join(dir, '..', '.share-token')), false);
});

test('standCompose: images instead of builds, mounts inside the bundle, ports on 127.0.0.1', () => {
  const standDir = path.join(os.tmpdir(), 'proj', '.bugless', 'stand');
  const config = {
    name: 'bugless-shop',
    services: {
      app: { build: { context: '/src' }, image: 'bugless-shop-app', ports: [{ target: 3000, published: '3000' }], env_file: ['/src/.env'], environment: { DB: 'postgres://test' } },
      db: { image: 'postgres:16', volumes: [{ type: 'bind', source: path.join(standDir, 'db'), target: '/docker-entrypoint-initdb.d' }, { type: 'volume', source: 'data', target: '/var/lib/postgresql/data' }] },
    },
  };
  const { compose, problems, mounts } = standCompose(config, standDir);
  assert.deepEqual(problems, []);
  assert.equal(compose.name, undefined);
  assert.equal(compose.services.app.build, undefined);
  assert.equal(compose.services.app.env_file, undefined);
  assert.equal(compose.services.app.ports[0].host_ip, '127.0.0.1');
  assert.equal(compose.services.db.volumes[0].source, './db');
  assert.equal(compose.services.db.volumes[1].source, 'data');
  assert.deepEqual(mounts, ['db']);
  const bad = standCompose({ services: { app: { build: {}, volumes: [{ type: 'bind', source: '/home/dev/secrets', target: '/s' }] } } }, standDir);
  assert.equal(bad.problems.length, 2);
});

test('scripts quote what they are given', () => {
  const cmd = windowsScript({ base: 'http://1.2.3.4:4800', token: 'abc', name: 'shop', url: 'http://127.0.0.1:3000/?a=1&b="2"' });
  assert.match(cmd, /set "APP=http:\/\/127\.0\.0\.1:3000\/\?a=1b=2"/);
  const shs = unixScript({ base: 'http://x', token: "a'b", name: 'shop', url: 'http://127.0.0.1:3000/' });
  assert.match(shs, /TOKEN='a'\\''b'/);
});

test('portable stand: config checks, cmd files and the script branch', async (t) => {
  const { checkPortable, portableCmds } = require('./stand.js');
  assert.deepEqual(checkPortable({ app: 'dist', start: 'node server.js', env: { PORT: '3000' }, db: { name: 'shop', port: 54329 } }), []);
  const bad = checkPortable({ app: '', start: 'node "x"', env: { 'A-B': '1', OK: 'a&b' }, db: { name: 'Shop', port: 80 } });
  assert.equal(bad.length, 6, bad.join('\n'));
  const cmds = portableCmds({ app: 'dist', start: 'node server.js', env: { DATABASE_URL: 'postgres://postgres@127.0.0.1:{pgport}/shop' }, db: { name: 'shop', port: 54400 } });
  assert.match(cmds.env, /set "DATABASE_URL=postgres:\/\/postgres@127\.0\.0\.1:54400\/shop"\r\n/);
  assert.match(cmds.run, /node server\.js >> "%~dp0app\.log" 2>&1\r\n$/);
  const win = windowsScript({ base: 'http://x', token: 't', name: 'shop', url: 'http://127.0.0.1:3000/', containers: false, portable: true });
  assert.match(win, /set "HAS_PORTABLE=1"/);
  assert.match(win, /set "HAS_CONTAINERS=0"/);
  assert.match(win, /\r\n:portable\r\n/);
  assert.match(unixScript({ base: 'http://x', token: 't', name: 'shop', url: 'u', containers: false }), /только как переносной/);

  const { root, dir } = makeRun();
  const bundle = path.join(root, '.bugless', 'stand', 'bundle');
  fs.mkdirSync(bundle, { recursive: true });
  fs.writeFileSync(path.join(bundle, 'stand.json'), JSON.stringify({ name: 'shop', url: 'http://127.0.0.1:3000/', containers: false, portable: true }));
  fs.writeFileSync(path.join(bundle, 'portable.tar'), 'p');
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const auth = { cookie: 'bugless_t=' + s.token };
  assert.match((await req(s.port, '/stand/take-stand.cmd', { host: PUBLIC, headers: auth })).body, /set "HAS_PORTABLE=1"/);
  assert.equal((await req(s.port, '/stand/portable.tar', { host: PUBLIC, headers: auth })).body, 'p');
});
