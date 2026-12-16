// Collaboration on a shared run: presence colours and "follow me", marks on the page (/ping),
// the developer removing a reviewer (/kick), the favicon and direct messages on a guest's stream.
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SERVER = path.join(__dirname, 'server.js');
const RUN = '2026-12-14-1700-share';
const STEPS = { title: 'Demo', summary: 's', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'x', expect: 'y' }, { id: 's1-2', do: 'x', expect: 'y' }] }] };
const PUBLIC = 'demo.example.test';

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
  const want = /bugless: share https/;
  await new Promise((resolve, reject) => {
    const check = () => want.test(out) && /bugless: http:\/\/127\.0\.0\.1:\d+\//.test(out) && resolve();
    child.stdout.on('data', check);
    child.on('exit', (code) => reject(new Error(`exited ${code}: ${out}`)));
  });
  const port = Number(out.match(/bugless: http:\/\/127\.0\.0\.1:(\d+)\//)[1]);
  const token = out.match(/\?t=([\w-]+)/)[1];
  return { child, port, token, output: () => out };
}

// A guest's browser keeps its key cookie (bugless_g): here one key per name, as if each person had their own browser.
function withGuestKey(p, headers) {
  const cookie = headers.cookie || headers.Cookie;
  if (!cookie || /bugless_g=/.test(cookie) || !/bugless_t=/.test(cookie)) return headers;
  let who = '';
  try { who = decodeURIComponent(headers['x-bugless-reviewer'] || '') || new URL(p, 'http://x').searchParams.get('name') || ''; } catch {}
  if (!who) return headers;
  return { ...headers, cookie: cookie + '; bugless_g=' + Buffer.from(who.toLowerCase()).toString('hex').padEnd(16, '0').slice(0, 64) };
}
function req(port, p, { method = 'GET', host, headers = {}, body } = {}) {
  headers = withGuestKey(p, headers);
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { host: host || `127.0.0.1:${port}`, ...headers } }, (res) => {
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Shortcuts: a guest by name and the owner (127.0.0.1, no token).
const asGuest = (s, n) => ({ host: PUBLIC, headers: guestHeaders(s, n ? name(n) : {}) });
const asOwner = (s) => ({ headers: { 'x-bugless-run': RUN } });
const put = (s, p, who, data) => req(s.port, p, { method: 'PUT', ...who, body: JSON.stringify(data) });

// An event stream: collects events, waits for one that matches, knows when the server ended it.
function openEvents(s, query, who) {
  const events = [];
  const waiters = [];
  let ended = false, buf = '', response;
  const wake = () => waiters.slice().forEach((w) => w());
  const r = http.request({ host: '127.0.0.1', port: s.port, path: '/events' + query, headers: withGuestKey('/events' + query, { host: who.host || `127.0.0.1:${s.port}`, ...who.headers }) }, (res) => {
    response = res;
    res.setEncoding('utf8');
    res.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const ev = (block.match(/^event: (.*)$/m) || [])[1];
        const data = (block.match(/^data: (.*)$/m) || [])[1];
        if (ev) events.push({ event: ev, data: data ? JSON.parse(data) : null });
      }
      wake();
    });
    res.on('end', () => ((ended = true), wake()));
    res.on('error', () => ((ended = true), wake()));
  });
  r.on('error', () => ((ended = true), wake()));
  r.end();
  const until = (cond, what, ms = 3000) => new Promise((resolve, reject) => {
    const check = () => {
      const v = cond();
      if (v) { waiters.splice(waiters.indexOf(check), 1); clearTimeout(timer); resolve(v); }
    };
    const timer = setTimeout(() => { waiters.splice(waiters.indexOf(check), 1); reject(new Error('timed out waiting for ' + what + '; got ' + JSON.stringify(events))); }, ms);
    waiters.push(check);
    check();
  });
  return {
    events,
    get ended() { return ended; },
    status: () => response && response.statusCode,
    next: (event, pred = () => true, ms) => until(() => events.find((e) => e.event === event && pred(e.data)), 'event ' + event, ms),
    end: (ms) => until(() => ended, 'the stream to end', ms),
    close: () => r.destroy(),
  };
}

// What everyone on the page sees now: the presence a fresh stream starts with.
async function presenceNow(s) {
  await sleep(80); // presence goes out in batches of 40 ms; the map itself is already up to date
  const st = openEvents(s, '', asOwner(s));
  const e = await st.next('presence');
  st.close();
  return e.data;
}

