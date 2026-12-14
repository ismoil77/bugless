#!/usr/bin/env node
// "Take the stand": pack the project's test stand with its ready test database into a bundle that the bugless server
// hands out, and the take-stand scripts that unpack and start it on a reviewer's computer.
//
//   node stand.js pack <project root> [--engine docker|podman]
//
// Input, written once per project in .bugless/stand/ (rules/stand.md):
//   stand.json     { "name": "shop", "url": "http://127.0.0.1:3000/" }  (url: where the app answers once started)
//   db/            ready test database: plain *.sql (pg_dump --inserts --no-owner --no-acl)
//   compose.yaml   containers (Docker/Podman): app + database, test values only; may `build:` from the sources
//   portable.json  no containers, no install, no reboot (Windows): portable Node.js + portable PostgreSQL + the app
// Either or both. Output: .bugless/stand/bundle/ with stand.json, and images.tar + files.tar and/or portable.tar.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const os = require('node:os');

const fail = (msg) => {
  console.error('bugless stand: ' + msg);
  process.exit(1);
};

// The compose file the reviewer gets: images instead of builds, mounts relative to the bundle, ports on 127.0.0.1 only
// (no firewall prompt on Windows, nothing exposed to the Wi-Fi). `config` is `compose config --format json` output.
function standCompose(config, standDir) {
  const out = JSON.parse(JSON.stringify(config));
  delete out.name;
  const problems = [];
  const mounts = new Set();
  for (const [name, svc] of Object.entries(out.services || {})) {
    if (svc.build) {
      if (!svc.image) problems.push(`service ${name} builds without "image:": give it a name like bugless-${name}`);
      delete svc.build;
    }
    for (const v of svc.volumes || []) {
      if (v.type !== 'bind') continue;
      const rel = path.relative(standDir, v.source);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        problems.push(`service ${name} mounts ${v.source}, outside .bugless/stand/: copy what it needs into .bugless/stand/`);
        continue;
      }
      const posix = rel.split(path.sep).join('/');
      v.source = './' + posix;
      mounts.add(posix.split('/')[0]);
    }
    for (const p of svc.ports || []) {
      if (typeof p === 'object' && (!p.host_ip || p.host_ip === '0.0.0.0')) p.host_ip = '127.0.0.1';
    }
    delete svc.env_file; // `config` already put its values into environment
  }
  return { compose: out, problems, mounts: [...mounts] };
}

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.error) fail(`${cmd} is not available: ${r.error.message}`);
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} failed:\n${(r.stderr || r.stdout || '').trim()}`);
  return r.stdout;
}

function readJson(file, what) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`cannot read ${what}: ${e.message}`);
  }
}

async function pack(root, engine) {
  const standDir = path.join(root, '.bugless', 'stand');
  const composeFile = path.join(standDir, 'compose.yaml');
  const portableFile = path.join(standDir, 'portable.json');
  const meta = readJson(path.join(standDir, 'stand.json'), '.bugless/stand/stand.json');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(meta.name || '')) fail('stand.json "name" must be lowercase latin letters, digits and "-"');
  if (!/^https?:\/\//.test(meta.url || '')) fail('stand.json "url" must be the app address, like http://127.0.0.1:3000/');
  const containers = fs.existsSync(composeFile);
  const portable = fs.existsSync(portableFile);
  if (!containers && !portable) fail('no .bugless/stand/compose.yaml or portable.json: write at least one (see rules/stand.md)');

  fs.writeFileSync(path.join(standDir, '.gitignore'), 'bundle/\n.cache/\n'); // images and downloads never reach git
  const bundle = path.join(standDir, 'bundle');
  fs.rmSync(bundle, { recursive: true, force: true });
  fs.mkdirSync(bundle, { recursive: true });
  const info = { name: meta.name, url: meta.url, containers, portable, made: new Date().toISOString() };
  if (containers) info.images = packContainers(standDir, composeFile, meta, bundle, engine);
  if (portable) info.portableConfig = await packPortable(root, standDir, readJson(portableFile, '.bugless/stand/portable.json'), bundle);
  fs.writeFileSync(path.join(bundle, 'stand.json'), JSON.stringify(info, null, 2));
  const mb = (f) => (fs.existsSync(path.join(bundle, f)) ? `${f} ${(fs.statSync(path.join(bundle, f)).size / 1048576).toFixed(1)} MB` : null);
  console.log(`bugless stand: ${bundle} (${['images.tar', 'files.tar', 'portable.tar'].map(mb).filter(Boolean).join(', ')})`);
}

function packContainers(standDir, composeFile, meta, bundle, engine) {
  if (!engine) engine = spawnSync('docker', ['version'], { stdio: 'ignore' }).status === 0 ? 'docker' : 'podman';
  const compose = [engine, 'compose', '-f', composeFile, '-p', 'bugless-' + meta.name];
  console.log(`bugless stand: building with ${engine}`);
  sh(compose[0], [...compose.slice(1), 'build'], { stdio: ['ignore', 'inherit', 'inherit'] });
  sh(compose[0], [...compose.slice(1), 'pull', '--ignore-buildable', '--quiet'], { stdio: ['ignore', 'inherit', 'inherit'] });
  const config = JSON.parse(sh(compose[0], [...compose.slice(1), 'config', '--format', 'json']));
  const { compose: out, problems, mounts } = standCompose(config, standDir);
  if (problems.length) fail(problems.join('\n'));
  const images = [...new Set(Object.values(out.services).map((s) => s.image).filter(Boolean))];
  fs.writeFileSync(path.join(standDir, 'compose.json'), JSON.stringify(out, null, 2));
  console.log('bugless stand: saving images ' + images.join(', '));
  sh(engine, ['save', '-o', path.join(bundle, 'images.tar'), ...images]);
  // files.tar: what the reviewer's compose needs next to it.
  sh('tar', ['-cf', path.join(bundle, 'files.tar'), '-C', standDir, 'compose.json', ...mounts]);
  fs.rmSync(path.join(standDir, 'compose.json'));
  const env = Object.entries(out.services).flatMap(([n, s]) => Object.keys(s.environment || {}).map((k) => `${n}.${k}`));
  if (!mounts.length) console.log('bugless stand: warning: nothing mounted from .bugless/stand/: the database will start empty unless the image has its data');
  if (env.length) console.log('bugless stand: environment going to reviewers (test values only!): ' + env.join(', '));
  return images;
}

// portable.json: { "app": "path from the project root (built, ready to run)", "start": "node server.js",
//   "install": "npm ci --omit=dev" (optional: run once on the reviewer's computer, for native modules),
//   "env": { "PORT": "3000", "DATABASE_URL": "postgres://postgres@127.0.0.1:{pgport}/shop" },
//   "db": { "name": "shop", "port": 54329, "postgres": 16 } (optional: no database), "node": 22 }
function checkPortable(cfg) {
  const problems = [];
  if (typeof cfg.app !== 'string' || !cfg.app) problems.push('"app": the folder to ship, from the project root');
  if (typeof cfg.start !== 'string' || !cfg.start.trim()) problems.push('"start": the command that runs the app, like "node server.js"');
  if (cfg.db) {
    if (!/^[a-z_][a-z0-9_]*$/.test(cfg.db.name || '')) problems.push('"db.name": lowercase latin letters, digits and _');
    if (cfg.db.port !== undefined && !(Number.isInteger(cfg.db.port) && cfg.db.port > 1024 && cfg.db.port < 65536)) problems.push('"db.port": a free port above 1024');
  }
  for (const [k, v] of Object.entries(cfg.env || {})) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) problems.push(`"env.${k}": not a variable name`);
    if (/["%^&|<>\r\n]/.test(String(v))) problems.push(`"env.${k}": no quotes, %, ^, &, |, <, > or line breaks (cmd.exe would break them)`);
  }
  if (/["%\r\n]/.test(cfg.start || '') || /["%\r\n]/.test(cfg.install || '')) problems.push('"start"/"install": no double quotes, % or line breaks');
  return problems;
}

// The cmd files of the portable stand: environment and the app's own window (stopped by its title).
function portableCmds(cfg) {
  const pgport = (cfg.db && cfg.db.port) || 54329;
  const env = Object.entries(cfg.env || {}).map(([k, v]) => `set "${k}=${String(v).replace(/\{pgport\}/g, pgport)}"`);
  const crlf = (lines) => lines.join('\r\n') + '\r\n';
  return {
    pgport,
    env: crlf(['@echo off', ...env]),
    run: crlf(['@echo off', 'cd /d "%~dp0app"', 'call "%~dp0env.cmd"', 'set "PATH=%~dp0node;%PATH%"', `${cfg.start} >> "%~dp0app.log" 2>&1`]),
    install: crlf(['@echo off', 'cd /d "%~dp0app"', 'call "%~dp0env.cmd"', 'set "PATH=%~dp0node;%PATH%"', cfg.install ? `call ${cfg.install}` : 'rem nothing to install']),
  };
}

async function download(url, file) {
  if (fs.existsSync(file)) return file;
  console.log('bugless stand: downloading ' + url);
  const r = await fetch(url);
  if (!r.ok) fail(`${url}: ${r.status}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.part', Buffer.from(await r.arrayBuffer()));
  fs.renameSync(file + '.part', file);
  return file;
}

