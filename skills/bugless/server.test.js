const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SERVER = path.join(__dirname, 'server.js');
const RUN = '2026-12-11-1200-demo';
const STEPS = { title: 'Demo', summary: 's', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'x', expect: 'y' }] }] };

function makeRun(steps = STEPS) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'td-')), '.bugless', 'threads', RUN);
  fs.mkdirSync(dir, { recursive: true });
  if (steps !== null) fs.writeFileSync(path.join(dir, 'steps.json'), typeof steps === 'string' ? steps : JSON.stringify(steps));
  return dir;
}

const children = new Set();
process.on('exit', () => children.forEach((c) => c.kill())); // a test that fails early must not leave a server running

function run(dir, ...flags) {
  const child = spawn(process.execPath, [SERVER, dir, '--no-open', ...flags]);
  children.add(child);
  let out = '';
  const exited = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  return { child, exited, output: () => out };
}

// Rejected cleanly: exit 1 with one `bugless:` line about `what`, and no stack trace.
async function rejected(r, what) {
  assert.equal(await exitedWithin(r), 1, r.output());
  assert.match(r.output(), new RegExp('^bugless: .*' + what, 'm'));
  assert.doesNotMatch(r.output(), /\n\s+at /, 'stack trace instead of a message');
}

const exitedWithin = (r, ms = 3000) => Promise.race([r.exited, new Promise((res) => setTimeout(() => (r.child.kill(), res('still running')), ms))]);

async function startServer(dir) {
  const r = run(dir);
  const url = await new Promise((resolve, reject) => {
    r.child.stdout.on('data', () => {
      const m = r.output().match(/bugless: (http:\/\/127\.0\.0\.1:\d+\/)/);
      if (m) resolve(m[1]);
    });
    r.exited.then((code) => reject(new Error(`exited ${code}: ${r.output()}`)));
  });
  return { ...r, url, origin: url.slice(0, -1) };
}

const put = (s, p, body, headers = {}) =>
  fetch(s.url + p, { method: 'PUT', body, headers: { Origin: s.origin, 'X-Bugless-Run': RUN, ...headers } });

test('serves page, steps and run name', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  const page = await fetch(s.url);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.deepEqual(await (await fetch(s.url + 'steps.json')).json(), STEPS);
  assert.deepEqual(await (await fetch(s.url + 'run')).json(), { name: RUN, shared: false, guest: false, stand: false, me: require('node:os').userInfo().username });
  assert.deepEqual(await (await fetch(s.url + 'results.json')).json(), {});
});

test('serves the page scripts and styles from page/, and nothing else from there', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  const html = await (await fetch(s.url)).text();
  const assets = [...html.matchAll(/(?:src|href)="(page\/[a-z0-9-]+\.(?:js|css))"/g)].map((m) => m[1]);
  assert.ok(assets.includes('page/page.css') && assets.includes('page/init.js'));
  for (const a of assets) {
    const r = await fetch(s.url + a);
    assert.equal(r.status, 200, a);
    assert.match(r.headers.get('content-type'), a.endsWith('.css') ? /^text\/css/ : /^text\/javascript/);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(await r.text(), fs.readFileSync(path.join(__dirname, a), 'utf8'));
  }
  for (const p of ['page/..%2Fserver.js', 'page/%2e%2e%2fpage.html', 'page/nope.js', 'page/page.html', 'page/']) {
    assert.equal((await fetch(s.url + p)).status, 404, p);
  }
});

test('creates .bugless/threads/.gitignore', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  assert.equal(fs.readFileSync(path.join(dir, '..', '.gitignore'), 'utf8'), '*\n');
});

test('saves draft atomically', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  const body = { finished: false, steps: { 's1-1': { status: 'pass' } } };
  assert.equal((await put(s, 'results.json', JSON.stringify(body))).status, 204);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8')), body);
});

test('rejects foreign origin', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  const r = await put(s, 'results.json', '{"finished":false}', { Origin: 'http://evil.test' });
  assert.equal(r.status, 403);
  assert.equal(fs.existsSync(path.join(dir, 'results.json')), false);
});

test('rejects other run', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  assert.equal((await put(s, 'results.json', '{}', { 'X-Bugless-Run': 'other' })).status, 409);
});