async function owner(s) { return JSON.parse((await req(s.port, '/run')).body).me; }

test('presence: a colour is one person\'s, lead and the leader\'s view come through', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  assert.equal((await put(s, '/presence', asGuest(s, 'Аня'), { id: 'tab-aaa1', anchor: 's1-1', rx: 0.5, ry: 10, color: '#FF0000' })).status, 204);
  assert.equal((await put(s, '/presence', asGuest(s, 'Bob'), { id: 'tab-bbb1', anchor: 's1-1', color: '#ff0000' })).status, 204);
  let all = await presenceNow(s);
  const by = (id) => all.find((p) => p.id === id);
  assert.equal(by('tab-aaa1').color, '#ff0000', 'the first one keeps it, lower case');
  assert.equal(by('tab-aaa1').name, 'Аня');
  assert.equal(by('tab-bbb1').color, null, 'someone else has it already');

  // The same person in a second tab (any case of the name) keeps the colour.
  await put(s, '/presence', asGuest(s, 'аня'), { id: 'tab-aaa2', color: '#ff0000' });
  all = await presenceNow(s);
  assert.equal(by('tab-aaa2').color, '#ff0000');

  // Bad colours are dropped.
  for (const [i, color] of ['red', '#ff00', '#gg0000', 'ff0000', 123, '#ff0000;x'].entries()) await put(s, '/presence', asGuest(s, 'Carl'), { id: 'tab-ccc' + i, color });
  all = await presenceNow(s);
  for (let i = 0; i < 6; i++) assert.equal(by('tab-ccc' + i).color, null, 'bad colour ' + i);

  // "Follow me": lead and the view to follow.
  await put(s, '/presence', asOwner(s), { id: 'tab-own1', lead: true, view: { anchor: 's1-2', dy: 12.34567 }, color: '#00ff00' });
  await put(s, '/presence', asGuest(s, 'Bob'), { id: 'tab-bbb1', lead: 'yes', view: { anchor: 'bad anchor!', dy: 1 } });
  await put(s, '/presence', asGuest(s, 'Carl'), { id: 'tab-ccc0', view: { dy: 1 } });
  all = await presenceNow(s);
  assert.equal(by('tab-own1').lead, true);
  assert.equal(by('tab-own1').owner, true);
  assert.deepEqual(by('tab-own1').view, { anchor: 's1-2', dy: 12.346 });
  assert.equal(by('tab-own1').color, '#00ff00');
  assert.equal(by('tab-bbb1').lead, false, 'only true is lead');
  assert.equal(by('tab-bbb1').view, null, 'a bad anchor gives no view');
  assert.equal(by('tab-ccc0').view, null, 'no anchor gives no view');
});

test('ping: a mark on the page goes into the chat', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const long = '  ' + 'x'.repeat(400) + '  ';
  assert.equal((await put(s, '/ping', asGuest(s, 'Аня'), { anchor: 's1-2', rx: 0.123456, ry: 40.6, text: '  look here  ', color: '#123abc' })).status, 204);
  assert.equal((await put(s, '/ping', asGuest(s, 'Аня'), { anchor: 's1-1', rx: 0, ry: 0, text: long })).status, 204);
  assert.equal((await put(s, '/ping', asGuest(s, 'Аня'), { anchor: 'no spaces', rx: 0, ry: 0 })).status, 400, 'bad anchor');
  assert.equal((await put(s, '/ping', asGuest(s, 'Аня'), { anchor: 's1-1', ry: 0 })).status, 400, 'no rx');
  assert.equal((await put(s, '/ping', asGuest(s, 'Аня'), { rx: 0, ry: 0 })).status, 400, 'no anchor');
  assert.equal((await req(s.port, '/ping', { method: 'PUT', ...asGuest(s, 'Аня'), body: '{nope' })).status, 400, 'bad json');

  const chat = JSON.parse((await req(s.port, '/chat', asGuest(s, 'Аня'))).body).filter((m) => m.ping);
  assert.equal(chat.length, 2);
  const [a, b] = chat;
  assert.equal(a.kind, 'event');
  assert.equal(a.from, 'Аня');
  assert.equal(a.anchor, 's1-2');
  assert.equal(a.rx, 0.123);
  assert.equal(a.ry, 41);
  assert.equal(a.text, 'look here');
  assert.equal(a.color, '#123abc');
  assert.equal(b.text, 'x'.repeat(300));
  assert.equal(b.text.length, 300);
  assert.equal(a.rw, undefined, 'a point has no size');
  assert.equal(a.rh, undefined);
  // The owner sees it as well.
  assert.equal(JSON.parse((await req(s.port, '/chat')).body).filter((m) => m.ping).length, 2);
});

