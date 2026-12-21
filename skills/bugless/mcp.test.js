// The MCP server (mcp.js) against a real bugless server: it finds the run by server.json, lists its tools, and each tool
// does what it says on the page (the chat, a mark, presence, an answer). The /agent/* endpoints refuse guests and browsers.
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SERVER = path.join(__dirname, 'server.js');
const MCP = path.join(__dirname, 'mcp.js');
const RUN = '2026-12-15-1200-mcp';
const STEPS = { title: 'Demo', summary: 's', scenarios: [
  { id: 's1', title: 'Вход', steps: [{ id: 's1-1', do: 'Открыть форму входа', expect: 'Видна форма' }, { id: 's1-2', do: 'Войти с паролем', expect: 'Открылся кабинет' }] },
  { id: 's2', title: 'Выход', steps: [{ id: 's2-1', do: 'Нажать «Выйти»', expect: 'Снова форма входа' }] },
] };

const children = new Set();
process.on('exit', () => children.forEach((c) => c.kill()));

function makeRun() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bl-mcp-'));
  const dir = path.join(root, '.bugless', 'threads', RUN);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(STEPS));
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ updatedAt: new Date().toISOString(), steps: { 's1-2': { status: 'fail', comment: 'После входа белый экран' } } }));
  fs.mkdirSync(path.join(dir, 'asks'));
  fs.writeFileSync(path.join(dir, 'asks', '1765800000000-s1-2.json'), JSON.stringify({ step: 's1-2', kind: 'why', text: 'Почему белый экран?' }));
  return { root, dir };
}

async function startServer(dir, ...flags) {
  const child = spawn(process.execPath, [SERVER, dir, '--no-open', ...flags]);
  children.add(child);
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  await new Promise((resolve, reject) => {
    const check = () => /bugless: http:\/\/127\.0\.0\.1:\d+\//.test(out) && resolve();
    child.stdout.on('data', check);
    child.on('exit', (code) => reject(new Error(`exited ${code}: ${out}`)));
  });
  return { child, port: Number(out.match(/127\.0\.0\.1:(\d+)/)[1]) };
}

function req(port, p, { method = 'GET', host, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { host: host || `127.0.0.1:${port}`, ...headers } }, (res) => {
      let data = '';
      res.on('data', (d) => (data += d));
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    r.on('error', reject);
    r.end(body);
  });
}

// A minimal MCP client: newline-delimited JSON-RPC over the child's stdio.
function mcpClient(cwd) {
  const child = spawn(process.execPath, [MCP], { cwd, env: { ...process.env, CLAUDE_PROJECT_DIR: cwd, BUGLESS_MCP_BEAT: '300' } });
  children.add(child);
  let buf = '', next = 1;
  const waiting = new Map();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (d) => {
    buf += d;
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const m = JSON.parse(buf.slice(0, nl));
      buf = buf.slice(nl + 1);
      waiting.get(m.id)?.(m);
      waiting.delete(m.id);
    }
  });
  const rpc = (method, params) => new Promise((resolve) => {
    const id = next++;
    waiting.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const tool = async (name, args = {}) => {
    const r = await rpc('tools/call', { name, arguments: args });
    assert.ok(r.result, JSON.stringify(r));
    assert.ok(r.result.content.every((c) => c.type === 'text'), 'tools return text only, never image data');
    return { text: r.result.content.map((c) => c.text).join('\n'), isError: !!r.result.isError };
  };
  return { child, rpc, tool, notify: (method) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method }) + '\n') };
}

const until = async (f, ms = 4000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await f();
    if (v) return v;
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 50));
  }
};

test('mcp: no server running says how to start one', async () => {
  const { root } = makeRun();
  const c = mcpClient(root);
  await c.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  const r = await c.tool('bugless_status');
  assert.ok(r.isError);
  assert.match(r.text, /\/bugless/);
  c.child.kill();
});