test('rejects bad json', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  assert.equal((await put(s, 'results.json', '{')).status, 400);
});

test('uploads media streamed', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  const buf = Buffer.alloc(8 * 1024 * 1024, 7);
  assert.equal((await put(s, 'media/s1-1-1.webm', buf)).status, 204);
  assert.equal(fs.statSync(path.join(dir, 'media', 's1-1-1.webm')).size, buf.length);
  const back = Buffer.from(await (await fetch(s.url + 'media/s1-1-1.webm')).arrayBuffer());
  assert.ok(back.equals(buf));
});

test('finish keeps only the media the results point to', async () => {
  const dir = makeRun();
  const s = await startServer(dir);
  for (const n of ['s1-1-kept.png', 's1-1-removed.png', 'note-kept.png', 'note-removed.png']) assert.equal((await put(s, 'media/' + n, 'png')).status, 204);
  const results = { finished: true, noteMedia: ['media/note-kept.png'], steps: { 's1-1': { status: 'fail', media: ['media/s1-1-kept.png'] } } };
  assert.equal((await put(s, 'results.json', JSON.stringify(results))).status, 204);
  assert.equal(await exitedWithin(s), 0);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'media')).sort(), ['note-kept.png', 's1-1-kept.png']);
});

test('the server deletes nothing on request', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  assert.equal((await put(s, 'media/s1-1-1.png', 'png')).status, 204);
  for (const p of ['media/s1-1-1.png', 'steps.json', 'results.json']) {
    const r = await fetch(s.url + p, { method: 'DELETE', headers: { Origin: s.origin, 'X-Bugless-Run': RUN } });
    assert.equal(r.status, 404, p);
  }
  assert.equal(fs.existsSync(path.join(dir, 'media', 's1-1-1.png')), true);
});

test('blocks traversal', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  assert.equal((await put(s, 'media/..%2Fx.png', 'x')).status, 400);
  for (const p of ['media/..%2Fsteps.json', 'media/%2e%2e%2fsteps.json']) {
    assert.notEqual((await fetch(s.url + p)).status, 200, p);
  }
});

test('finish exits', async () => {
  const dir = makeRun();
  const s = await startServer(dir);
  assert.equal((await put(s, 'results.json', JSON.stringify({ finished: true, steps: {} }))).status, 204);
  assert.equal(await s.exited, 0);
  assert.ok(s.output().includes('bugless: finished ' + path.join(dir, 'results.json')));
});

test('fails on missing steps.json', async () => {
  const r = run(makeRun(null));
  assert.equal(await r.exited, 1);
  assert.match(r.output(), /bugless:/);
});

test('fails on invalid steps.json', async () => {
  await rejected(run(makeRun('{"scenarios": []}')), 'no scenarios');
  await rejected(run(makeRun('{"scenarios": [null]}')), 'scenario 1');
  await rejected(run(makeRun('{"scenarios": [{"title": "a", "steps": [null]}]}')), 'step');
  await rejected(run(makeRun('null')), 'object');
});

test('same port for same run', async () => {
  const dir = makeRun();
  const a = await startServer(dir);
  a.child.kill();
  await a.exited;
  const b = await startServer(dir);
  b.child.kill();
  assert.equal(a.url, b.url);
});

function rawGet(port, p, host) {
  return new Promise((resolve, reject) => {
    require('node:http').get({ host: '127.0.0.1', port, path: p, headers: { Host: host } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
}

test('rejects scenario without steps', async () => {
  const r = run(makeRun({ title: 't', scenarios: [{ id: 's1', title: 'A' }] }));
  assert.equal(await exitedWithin(r), 1);
  assert.match(r.output(), /bugless:.*steps/);
});

test('rejects duplicate step ids', async () => {
  const step = { id: 's1-1', do: 'x', expect: 'y' };
  const r = run(makeRun({ title: 't', scenarios: [{ id: 's1', title: 'A', steps: [step, step] }] }));
  assert.equal(await exitedWithin(r), 1);
  assert.match(r.output(), /s1-1/);
});

test('rejects bad step id', async () => {
  await rejected(run(makeRun({ title: 't', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's 1', do: 'x', expect: 'y' }] }] })), 'bad step id');
});