test('ping: an area carries its size, rounded and clamped; a half or broken size makes a point', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const mark = (extra) => put(s, '/ping', asGuest(s, 'Аня'), { anchor: 's1-1', rx: 0.1, ry: 5, text: 'frame', ...extra });
  assert.equal((await mark({ rw: 0.4567891, rh: 120.4 })).status, 204);
  assert.equal((await mark({ rw: 9, rh: 1e9 })).status, 204);
  assert.equal((await mark({ rw: 0.5 })).status, 204);
  assert.equal((await mark({ rw: -1, rh: 30 })).status, 204);
  assert.equal((await mark({ rw: '0.5', rh: '30' })).status, 204);
  const chat = JSON.parse((await req(s.port, '/chat', asGuest(s, 'Аня'))).body).filter((m) => m.ping);
  assert.equal(chat.length, 5);
  assert.equal(chat[0].rw, 0.457);
  assert.equal(chat[0].rh, 120);
  assert.equal(chat[0].ping, true);
  assert.equal(chat[1].rw, 2, 'width clamped');
  assert.equal(chat[1].rh, 20000, 'height clamped');
  for (const m of chat.slice(2)) assert.ok(!('rw' in m) && !('rh' in m), 'no area: ' + JSON.stringify(m));
});

test('kick: only the developer removes a reviewer, by name, until they let them back', async (t) => {
  const { dir } = makeRun();
  let s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const me = await owner(s);
  assert.ok(me);

  // A guest cannot remove anyone or see who is removed.
  assert.equal((await put(s, '/kick', asGuest(s, 'Bob'), { name: 'Аня', on: true })).status, 403);
  assert.equal((await req(s.port, '/banned', asGuest(s, 'Bob'))).status, 403);
  assert.deepEqual(JSON.parse((await req(s.port, '/banned')).body), []);

  // Аня is on the page (her open stream is in the next test: see the todo there).
  assert.equal((await put(s, '/presence', asGuest(s, 'Аня'), { id: 'tab-anya1', anchor: 's1-1' })).status, 204);
  assert.ok((await presenceNow(s)).some((p) => p.name === 'Аня'));
  const ownerStream = openEvents(s, '', asOwner(s));
  await ownerStream.next('presence');

  assert.equal((await put(s, '/kick', asOwner(s), { name: 'Аня', on: true })).status, 204);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'banned.json'), 'utf8')), ['Аня']);
  assert.deepEqual(JSON.parse((await req(s.port, '/banned')).body), ['Аня']);
  assert.deepEqual((await ownerStream.next('banned')).data, ['Аня'], 'the developer\'s pages learn it live');
  ownerStream.close();
  assert.ok(!(await presenceNow(s)).some((p) => p.name === 'Аня'), 'gone from presence');

  // Every later request from Аня is refused, in any case of the name.
  for (const n of ['Аня', 'АНЯ']) {
    const r = await req(s.port, '/results.json', asGuest(s, n));
    assert.equal(r.status, 403, n);
    assert.equal(r.body, 'removed');
  }
  assert.equal((await put(s, '/chat', asGuest(s, 'Аня'), { text: 'hi' })).status, 403);
  assert.equal((await put(s, '/presence', asGuest(s, 'Аня'), { id: 'tab-anya1' })).status, 403);
  // A new page of hers gets "removed" straight away.
  const again = openEvents(s, '?name=' + encodeURIComponent('Аня'), { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } });
  await again.next('removed');
  await again.end();
  // Bob still works.
  assert.equal((await req(s.port, '/results.json', asGuest(s, 'Bob'))).status, 200);
  assert.equal((await put(s, '/chat', asGuest(s, 'Bob'), { text: 'still here' })).status, 204);
  const chat = JSON.parse((await req(s.port, '/chat')).body);
  const kick = chat.find((m) => m.kick === true);
  assert.ok(kick, 'the chat says so');
  assert.equal(kick.who, 'Аня');
  assert.equal(kick.kind, 'event');
  assert.equal(kick.from, me);

  // The developer's own name cannot be removed (any case), nor an empty one.
  assert.equal((await put(s, '/kick', asOwner(s), { name: me, on: true })).status, 400);
  assert.equal((await put(s, '/kick', asOwner(s), { name: me.toUpperCase(), on: true })).status, 400);
  assert.equal((await put(s, '/kick', asOwner(s), { on: true })).status, 400);

  // The ban survives a restart.
  s.child.kill();
  await new Promise((r) => s.child.once('exit', r));
  s = await startServer(dir, '--share', PUBLIC);
  assert.equal((await req(s.port, '/results.json', asGuest(s, 'Аня'))).status, 403);
  assert.deepEqual(JSON.parse((await req(s.port, '/banned')).body), ['Аня']);

  // Let her back.
  assert.equal((await put(s, '/kick', asOwner(s), { name: 'аня', on: false })).status, 204);
  assert.equal((await req(s.port, '/results.json', asGuest(s, 'Аня'))).status, 200);
  assert.equal((await put(s, '/chat', asGuest(s, 'Аня'), { text: 'back' })).status, 204);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'banned.json'), 'utf8')), []);
  const back = openEvents(s, '?name=' + encodeURIComponent('Аня'), { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } });
  await back.next('presence');
  assert.ok(!back.events.some((e) => e.event === 'removed'));
  back.close();
  assert.ok(JSON.parse((await req(s.port, '/chat')).body).some((m) => m.kick === false && m.who === 'аня'));
  s.child.kill();
});

