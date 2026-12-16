#!/usr/bin/env node
// The portable stand on the reviewer's computer: PostgreSQL from the bundle, the ready test database, the app.
// Nothing is installed and nothing needs admin rights or a reboot. take-stand.cmd / take-stand.sh unpack the bundle
// and run this with the bundled Node.js:
//   node stand-run.js          start (the database is made and filled on the first start)
//   node stand-run.js reset    start again with the database as it came
//   node stand-run.js stop     stop the app and the database
// Everything lives next to this file: pg/ (PostgreSQL), pgdata/ (the database), app/, app.log, pg.log, state.json.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const here = __dirname;
const win = process.platform === 'win32';
const conf = JSON.parse(fs.readFileSync(path.join(here, 'portable.json'), 'utf8'));
const stateFile = path.join(here, 'state.json');
const pgPkg = path.join(here, 'pg', 'package');
const pgRoot = path.join(pgPkg, 'native');
const bin = (name) => path.join(pgRoot, 'bin', name + (win ? '.exe' : ''));
const pgdata = path.join(here, 'pgdata');
const say = (msg) => console.log(msg);
const fail = (msg) => {
  console.error('\nНе получилось: ' + msg);
  process.exit(1);
};
const run = (cmd, args, what) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) fail(`${what}\n${(r.stderr || r.stdout || (r.error && r.error.message) || '').trim()}`);
  return r.stdout;
};
const stopPostgres = () => spawnSync(bin('pg_ctl'), ['-D', pgdata, '-m', 'fast', '-w', 'stop'], { stdio: 'ignore' });

function readState() {
  try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { return {}; }
}

function stop() {
  const st = readState();
  // A pid from before a reboot may belong to another program now: only one recorded since this boot is ours.
  const bootedAt = Date.now() - require('node:os').uptime() * 1000;
  if (st.appPid && Date.parse(st.at) > bootedAt) {
    // The app runs in its own process group (Unix) or under its own cmd window (Windows): stop all of it.
    if (win) spawnSync('taskkill', ['/pid', String(st.appPid), '/t', '/f'], { stdio: 'ignore' });
    else try { process.kill(-st.appPid, 'SIGTERM'); } catch {}
  }
  if (fs.existsSync(path.join(pgdata, 'postmaster.pid'))) stopPostgres();
  fs.rmSync(stateFile, { force: true });
}

// PostgreSQL comes as an npm package (embedded-postgres): unpack it once and restore the library links it ships as a list.
function unpackPostgres() {
  if (fs.existsSync(bin('postgres'))) return;
  say('Распаковываю PostgreSQL...');
  fs.mkdirSync(path.join(here, 'pg'), { recursive: true });
  run('tar', ['-xzf', path.join(here, 'pg.tgz'), '-C', path.join(here, 'pg')], 'не распаковался pg.tgz');
  const links = path.join(pgRoot, 'pg-symlinks.json');
  for (const { source, target } of fs.existsSync(links) ? JSON.parse(fs.readFileSync(links, 'utf8')) : []) {
    const to = path.join(pgPkg, target);
    if (!fs.existsSync(to)) fs.symlinkSync(path.relative(path.dirname(to), path.join(pgPkg, source)), to);
  }
  if (!win) for (const f of fs.readdirSync(path.join(pgRoot, 'bin'))) fs.chmodSync(path.join(pgRoot, 'bin', f), 0o755);
}

function startPostgres() {
  unpackPostgres();
  let fresh = false;
  if (!fs.existsSync(path.join(pgdata, 'PG_VERSION'))) {
    say('Создаю базу...');
    run(bin('initdb'), ['-D', pgdata, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-sync'], 'initdb не создал базу');
    fresh = true;
  }
  const opts = `-p ${conf.pgport} -c listen_addresses=127.0.0.1` + (win ? '' : ` -c unix_socket_directories=${pgdata}`);
  const started = spawnSync(bin('pg_ctl'), ['-D', pgdata, '-l', path.join(here, 'pg.log'), '-o', opts, '-w', 'start'], { stdio: 'inherit' });
  if (started.status !== 0) {
    if (fresh) fs.rmSync(pgdata, { recursive: true, force: true }); // never seeded: the next start must make it again
    fail(`PostgreSQL не запустился (порт ${conf.pgport} занят?). Лог: ${path.join(here, 'pg.log')}`);
  }
  if (fresh) {
    const dbDir = path.join(here, 'db');
    const dumps = fs.existsSync(dbDir) ? fs.readdirSync(dbDir).filter((f) => f.endsWith('.sql')).sort() : [];
    say(`Заливаю тестовые данные (${dumps.length} файл.)...`);
    const r = spawnSync(process.execPath, [path.join(here, 'seed.js'), String(conf.pgport), conf.db, ...dumps.map((f) => path.join(dbDir, f))], { stdio: 'inherit' });
    if (r.status !== 0) {
      stopPostgres();
      fs.rmSync(pgdata, { recursive: true, force: true }); // the next start tries again from scratch
      fail('тестовые данные не загрузились (сообщение выше)');
    }
  }
}

function startApp() {
  const appDir = path.join(here, 'app');
  // The bundled Node.js first on PATH (whatever its case on Windows), then the stand's own variables.
  const env = { ...process.env };
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  env[key] = path.dirname(process.execPath) + path.delimiter + (env[key] || '');
  for (const [k, v] of Object.entries(conf.env || {})) env[k] = String(v).replace(/\{pgport\}/g, conf.pgport);
  if (conf.install && !fs.existsSync(path.join(appDir, '.installed'))) {
    say('Ставлю зависимости приложения (один раз)...');
    const r = spawnSync(conf.install, { cwd: appDir, env, shell: true, stdio: 'inherit' });
    if (r.status !== 0) fail(`не выполнилось "${conf.install}"`);
    fs.writeFileSync(path.join(appDir, '.installed'), '');
  }
  const log = fs.openSync(path.join(here, 'app.log'), 'a');
  const child = spawn(conf.start, { cwd: appDir, env, shell: true, detached: true, stdio: ['ignore', log, log], windowsHide: true });
  child.unref();
  fs.writeFileSync(stateFile, JSON.stringify({ appPid: child.pid, at: new Date().toISOString() }));
}

async function waitForApp() {
  say(`Жду, пока стенд ответит на ${conf.url} ...`);
  for (let i = 0; i < 90; i++) {
    try {
      await fetch(conf.url, { signal: AbortSignal.timeout(2000) });
      return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function openBrowser(url) {
  const [cmd, args] = win ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); } catch {}
}

(async () => {
  const mode = process.argv[2] || 'start';
  if (!win && process.getuid && process.getuid() === 0) fail('PostgreSQL не запускается от root: запустите от обычного пользователя');
  stop();
  if (mode === 'stop') return say('Стенд остановлен.');
  if (mode === 'reset') {
    say('Сбрасываю базу к исходной...');
    fs.rmSync(pgdata, { recursive: true, force: true });
  }
  if (conf.db) startPostgres();
  startApp();
  if (!(await waitForApp())) fail(`стенд запущен, но ${conf.url} не отвечает. Лог приложения: ${path.join(here, 'app.log')}`);
  openBrowser(conf.url);
  say(`\nСтенд работает: ${conf.url}`);
  say('Сбросить базу: запустите take-stand с параметром reset. Остановить: stop.');
})();