test('rejects a step url that is not http(s)', async () => {
  const step = { id: 's1-1', do: 'x', expect: 'y', url: 'javascript:alert(1)' };
  await rejected(run(makeRun({ title: 't', scenarios: [{ id: 's1', title: 'A', steps: [step] }] })), 'url');
});

test('rejects foreign Host (DNS rebinding)', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  const port = new URL(s.url).port;
  assert.equal(await rawGet(port, '/steps.json', 'evil.test:' + port), 403);
  assert.equal(await rawGet(port, '/steps.json', '127.0.0.1:' + port), 200);
});

test('works when opened as localhost', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  const port = new URL(s.url).port;
  assert.equal(await rawGet(port, '/steps.json', 'localhost:' + port), 200);
  assert.equal((await put(s, 'results.json', '{}', { Origin: 'http://localhost:' + port })).status, 204);
});

test('writes .gitignore only inside .bugless/threads', async (t) => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'td-')), 'run');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(STEPS));
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  assert.equal(fs.existsSync(path.join(dir, '..', '.gitignore')), false);
});

test('serves prepared files from files/', async (t) => {
  const dir = makeRun({ ...STEPS, prepared: [{ label: 'Excel', file: 'bad-rows.xlsx' }] });
  fs.mkdirSync(path.join(dir, 'files'));
  fs.writeFileSync(path.join(dir, 'files', 'bad-rows.xlsx'), 'xlsx-bytes');
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  fs.writeFileSync(path.join(dir, 'files', 'old.png'), 'png'); // a recheck shows last time's screenshots from files/
  const r = await fetch(s.url + 'files/bad-rows.xlsx');
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'xlsx-bytes');
  assert.equal(r.headers.get('content-disposition'), 'attachment');
  assert.match(r.headers.get('content-security-policy'), /sandbox/);
  const old = await fetch(s.url + 'files/old.png');
  assert.equal(old.status, 200);
  assert.equal(old.headers.get('content-disposition'), null);
  for (const p of ['files/..%2Fsteps.json', 'files/%2e%2e%2fsteps.json', 'files/.env', 'files/a%2Fb']) {
    assert.equal((await fetch(s.url + p)).status, 400, p);
  }
  assert.equal((await fetch(s.url + 'files/nope.csv')).status, 404);
  // read-only: the page must not overwrite what was prepared
  assert.equal((await put(s, 'files/bad-rows.xlsx', 'evil')).status, 404);
  assert.equal(fs.readFileSync(path.join(dir, 'files', 'bad-rows.xlsx'), 'utf8'), 'xlsx-bytes');
});

test('survives a file it cannot read', async (t) => {
  const dir = makeRun({ ...STEPS, prepared: [{ label: 'Locked', file: 'locked.csv' }] });
  fs.mkdirSync(path.join(dir, 'files'));
  fs.writeFileSync(path.join(dir, 'files', 'locked.csv'), 'x');
  fs.chmodSync(path.join(dir, 'files', 'locked.csv'), 0o000);
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  await fetch(s.url + 'files/locked.csv').then((r) => r.text()).catch(() => {});
  assert.equal((await fetch(s.url + 'steps.json')).status, 200);
});

test('rejects bad prepared entries with a message', async () => {
  const cases = [
    [[{ text: 'no label' }], 'label'],
    [[null], 'label'],
    [{ label: 'not an array' }, 'array'],
    [[{ label: 'x', file: '../steps.json' }], 'plain name'],
    [[{ label: 'x', file: 123 }], 'plain name'],
    [[{ label: 'x', file: 'missing.csv' }], 'missing'],
    [[{ label: 'x', url: 'file:///etc/passwd' }], 'url'],
  ];
  for (const [prepared, what] of cases) await rejected(run(makeRun({ ...STEPS, prepared })), what);
});

test('--check validates steps.json and exits without serving or writing', async () => {
  const dir = makeRun();
  const ok = run(dir, '--check');
  assert.equal(await exitedWithin(ok), 0);
  assert.match(ok.output(), /bugless: ok, 1 scenarios, 1 steps/);
  assert.equal(fs.existsSync(path.join(dir, '..', '.gitignore')), false, '--check must not write');
  await rejected(run(makeRun({ scenarios: [] }), '--check'), 'no scenarios');
});