// Once a crash: the ended stream stayed in `streams` and the chat line after it was written to an ended response.
test('kick: the removed person\'s open page gets "removed", its stream ends and the server keeps running', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const tok = { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } };
  const anya = openEvents(s, '?id=tab-anya1&name=' + encodeURIComponent('Аня'), tok);
  const bob = openEvents(s, '?id=tab-bob1&name=Bob', tok);
  await anya.next('presence');
  await bob.next('presence');
  t.after(() => bob.close());
  assert.equal((await put(s, '/kick', asOwner(s), { name: 'Аня', on: true })).status, 204);
  await anya.next('removed');
  await anya.end();
  assert.ok(!bob.events.some((e) => e.event === 'removed'), 'only her page');
  await bob.next('chat', (m) => m.kick === true && m.who === 'Аня');
  await sleep(100);
  assert.equal(s.child.exitCode, null, 'the server is still running');
  assert.equal((await req(s.port, '/run')).status, 200);
});

test('favicon.ico is the page\'s svg mark', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  for (const who of [{}, asGuest(s)]) {
    const r = await req(s.port, '/favicon.ico', who);
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /^image\/svg\+xml/);
    assert.match(r.body, /^<svg[\s\S]*<\/svg>$/);
  }
});

test('a direct message reaches the guest it is for, live, and nobody else', async (t) => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', PUBLIC);
  t.after(() => s.child.kill());
  const tok = { host: PUBLIC, headers: { cookie: 'bugless_t=' + s.token } };
  const x = openEvents(s, '?id=tab-xxx1&name=X', tok);
  const y = openEvents(s, '?id=tab-yyy1&name=Y', tok);
  await x.next('presence');
  await y.next('presence');
  t.after(() => (x.close(), y.close()));
  assert.equal((await put(s, '/chat', asOwner(s), { text: 'only for you', to: 'X' })).status, 204);
  assert.equal((await put(s, '/chat', asOwner(s), { text: 'for all' })).status, 204);
  const dm = await x.next('chat', (m) => m.text === 'only for you');
  assert.equal(dm.data.to, 'X');
  assert.equal(dm.data.owner, true);
  await x.next('chat', (m) => m.text === 'for all');
  await y.next('chat', (m) => m.text === 'for all');
  assert.ok(!y.events.some((e) => e.event === 'chat' && e.data.text === 'only for you'), 'Y does not get X\'s message');
  // And the chat list says the same.
  assert.ok(!JSON.parse((await req(s.port, '/chat', asGuest(s, 'Y'))).body).some((m) => m.text === 'only for you'));
  assert.ok(JSON.parse((await req(s.port, '/chat', asGuest(s, 'X'))).body).some((m) => m.text === 'only for you'));
});