function packPortable(root, standDir, cfg, bundle) {
  const problems = checkPortable(cfg);
  if (problems.length) fail('portable.json:\n' + problems.join('\n'));
  const appDir = path.resolve(root, cfg.app);
  if (!fs.existsSync(appDir)) fail(`portable.json "app": ${appDir} does not exist (build the app first)`);
  const cache = path.join(standDir, '.cache'); // downloads kept between packs
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'bugless-portable-'));
  const work = path.join(stage, 'portable');
  fs.mkdirSync(work);
  return (async () => {
    // Node.js: the official Windows zip, unpacked by the script (Windows tar reads zip).
    const major = String(cfg.node || process.versions.node.split('.')[0]);
    const index = await (await fetch('https://nodejs.org/dist/index.json')).json();
    const rel = index.find((v) => v.version.startsWith(`v${major}.`) && v.files.includes('win-x64-zip'));
    if (!rel) fail(`no Node.js ${major} for Windows on nodejs.org`);
    const nodeZip = await download(`https://nodejs.org/dist/${rel.version}/node-${rel.version}-win-x64.zip`, path.join(cache, `node-${rel.version}-win-x64.zip`));
    fs.copyFileSync(nodeZip, path.join(work, 'node.zip'));
    // PostgreSQL: Windows binaries without an installer (initdb, pg_ctl, postgres), from npm.
    let pgVersion = null;
    if (cfg.db) {
      const want = String(cfg.db.postgres || 16);
      const versions = JSON.parse(sh('npm', ['view', '@embedded-postgres/windows-x64', 'versions', '--json']));
      pgVersion = versions.filter((v) => v.startsWith(want + '.')).pop();
      if (!pgVersion) fail(`no portable PostgreSQL ${want} for Windows in @embedded-postgres/windows-x64`);
      const tgz = path.join(cache, `embedded-postgres-windows-x64-${pgVersion}.tgz`);
      if (!fs.existsSync(tgz)) sh('npm', ['pack', `@embedded-postgres/windows-x64@${pgVersion}`, '--pack-destination', cache, '--silent']);
      fs.copyFileSync(tgz, path.join(work, 'pg.tgz'));
      const dbDir = path.join(standDir, 'db');
      const dumps = fs.existsSync(dbDir) ? fs.readdirSync(dbDir).filter((f) => f.endsWith('.sql')).sort() : [];
      if (!dumps.length) console.log('bugless stand: warning: no .bugless/stand/db/*.sql: the portable database starts empty');
      for (const f of fs.existsSync(dbDir) ? fs.readdirSync(dbDir).filter((f) => !f.endsWith('.sql')) : []) console.log(`bugless stand: warning: db/${f} is skipped in the portable stand (plain .sql only)`);
      fs.mkdirSync(path.join(work, 'db'));
      for (const f of dumps) {
        const text = fs.readFileSync(path.join(dbDir, f), 'utf8');
        if (/^COPY .* FROM stdin;$/m.test(text)) fail(`db/${f} uses COPY: dump again with pg_dump --inserts --no-owner --no-acl`);
        fs.copyFileSync(path.join(dbDir, f), path.join(work, 'db', f));
      }
      fs.copyFileSync(path.join(__dirname, 'seed.js'), path.join(work, 'seed.js'));
      // node-postgres loads the dump on the reviewer's side (pure JavaScript, so it runs on Windows as packed here).
      sh('npm', ['install', '--prefix', path.join(work, 'tools'), '--no-save', '--no-package-lock', '--no-audit', '--no-fund', '--silent', 'pg@8']);
    }
    // The app: copied as is; with "install", its node_modules are made on the reviewer's computer instead.
    fs.cpSync(appDir, path.join(work, 'app'), { recursive: true, filter: (src) => {
      const base = path.basename(src);
      return base !== '.git' && base !== '.bugless' && !(cfg.install && base === 'node_modules' && path.dirname(src) === appDir);
    } });
    const cmds = portableCmds(cfg);
    fs.writeFileSync(path.join(work, 'env.cmd'), cmds.env);
    fs.writeFileSync(path.join(work, 'run-app.cmd'), cmds.run);
    fs.writeFileSync(path.join(work, 'install.cmd'), cmds.install);
    const conf = { node: rel.version, postgres: pgVersion, db: cfg.db ? cfg.db.name : null, pgport: cmds.pgport, install: !!cfg.install };
    fs.writeFileSync(path.join(work, 'portable.json'), JSON.stringify(conf, null, 2));
    sh('tar', ['-cf', path.join(bundle, 'portable.tar'), '-C', stage, 'portable']);
    fs.rmSync(stage, { recursive: true, force: true });
    if (Object.keys(cfg.env || {}).length) console.log('bugless stand: environment going to reviewers (test values only!): ' + Object.keys(cfg.env).join(', '));
    return conf;
  })();
}