test('--check warns about an expect with too many things to look at', async () => {
  const step = (id, expect) => ({ id, do: 'Нажмите «Войти»', expect });
  const steps = { title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [
    step('s1-1', '15 строк, в каждой флажок, название и кнопка `Удалить`, сверху `Задача 31`; кнопка `←` недоступна'),
    step('s1-2', 'Открылся `/tasks` (стр. 1, адрес `/tasks`); в заголовке `Всего: 32`; поле пустое'),
    step('s1-3', 'Роли в таблице:\n- `Азиз` — `Администратор`, список серый\n- `Ева` — `Редактор`\nЧерез 0,3 с список готов'),
  ] }] };
  const r = run(makeRun(steps), '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.match(r.output(), /warning: step s1-1: expect looks like \d+ things/);
  assert.doesNotMatch(r.output(), /step s1-2:/);
  assert.doesNotMatch(r.output(), /step s1-3:/);
});

test('--check warns about a text from inventory.md that no step mentions', async () => {
  const steps = { title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [
    { id: 's1-1', do: 'Выберите `Ноутбуки`', expect: '`Найдено: 3`' },
  ] }] };
  const dir = makeRun(steps);
  fs.writeFileSync(path.join(dir, 'inventory.md'), [
    '- Категории `Ноутбуки`, `Мониторы` → s1-1',
    '- Счётчик `Найдено: N` (search.js:12) → s1-1',
    '- Нет обработки ошибок `fetch(url)` → report: Not handled',
    '- Подсветка через `mark.hit` и `Math.floor` → s1-1',
  ].join('\n'));
  const r = run(dir, '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.match(r.output(), /inventory\.md quotes `Мониторы`/);
  assert.doesNotMatch(r.output(), /`Ноутбуки`|Найдено|fetch|mark\.hit|Math\.floor/);
});