test('mcp: tools act on the page as Claude', async (t) => {
  const { root, dir } = makeRun();
  const s = await startServer(dir);
  t.after(() => s.child.kill());
  // The server writes server.json right after it starts listening: on a busy machine that can come a moment later.
  const file = path.join(dir, 'server.json');
  for (let i = 0; i < 100 && !fs.existsSync(file); i++) await new Promise((r) => setTimeout(r, 50));
  const info = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.strictEqual(info.port, s.port);
  assert.strictEqual(info.run, RUN);
  assert.strictEqual(info.pid, s.child.pid);

  const c = mcpClient(root);
  const init = await c.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  assert.strictEqual(init.result.protocolVersion, '2025-06-18');
  assert.ok(init.result.capabilities.tools);
  assert.strictEqual(init.result.serverInfo.name, 'bugless');
  c.notify('notifications/initialized');
  const list = await c.rpc('tools/list', {});
  const names = list.result.tools.map((t) => t.name).sort();
  assert.deepStrictEqual(names, ['bugless_answer', 'bugless_chat_read', 'bugless_chat_send', 'bugless_mark', 'bugless_results', 'bugless_status']);
  for (const t of list.result.tools) assert.strictEqual(t.inputSchema.type, 'object');
  assert.strictEqual((await c.rpc('nope', {})).error.code, -32601);

  // Claude is on the page while connected.
  const presence = await until(async () => JSON.parse((await req(s.port, '/presence')).body).find((p) => p.name === 'Claude'));
  assert.strictEqual(presence.owner, true);
  assert.strictEqual(presence.claude, true);
  assert.strictEqual(presence.color, '#ff7a2f');

  const st = await c.tool('bugless_status');
  assert.ok(!st.isError, st.text);
  assert.match(st.text, new RegExp(RUN));
  assert.match(st.text, /1\.2 · s1-2 · Войти с паролем — .*: сломано/);
  assert.match(st.text, /Claude \(вы\)/);
  assert.match(st.text, /1765800000000-s1-2 · шаг 1\.2 .*Почему белый экран\?/);

  const res = await c.tool('bugless_results');
  assert.match(res.text, /1\.2 · s1-2/);
  assert.match(res.text, /сломано — «После входа белый экран»/);
  // Results give file paths and a rule not to open pictures.
  assert.match(res.text, /Картинки и видео не открывать/);
  const one = await c.tool('bugless_results', { step: '1.2' });
  assert.match(one.text, /Ожидается: Открылся кабинет/);

  assert.ok(!(await c.tool('bugless_chat_send', { text: 'Смотрю #1.2' })).isError);
  assert.ok(!(await c.tool('bugless_chat_send', { text: 'лично', to: 'Anna' })).isError);
  const chat = JSON.parse((await req(s.port, '/chat')).body);
  const msg = chat.find((m) => m.text === 'Смотрю #1.2');
  assert.strictEqual(msg.from, 'Claude');
  assert.strictEqual(msg.claude, true);
  assert.ok(!chat.some((m) => m.text === 'лично'), 'a direct message to Anna is not in the owner\'s chat');

  const mark = await c.tool('bugless_mark', { step: '1.2', text: 'Здесь редирект на /home без токена', target: 'expect' });
  assert.ok(!mark.isError, mark.text);
  const ping = JSON.parse((await req(s.port, '/chat')).body).find((m) => m.ping);
  assert.deepStrictEqual([ping.from, ping.claude, ping.anchor, ping.whole, ping.part, ping.color, ping.text], ['Claude', true, 'step-s1-2', true, 'expect', '#ff7a2f', 'Здесь редирект на /home без токена']);
  // Its avatar moved to that step.
  await until(async () => JSON.parse((await req(s.port, '/presence')).body).find((p) => p.name === 'Claude' && p.active === 's1-2'));
  assert.ok((await c.tool('bugless_mark', { step: '9.9', text: 'x' })).isError);
  assert.match((await c.tool('bugless_results', { step: 's1-2' })).text, /отметка на странице от Claude: Здесь редирект/);

  const read = await c.tool('bugless_chat_read', { limit: 10 });
  assert.match(read.text, /Claude: Смотрю #1\.2/);
  assert.match(read.text, /Claude → Anna \(лично\): лично/);
  assert.match(read.text, /Claude отметил\(а\) место \(step-s1-2, expect\)/);

  const ans = await c.tool('bugless_answer', { ask_id: '1765800000000-s1-2', text: 'Токен не сохраняется: app.js:42' });
  assert.ok(!ans.isError, ans.text);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'asks', '1765800000000-s1-2.answer.md'), 'utf8'), 'Токен не сохраняется: app.js:42\n');
  assert.ok((await c.tool('bugless_answer', { ask_id: '1765800000000-s1-2', text: 'again' })).isError);
  const asks = JSON.parse((await req(s.port, '/asks')).body);
  assert.ok(asks[0].answer);
  await until(async () => JSON.parse((await req(s.port, '/chat')).body).some((m) => m.answer && m.step === 's1-2'));
  assert.match((await c.tool('bugless_status')).text, /Вопросов без ответа нет/);

  // The session ends: Claude leaves the page at once.
  c.child.stdin.end();
  await until(async () => !JSON.parse((await req(s.port, '/presence')).body).some((p) => p.name === 'Claude'));

  s.child.kill();
  // Windows ends the process at once (no SIGTERM handler runs), so only there server.json may stay behind.
  if (process.platform !== 'win32') await until(() => !fs.existsSync(path.join(dir, 'server.json')));
});

test('agent endpoints: only this computer, without a browser Origin, with the run name', async () => {
  const { dir } = makeRun();
  const s = await startServer(dir, '--share', 'demo.example.test');
  const h = { 'x-bugless-run': RUN };
  assert.strictEqual((await req(s.port, '/agent/state', { headers: h })).status, 200);
  assert.strictEqual((await req(s.port, '/agent/state')).status, 409); // no run name
  // A guest through the tunnel (its public Host), even with the token.
  const token = fs.readFileSync(path.join(path.dirname(dir), '.share-token'), 'utf8').trim();
  assert.strictEqual((await req(s.port, '/agent/state', { host: 'demo.example.test', headers: { ...h, cookie: 'bugless_t=' + token } })).status, 403);
  assert.strictEqual((await req(s.port, '/agent/chat', { method: 'PUT', host: 'demo.example.test', headers: { ...h, cookie: 'bugless_t=' + token }, body: '{"text":"x"}' })).status, 403);
  // A browser page (any Origin) may not speak as Claude.
  assert.strictEqual((await req(s.port, '/agent/chat', { method: 'PUT', headers: { ...h, origin: `http://127.0.0.1:${s.port}` }, body: '{"text":"x"}' })).status, 403);
  s.child.kill();
});