const quoteCmd = (s) => String(s).replace(/[%^&|<>"]/g, '');

// The Windows script. Containers when Docker or Podman already run; otherwise the portable stand (nothing installed,
// no admin rights, no reboot); only with neither it offers to install Podman (WSL may then ask for a reboot).
// `take-stand.cmd reset` starts again with a fresh database; `take-stand.cmd stop` stops it; `portable` forces it.
function windowsScript({ base, token, name, url, containers = true, portable = false }) {
  const lines = String.raw`@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
set "BASE=${quoteCmd(base)}"
set "TOKEN=${quoteCmd(token)}"
set "NAME=${quoteCmd(name)}"
set "APP=${quoteCmd(url)}"
set "HAS_CONTAINERS=${containers ? 1 : 0}"
set "HAS_PORTABLE=${portable ? 1 : 0}"
set "DIR=%USERPROFILE%\bugless-stand\%NAME%"
title bugless: стенд %NAME%
if not exist "%DIR%" mkdir "%DIR%"
cd /d "%DIR%" || goto :fail

if /i "%~1"=="portable" goto :portable
if exist "%DIR%\portable\portable.json" if "%HAS_PORTABLE%"=="1" if not exist "%DIR%\compose.json" goto :portable
set "CE="
if "%HAS_CONTAINERS%"=="1" (
  where docker >nul 2>nul && docker info >nul 2>nul && set "CE=docker"
  if not defined CE where podman >nul 2>nul && podman info >nul 2>nul && set "CE=podman"
)
if defined CE goto :containers
if "%HAS_PORTABLE%"=="1" goto :portable
where docker >nul 2>nul && goto :dockerdown
where podman >nul 2>nul && goto :podmanstart
goto :install

:dockerdown
echo Docker установлен, но не запущен. Запустите Docker Desktop и снова откройте этот файл.
pause
exit /b 1

:podmanstart
podman machine inspect >nul 2>nul || podman machine init || goto :fail
podman machine start || goto :fail
set "CE=podman"
goto :containers

:install
echo Для стенда нужен Podman (бесплатный). Сейчас поставлю его через winget.
echo Windows спросит разрешение: нажмите «Да».
winget install -e --id RedHat.Podman --accept-source-agreements --accept-package-agreements
winget install -e --id Docker.DockerCompose --accept-source-agreements --accept-package-agreements
echo.
echo Готово. Закройте это окно и снова откройте take-stand.cmd.
echo Если WSL ещё не включён, Podman включит его, и Windows может попросить перезагрузку.
pause
exit /b 0

:containers
if /i "%~1"=="stop" goto :cstop
if /i "%~1"=="reset" goto :creset
echo Скачиваю стенд с %BASE% ...
curl.exe -fSL --retry 3 -H "X-Bugless-Token: %TOKEN%" -o files.tar "%BASE%/stand/files.tar" || goto :fail
curl.exe -fSL --retry 3 -H "X-Bugless-Token: %TOKEN%" -o images.tar "%BASE%/stand/images.tar" || goto :fail
tar -xf files.tar || goto :fail
echo Загружаю образы...
%CE% load -i images.tar || goto :fail
goto :cup
:creset
echo Сбрасываю базу к исходной...
%CE% compose -p bugless-%NAME% -f compose.json down -v
:cup
%CE% compose -p bugless-%NAME% -f compose.json up -d || goto :fail
goto :wait
:cstop
%CE% compose -p bugless-%NAME% -f compose.json down
echo Стенд остановлен.
pause
exit /b 0

:portable
set "P=%DIR%\portable"
if /i "%~1"=="stop" goto :pstop
if /i "%~1"=="reset" goto :preset
call :pstopquiet
echo Скачиваю переносной стенд с %BASE% ...
curl.exe -fSL --retry 3 -H "X-Bugless-Token: %TOKEN%" -o portable.tar "%BASE%/stand/portable.tar" || goto :fail
if exist "%P%\app" rmdir /s /q "%P%\app"
tar -xf portable.tar || goto :fail
cd /d "%P%" || goto :fail
if not exist node\node.exe (
  tar -xf node.zip || goto :fail
  for /d %%d in (node-v*-win-x64) do ren "%%d" node
)
if exist pg.tgz if not exist package\native\bin\postgres.exe tar -xzf pg.tgz || goto :fail
if not exist app\.installed (
  call install.cmd || goto :fail
  echo.>app\.installed
)
goto :pdb
:preset
call :pstopquiet
if exist "%P%\pgdata" rmdir /s /q "%P%\pgdata"
:pdb
cd /d "%P%" || goto :fail
for /f "usebackq tokens=1,2 delims=:, " %%a in ("portable.json") do (
  if "%%~a"=="pgport" set "PGPORT=%%~b"
  if "%%~a"=="db" set "PGDB=%%~b"
)
if exist package\native\bin\postgres.exe (
  set "PGBIN=%P%\package\native\bin"
  if not exist pgdata\PG_VERSION (
    "!PGBIN!\initdb.exe" -D pgdata -U postgres -A trust -E UTF8 >initdb.log 2>&1 || (type initdb.log & goto :fail)
    set "SEED=1"
  )
  "!PGBIN!\pg_ctl.exe" -D pgdata -l pg.log -o "-p !PGPORT! -c listen_addresses=127.0.0.1" -w start >nul || (type pg.log & goto :fail)
  if defined SEED (
    set "FILES="
    for %%f in (db\*.sql) do set "FILES=!FILES! "%%f""
    node\node.exe seed.js !PGPORT! !PGDB! !FILES! || goto :fail
  )
)
start "bugless-%NAME%" /min "%P%\run-app.cmd"
goto :wait
:pstop
call :pstopquiet
echo Стенд остановлен.
pause
exit /b 0
:pstopquiet
taskkill /fi "WINDOWTITLE eq bugless-%NAME%*" /t /f >nul 2>nul
if exist "%DIR%\portable\pgdata\postmaster.pid" "%DIR%\portable\package\native\bin\pg_ctl.exe" -D "%DIR%\portable\pgdata" -m fast -w stop >nul 2>nul
cd /d "%DIR%"
exit /b 0

:wait
echo Жду, пока стенд ответит на %APP% ...
for /l %%i in (1,1,90) do (
  curl.exe -s -o nul "%APP%" && goto :open
  timeout /t 2 /nobreak >nul
)
echo Стенд запущен, но %APP% пока не отвечает. Логи: %DIR%\portable\app.log или "compose logs".
pause
exit /b 1

:open
start "" "%APP%"
echo.
echo Стенд работает: %APP%
echo Сбросить базу:  "%~f0" reset
echo Остановить:     "%~f0" stop
pause
exit /b 0

:fail
echo.
echo Не получилось. Сообщение выше, его можно скопировать разработчику.
pause
exit /b 1
`;
  return lines.replace(/\r?\n/g, '\r\n'); // cmd.exe misreads labels in a file with bare LF endings
}

const quoteSh = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";

function unixScript({ base, token, name, url, containers = true }) {
  if (!containers) return `#!/bin/sh\necho "Стенд ${name} собран только как переносной для Windows (take-stand.cmd). Для macOS и Linux нужен compose.yaml в .bugless/stand/."\nexit 1\n`;
  return `#!/bin/sh
# bugless: take the stand "${name}" onto this computer. ./take-stand.sh [reset|stop]
set -e
BASE=${quoteSh(base)}
TOKEN=${quoteSh(token)}
NAME=${quoteSh(name)}
APP=${quoteSh(url)}
DIR="$HOME/bugless-stand/$NAME"
if docker info >/dev/null 2>&1; then CE=docker
elif command -v podman >/dev/null 2>&1; then CE=podman
else
  echo "Нужен Docker или Podman. macOS: brew install podman docker-compose && podman machine init && podman machine start"
  echo "Linux: поставьте docker или podman из пакетов дистрибутива."
  exit 1
fi
if [ "$CE" = podman ] && [ "$(uname)" = Darwin ]; then podman machine inspect >/dev/null 2>&1 || podman machine init; podman machine start >/dev/null 2>&1 || true; fi
mkdir -p "$DIR" && cd "$DIR"
P="bugless-$NAME"
case "\${1:-}" in
  stop) $CE compose -p "$P" -f compose.json down; echo "Стенд остановлен."; exit 0 ;;
  reset) echo "Сбрасываю базу к исходной..."; $CE compose -p "$P" -f compose.json down -v ;;
  *)
    echo "Скачиваю стенд с $BASE ..."
    curl -fSL --retry 3 -H "X-Bugless-Token: $TOKEN" -o files.tar "$BASE/stand/files.tar"
    curl -fSL --retry 3 -H "X-Bugless-Token: $TOKEN" -o images.tar "$BASE/stand/images.tar"
    tar -xf files.tar
    $CE load -i images.tar ;;
esac
$CE compose -p "$P" -f compose.json up -d
i=0
until curl -s -o /dev/null "$APP"; do
  i=$((i+1)); [ $i -gt 90 ] && { echo "Стенд запущен, но $APP не отвечает: $CE compose -p $P -f $DIR/compose.json logs"; exit 1; }
  sleep 2
done
echo "Стенд работает: $APP"
(command -v open >/dev/null && open "$APP") || (command -v xdg-open >/dev/null && xdg-open "$APP") || true
echo "Сбросить базу: $0 reset    Остановить: $0 stop"
`;
}

module.exports = { standCompose, checkPortable, portableCmds, windowsScript, unixScript };

if (require.main === module) {
  const [cmd, root] = process.argv.slice(2);
  const i = process.argv.indexOf('--engine');
  if (cmd !== 'pack' || !root) fail('usage: node stand.js pack <project root> [--engine docker|podman]');
  pack(path.resolve(root), i > 0 ? process.argv[i + 1] : null).catch((e) => fail(e.message));
}