test('--check warns about facts.md texts no step mentions and quotes that are not in the code', async () => {
  const steps = { title: 'T', prepared: [{ label: 'Клиент', text: '`Ромашка`' }], scenarios: [{ id: 's1', title: 'A', steps: [
    { id: 's1-1', do: 'Введите `Отличная статья`', expect: 'Заголовок `Счёт INV-2026-0008`, `Комментарии (5)`; итог `84,75 сум`; `Отличная статья`' },
    { id: 's1-2', do: 'x', expect: 'Сообщение `Счёт успешно оплачен`, клиент `Ромашка`' },
    { id: 's1-3', do: 'x', expect: 'Видно «Корзина пуста»' },
  ] }] };
  const dir = makeRun(steps);
  const project = path.resolve(dir, '..', '..', '..');
  fs.writeFileSync(path.join(project, 'page.js'), "h1.textContent = `Счёт ${inv.number}`;\nc.textContent = `Комментарии (${n})`;\nconst money = (n) => n + ' сум';\nbox.innerHTML = '<p>Корзина пуста</p>';\n");
  fs.mkdirSync(path.join(project, 'node_modules'));
  fs.writeFileSync(path.join(project, 'node_modules', 'x.js'), "'Счёт успешно оплачен'");
  fs.writeFileSync(path.join(dir, 'facts.md'), [
    '- page.js:4 — texts: `Корзина пуста`',
    '- page.js:5 — texts: `Не больше ${MAX} строк за раз`',
    '- page.js:6 — texts: `Нет доступа`',
    '- page.js:7 — limits: `MAX = 20`',
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'report.txt'), 'Not settled:\n- page.js:6 — `Нет доступа` не проверить без второй роли\n');
  const r = run(dir, '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.match(r.output(), /^bugless: warning: facts\.md: `Не больше \$\{MAX\} строк за раз` \(page\.js:5\) is in the change but no step, inventory line or report line mentions it$/m);
  assert.match(r.output(), /^bugless: warning: step s1-2: quoted `Счёт успешно оплачен` is not in the code; copy page texts exactly$/m);
  assert.doesNotMatch(r.output(), /Корзина пуста|Нет доступа|MAX = 20|INV-2026|Комментарии|сум`|Отличная|Ромашка|s1-1|s1-3/);
});

test('--check knows the data the run\'s own script puts into the stand, and code quoted in the inventory', async () => {
  const dir = makeRun({ title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'x', expect: 'Клиент `Склад Чиланзар`, сообщение `Выдуманный текст`' }] }] });
  fs.writeFileSync(path.resolve(dir, '..', '..', '..', 'page.js'), "h1.textContent = 'Отчёт';\n");
  fs.writeFileSync(path.join(dir, 'prepare.js'), "db.add({ client: 'Склад Чиланзар' });\n");
  fs.writeFileSync(path.join(dir, 'inventory.md'), '- `TTL * 60 * 1000`, `POST /api/teams`, `Нет мест` → s1-1\n');
  const r = run(dir, '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.match(r.output(), /quoted `Выдуманный текст`/);
  assert.match(r.output(), /inventory\.md quotes `Нет мест`/);
  assert.doesNotMatch(r.output(), /Чиланзар|TTL|teams/);
});

test('--check without facts.md and outside a project adds no facts warnings', async () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'td-')), RUN);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify({ title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'x', expect: '`Выдуманный текст`' }] }] }));
  const r = run(dir, '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.doesNotMatch(r.output(), /warning/);
});

test('the shipped fixture passes --check', async () => {
  const r = run(path.join(__dirname, '..', '..', 'examples', 'email-sign-in'), '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.match(r.output(), /bugless: ok, 3 scenarios, 7 steps/);
});

test('ignores saves that arrive after finish', async () => {
  const dir = makeRun();
  const s = await startServer(dir);
  const late = JSON.stringify({ finished: false, steps: { 's1-1': { status: 'fail' } } });
  await Promise.all([put(s, 'results.json', JSON.stringify({ finished: true, steps: {} })), put(s, 'results.json', late).catch(() => {})]);
  await s.exited;
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8')).finished, true);
});

test('a question from the page wakes --wait and its answer is served', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  const w = run(dir, '--wait');
  assert.equal((await put(s, 'asks/1-s1-1.json', JSON.stringify({ step: 's1-1', kind: 'bug', text: 'Is it a bug?' }))).status, 204);
  assert.equal(await exitedWithin(w), 0, w.output());
  assert.match(w.output(), /^bugless: ask .*1-s1-1\.json$/m);
  assert.ok(fs.existsSync(path.join(dir, 'asks', '1-s1-1.seen')));
  fs.writeFileSync(path.join(dir, 'asks', '1-s1-1.answer.md'), 'Yes, fixed.');
  const list = await (await fetch(s.url + 'asks')).json();
  assert.deepEqual(list.map((a) => [a.id, a.step, a.text, a.seen, a.answer]), [['1-s1-1', 's1-1', 'Is it a bug?', true, 'Yes, fixed.']]);
  // A seen question does not wake the next wait.
  const w2 = run(dir, '--wait');
  assert.equal(await exitedWithin(w2, 1500), 'still running');
});

test('rejects empty, duplicate and badly named questions', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  const q = JSON.stringify({ step: 's1-1', text: 'Why?' });
  assert.equal((await put(s, 'asks/2-s1-1.json', JSON.stringify({ step: 's1-1', text: ' ' }))).status, 400);
  assert.equal((await put(s, 'asks/2-s1-1.json', q)).status, 204);
  assert.equal((await put(s, 'asks/2-s1-1.json', q)).status, 409);
  assert.equal((await put(s, 'asks/x.answer.md', q)).status, 400);
  assert.equal((await put(s, 'asks/3.json', q, { 'X-Bugless-Run': 'other' })).status, 409);
});

test('--wait ends when the run is finished', async () => {
  const dir = makeRun();
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ finished: true, steps: {} }));
  const w = run(dir, '--wait');
  assert.equal(await exitedWithin(w), 0);
  assert.match(w.output(), /bugless: run over/);
});

test('runs a step request and saves the answer', async (t) => {
  const http = require('node:http');
  const api = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ method: req.method, auth: req.headers.authorization, type: req.headers['content-type'], body: JSON.parse(body) }));
    });
  });
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  t.after(() => api.close());
  const url = `http://127.0.0.1:${api.address().port}/orders`;
  const steps = { title: 'API', scenarios: [{ id: 's1', title: 'A', steps: [
    { id: 's1-1', do: 'Create', expect: '201', request: { method: 'post', url, headers: { Authorization: 'Bearer t' }, body: { a: 1 } } },
    { id: 's1-2', do: 'Plain', expect: 'x' },
  ] }] };
  const dir = makeRun(steps);
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  const r = await (await put(s, 'try/s1-1', '')).json();
  assert.equal(r.status, 201);
  assert.deepEqual(JSON.parse(r.body), { method: 'POST', auth: 'Bearer t', type: 'application/json', body: { a: 1 } });
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'api', 's1-1.json'), 'utf8')).status, 201);
  assert.equal((await put(s, 'try/s1-2', '')).status, 404);
  assert.equal((await put(s, 'try/nope', '')).status, 404);
  assert.equal((await put(s, 'try/s1-1', '', { 'X-Bugless-Run': 'other' })).status, 409);
});

test('an unreachable request answers with status 0', async (t) => {
  const steps = { title: 'API', scenarios: [{ id: 's1', title: 'A', steps: [
    { id: 's1-1', do: 'Call', expect: 'x', request: { url: 'http://127.0.0.1:1/nothing' } }] }] };
  const s = await startServer(makeRun(steps));
  t.after(() => s.child.kill());
  const r = await (await put(s, 'try/s1-1', '')).json();
  assert.equal(r.status, 0);
});

test('--check validates request and images', async () => {
  const one = (st) => ({ title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'd', expect: 'e', ...st }] }] });
  await rejected(run(makeRun(one({ request: { url: 'file:///etc/passwd' } })), '--check'), 'request needs an http');
  await rejected(run(makeRun(one({ request: { url: 'http://x', method: 'TRACE' } })), '--check'), 'method must be');
  await rejected(run(makeRun(one({ request: { url: 'http://x', headers: { a: 1 } } })), '--check'), 'headers must be strings');
  await rejected(run(makeRun(one({ images: ['../x.png'] })), '--check'), 'images must be plain names');
  await rejected(run(makeRun(one({ images: ['missing.png'] })), '--check'), 'missing.png is missing');
});

test('every shipped example passes --check', async () => {
  const root = path.join(__dirname, '..', '..', 'examples');
  for (const name of fs.readdirSync(root)) {
    const r = run(path.join(root, name), '--check');
    assert.equal(await exitedWithin(r), 0, name + ': ' + r.output());
  }
});

test('prints only the port it got when the preferred one is taken', async (t) => {
  const dir = makeRun();
  const first = await startServer(dir);
  t.after(() => first.child.kill());
  const second = await startServer(dir); // same run name, same preferred port
  t.after(() => second.child.kill());
  await new Promise((r) => setTimeout(r, 300));
  const urls = second.output().match(/bugless: http:\/\/127\.0\.0\.1:\d+\//g);
  assert.notEqual(second.url, first.url);
  assert.equal(urls.length, 1, second.output());
  assert.equal((await fetch(second.url + 'run')).status, 200, 'the printed port must be the one the server answers on');
});

test('attachments: screenshots and videos show inline, anything else downloads, none runs as a page', async (t) => {
  const s = await startServer(makeRun());
  t.after(() => s.child.kill());
  const cases = [['x.png', 'image/png', null], ['x.webm', 'video/webm', null], ['x.html', 'text/html; charset=utf-8', 'attachment'], ['x.svg', 'application/octet-stream', 'attachment']];
  for (const [name, type, disposition] of cases) {
    assert.equal((await put(s, 'media/' + name, '<script>alert(1)</script>')).status, 204);
    const r = await fetch(s.url + 'media/' + name);
    assert.equal(r.status, 200, name);
    assert.equal(r.headers.get('content-type'), type, name);
    assert.equal(r.headers.get('content-disposition'), disposition, name);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff', name);
    assert.match(r.headers.get('content-security-policy'), /sandbox/, name);
  }
  assert.match((await fetch(s.url)).headers.get('content-security-policy'), /frame-ancestors 'none'/);
});

test('serves the last answer of a step request', async (t) => {
  const dir = makeRun();
  fs.mkdirSync(path.join(dir, 'api'));
  fs.writeFileSync(path.join(dir, 'api', 's1-1.json'), JSON.stringify({ status: 200 }));
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  assert.deepEqual(await (await fetch(s.url + 'api/s1-1')).json(), { status: 200 });
  assert.equal((await fetch(s.url + 'api/..%2Fsteps')).status, 404);
});

test('--check rejects null headers and metadata hosts', async () => {
  const one = (st) => ({ title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'd', expect: 'e', ...st }] }] });
  await rejected(run(makeRun(one({ request: { url: 'http://x', headers: null } })), '--check'), 'headers must be strings');
  await rejected(run(makeRun(one({ request: { url: 'http://169.254.169.254/latest' } })), '--check'), 'metadata');
});

test('--check validates previous and warns above 25 steps', async () => {
  const one = (st) => ({ title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [{ id: 's1-1', do: 'd', expect: 'e', ...st }] }] });
  await rejected(run(makeRun(one({ previous: { status: 'bad' } })), '--check'), 'previous: bad status');
  await rejected(run(makeRun(one({ previous: { status: 'fail', media: ['gone.png'] } })), '--check'), 'gone.png is missing');
  await rejected(run(makeRun(one({ previous: { status: 'fail', fix: 1 } })), '--check'), 'fix must be text');
  const many = { title: 'T', scenarios: [{ id: 's1', title: 'A', steps: Array.from({ length: 26 }, (_, i) => ({ id: 's1-' + i, do: 'd', expect: 'e' })) }] };
  const r = run(makeRun(many), '--check');
  assert.equal(await exitedWithin(r), 0);
  assert.match(r.output(), /warning: 26 steps/);
});

test('finish removes media no step points to', async (t) => {
  const dir = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  await put(s, 'media/keep.png', 'a');
  await put(s, 'media/drop.png', 'b');
  await put(s, 'results.json', JSON.stringify({ finished: true, note: 'n', steps: { 's1-1': { status: 'pass', media: ['media/keep.png'] } } }));
  await s.exited;
  assert.deepEqual(fs.readdirSync(path.join(dir, 'media')), ['keep.png']);
});

test('an attached video is sent in parts', async (t) => {
  const dir = makeRun();
  fs.mkdirSync(path.join(dir, 'media'));
  fs.writeFileSync(path.join(dir, 'media', 'v.webm'), '0123456789');
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  const get = (range) => fetch(s.url + 'media/v.webm', { headers: range ? { range } : {} });
  for (const [range, status, body, where] of [
    [null, 200, '0123456789', null], ['bytes=2-4', 206, '234', 'bytes 2-4/10'], ['bytes=7-', 206, '789', 'bytes 7-9/10'],
    ['bytes=-3', 206, '789', 'bytes 7-9/10'], ['bytes=0-99', 206, '0123456789', 'bytes 0-9/10'], ['bytes=10-', 416, '', 'bytes */10'], ['bytes=5-2', 200, '0123456789', null],
  ]) {
    const r = await get(range);
    assert.deepEqual([r.status, await r.text(), r.headers.get('content-range')], [status, body, where], String(range));
  }
});

test('--check names vague wording and checks quotes in an English project too', async () => {
  const dir = makeRun({ title: 'T', scenarios: [{ id: 's1', title: 'A', steps: [
    { id: 's1-1', do: 'Click `Save`', expect: 'The form works correctly' }, { id: 's1-2', do: 'Click `Save`', expect: 'The message `Order was paid`' }] }] });
  fs.writeFileSync(path.join(path.resolve(dir, '..', '..', '..'), 'page.js'), "msg.textContent = 'Order saved';\n");
  const r = run(dir, '--check');
  assert.equal(await exitedWithin(r), 0, r.output());
  assert.match(r.output(), /warning: step s1-1: "The form works correctly": expect does not say what is seen/);
  assert.match(r.output(), /warning: step s1-2: quoted `Order was paid` is not in the code/);
});
