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
//   portable.json  no containers, no install, no reboot (Windows, Linux, macOS): portable Node.js + PostgreSQL + the app
// Either or both. Output: .bugless/stand/bundle/ with stand.json, and images.tar + files.tar and/or portable-<platform>.tar.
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
  const portable = fs.existsSync(portableFile);
  let containers = fs.existsSync(composeFile);
  if (containers && !engine) engine = ['docker', 'podman'].find((e) => spawnSync(e, ['info'], { stdio: 'ignore' }).status === 0);
  if (containers && !engine) {
    if (!portable) fail('compose.yaml needs Docker or Podman running on this computer to build the images');
    console.log('bugless stand: no Docker or Podman here: packing only the portable stand');
    containers = false;
  }
  if (!containers && !portable) fail('no .bugless/stand/compose.yaml or portable.json: write at least one (see rules/stand.md)');

  fs.writeFileSync(path.join(standDir, '.gitignore'), 'bundle/\n.cache/\n'); // images and downloads never reach git
  const bundle = path.join(standDir, 'bundle');
  fs.rmSync(bundle, { recursive: true, force: true });
  fs.mkdirSync(bundle, { recursive: true });
  const info = { name: meta.name, url: meta.url, containers, portable, made: new Date().toISOString() };
  if (containers) info.images = packContainers(standDir, composeFile, meta, bundle, engine);
  if (portable) {
    const cfg = { ...readJson(portableFile, '.bugless/stand/portable.json'), name: meta.name, url: meta.url };
    Object.assign(info, await packPortable(root, standDir, cfg, bundle));
  }
  fs.writeFileSync(path.join(bundle, 'stand.json'), JSON.stringify(info, null, 2));
  const mb = (f) => (fs.existsSync(path.join(bundle, f)) ? `${f} ${(fs.statSync(path.join(bundle, f)).size / 1048576).toFixed(1)} MB` : null);
  console.log(`bugless stand: ${bundle} (${['images.tar', 'files.tar', ...(info.platforms || []).map((p) => `portable-${p}.tar`)].map(mb).filter(Boolean).join(', ')})`);
}

function packContainers(standDir, composeFile, meta, bundle, engine) {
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
//   "db": { "name": "shop", "port": 54329, "postgres": 16 } (optional: no database), "node": 22,
//   "platforms": ["win-x64", "linux-x64"] (default: Windows and the computer that packs) }
// One portable-<platform>.tar per platform: Node.js, PostgreSQL (embedded-postgres from npm), the app, the dump,
// and stand-run.js, which starts it all with no install, no admin rights and no reboot.
const PLATFORMS = {
  'win-x64': { node: 'win-x64-zip', file: (v) => `node-${v}-win-x64.zip`, pg: 'windows-x64' },
  'linux-x64': { node: 'linux-x64', file: (v) => `node-${v}-linux-x64.tar.gz`, pg: 'linux-x64' },
  'linux-arm64': { node: 'linux-arm64', file: (v) => `node-${v}-linux-arm64.tar.gz`, pg: 'linux-arm64' },
  'darwin-arm64': { node: 'osx-arm64-tar', file: (v) => `node-${v}-darwin-arm64.tar.gz`, pg: 'darwin-arm64' },
  'darwin-x64': { node: 'osx-x64-tar', file: (v) => `node-${v}-darwin-x64.tar.gz`, pg: 'darwin-x64' },
};
const hostPlatform = () => `${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`;

function checkPortable(cfg) {
  const problems = [];
  if (typeof cfg.app !== 'string' || !cfg.app) problems.push('"app": the folder to ship, from the project root');
  if (typeof cfg.start !== 'string' || !cfg.start.trim()) problems.push('"start": the command that runs the app, like "node server.js"');
  if (cfg.db) {
    if (!/^[a-z_][a-z0-9_]*$/.test(cfg.db.name || '')) problems.push('"db.name": lowercase latin letters, digits and _');
    if (cfg.db.port !== undefined && !(Number.isInteger(cfg.db.port) && cfg.db.port > 1024 && cfg.db.port < 65536)) problems.push('"db.port": a free port above 1024');
  }
  for (const k of Object.keys(cfg.env || {})) if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) problems.push(`"env.${k}": not a variable name`);
  for (const p of cfg.platforms || []) if (!PLATFORMS[p]) problems.push(`"platforms": ${p} is not one of ${Object.keys(PLATFORMS).join(', ')}`);
  return problems;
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

async function packPortable(root, standDir, cfg, bundle) {
  const problems = checkPortable(cfg);
  if (problems.length) fail('portable.json:\n' + problems.join('\n'));
  const appDir = path.resolve(root, cfg.app);
  if (!fs.existsSync(appDir)) fail(`portable.json "app": ${appDir} does not exist (build the app first)`);
  const platforms = cfg.platforms || [...new Set(['win-x64', hostPlatform()])].filter((p) => PLATFORMS[p]);
  const cache = path.join(standDir, '.cache'); // downloads kept between packs
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'bugless-portable-'));
  const common = path.join(stage, 'common');
  fs.mkdirSync(common);

  // What every platform gets: the app, the dump, the loader and the starter.
  const pgport = (cfg.db && cfg.db.port) || 54329;
  let dumps = [];
  if (cfg.db) {
    const dbDir = path.join(standDir, 'db');
    dumps = fs.existsSync(dbDir) ? fs.readdirSync(dbDir).filter((f) => f.endsWith('.sql')).sort() : [];
    if (!dumps.length) console.log('bugless stand: warning: no .bugless/stand/db/*.sql: the portable database starts empty');
    for (const f of fs.existsSync(dbDir) ? fs.readdirSync(dbDir).filter((f) => !f.endsWith('.sql')) : []) console.log(`bugless stand: warning: db/${f} is skipped in the portable stand (plain .sql only)`);
    fs.mkdirSync(path.join(common, 'db'));
    for (const f of dumps) {
      const text = fs.readFileSync(path.join(dbDir, f), 'utf8');
      if (/^COPY .* FROM stdin;$/m.test(text)) fail(`db/${f} uses COPY: dump again with pg_dump --inserts --no-owner --no-acl`);
      fs.copyFileSync(path.join(dbDir, f), path.join(common, 'db', f));
    }
    fs.copyFileSync(path.join(__dirname, 'seed.js'), path.join(common, 'seed.js'));
    // node-postgres loads the dump on the reviewer's side (pure JavaScript: the same files on every platform).
    sh('npm', ['install', '--prefix', path.join(common, 'tools'), '--no-save', '--no-package-lock', '--no-audit', '--no-fund', '--silent', 'pg@8'], { shell: process.platform === 'win32' });
  }
  fs.copyFileSync(path.join(__dirname, 'stand-run.js'), path.join(common, 'stand-run.js'));
  // The app: copied as is; with "install", its node_modules are made on the reviewer's computer instead.
  fs.cpSync(appDir, path.join(common, 'app'), { recursive: true, filter: (src) => {
    const base = path.basename(src);
    return base !== '.git' && base !== '.bugless' && !(cfg.install && base === 'node_modules' && path.dirname(src) === appDir);
  } });

  const major = String(cfg.node || process.versions.node.split('.')[0]);
  const index = await (await fetch('https://nodejs.org/dist/index.json')).json();
  const out = { platforms: [], node: null, postgres: null };
  for (const plat of platforms) {
    const P = PLATFORMS[plat];
    const rel = index.find((v) => v.version.startsWith(`v${major}.`) && v.files.includes(P.node));
    if (!rel) fail(`no Node.js ${major} for ${plat} on nodejs.org`);
    const work = path.join(stage, plat, 'portable');
    fs.mkdirSync(work, { recursive: true });
    fs.cpSync(common, work, { recursive: true });
    const nodeFile = await download(`https://nodejs.org/dist/${rel.version}/${P.file(rel.version)}`, path.join(cache, P.file(rel.version)));
    fs.copyFileSync(nodeFile, path.join(work, plat.startsWith('win') ? 'node.zip' : 'node.tar.gz'));
    if (cfg.db) {
      const pkg = `@embedded-postgres/${P.pg}`;
      const want = String(cfg.db.postgres || 16);
      const versions = JSON.parse(sh('npm', ['view', pkg, 'versions', '--json'], { shell: process.platform === 'win32' }));
      const version = versions.filter((v) => v.startsWith(want + '.')).pop();
      if (!version) fail(`no portable PostgreSQL ${want} in ${pkg}`);
      const tgz = path.join(cache, `embedded-postgres-${P.pg}-${version}.tgz`);
      if (!fs.existsSync(tgz)) sh('npm', ['pack', `${pkg}@${version}`, '--pack-destination', cache, '--silent'], { shell: process.platform === 'win32' });
      fs.copyFileSync(tgz, path.join(work, 'pg.tgz'));
      out.postgres = version;
    }
    const conf = { name: cfg.name, url: cfg.url, start: cfg.start, install: cfg.install || null, env: cfg.env || {}, db: cfg.db ? cfg.db.name : null, pgport, node: rel.version, postgres: out.postgres, platform: plat };
    fs.writeFileSync(path.join(work, 'portable.json'), JSON.stringify(conf, null, 2));
    sh('tar', ['-cf', path.join(bundle, `portable-${plat}.tar`), '-C', path.join(stage, plat), 'portable']);
    out.platforms.push(plat);
    out.node = rel.version;
  }
  fs.rmSync(stage, { recursive: true, force: true });
  if (Object.keys(cfg.env || {}).length) console.log('bugless stand: environment going to reviewers (test values only!): ' + Object.keys(cfg.env).join(', '));
  return out;
}

const quoteCmd = (s) => String(s).replace(/[%^&|<>"]/g, '');

// The Windows script. Containers when Docker or Podman already run; otherwise the portable stand (nothing installed,
// no admin rights, no reboot); only with neither it offers to install Podman (WSL may then ask for a reboot).
// `take-stand.cmd reset` starts again with a fresh database; `take-stand.cmd stop` stops it; `portable` forces it.
function windowsScript({ base, token, name, url, containers = true, portable = [] }) {
  if (portable === true) portable = ['win-x64'];
  const lines = String.raw`@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
set "BASE=${quoteCmd(base)}"
set "TOKEN=${quoteCmd(token)}"
set "NAME=${quoteCmd(name)}"
set "APP=${quoteCmd(url)}"
set "HAS_CONTAINERS=${containers ? 1 : 0}"
set "HAS_PORTABLE=${portable.includes('win-x64') ? 1 : 0}"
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
rem The portable stand: Node.js and PostgreSQL from the bundle, started by stand-run.js. No install, no admin, no reboot.
set "P=%DIR%\portable"
if /i "%~1"=="stop" goto :prun
if /i "%~1"=="reset" goto :prun
if exist "%P%\stand-run.js" if exist "%P%\node\node.exe" "%P%\node\node.exe" "%P%\stand-run.js" stop >nul 2>nul
echo Скачиваю переносной стенд с %BASE% ...
curl.exe -fSL --retry 3 -H "X-Bugless-Token: %TOKEN%" -o portable.tar "%BASE%/stand/portable-win-x64.tar" || goto :fail
if exist "%P%\app" rmdir /s /q "%P%\app"
tar -xf portable.tar || goto :fail
cd /d "%P%" || goto :fail
if not exist node\node.exe (
  echo Распаковываю Node.js...
  tar -xf node.zip || goto :fail
  for /d %%d in (node-v*-win-x64) do ren "%%d" node
)
:prun
if not exist "%P%\node\node.exe" (
  echo Стенд ещё не скачан: запустите take-stand.cmd без параметров.
  pause
  exit /b 1
)
cd /d "%P%"
"%P%\node\node.exe" "%P%\stand-run.js" %1 || goto :fail
echo.
echo Сбросить базу:  "%~f0" reset
echo Остановить:     "%~f0" stop
pause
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

// macOS and Linux: containers when Docker or Podman answer; otherwise the portable stand for this platform, if packed.
function unixScript({ base, token, name, url, containers = true, portable = [] }) {
  if (portable === true) portable = ['win-x64'];
  const unix = portable.filter((p) => !p.startsWith('win'));
  return `#!/bin/sh
# bugless: take the stand "${name}" onto this computer. sh take-stand.sh [reset|stop|portable]
set -e
BASE=${quoteSh(base)}
TOKEN=${quoteSh(token)}
NAME=${quoteSh(name)}
APP=${quoteSh(url)}
HAS_CONTAINERS=${containers ? 1 : 0}
PORTABLE=${quoteSh(unix.join(' '))}
DIR="$HOME/bugless-stand/$NAME"
mkdir -p "$DIR" && cd "$DIR"
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) PLAT=linux-x64 ;; Linux-aarch64|Linux-arm64) PLAT=linux-arm64 ;;
  Darwin-arm64) PLAT=darwin-arm64 ;; Darwin-x86_64) PLAT=darwin-x64 ;; *) PLAT=other ;;
esac
CE=
if [ "$HAS_CONTAINERS" = 1 ] && [ "\${1:-}" != portable ]; then
  if docker info >/dev/null 2>&1; then CE=docker
  elif command -v podman >/dev/null 2>&1 && podman info >/dev/null 2>&1; then CE=podman; fi
fi
[ -f "$DIR/portable/stand-run.js" ] && [ ! -f "$DIR/compose.json" ] && CE=

if [ -z "$CE" ]; then
  case " $PORTABLE " in *" $PLAT "*) ;; *)
    if [ "$HAS_CONTAINERS" = 1 ]; then
      echo "Нужен Docker или Podman. macOS: brew install podman docker-compose && podman machine init && podman machine start"
      echo "Linux: поставьте docker или podman из пакетов дистрибутива."
    else
      echo "Стенд $NAME собран без $PLAT. Попросите разработчика добавить \\"$PLAT\\" в platforms в .bugless/stand/portable.json."
    fi
    exit 1 ;;
  esac
  P="$DIR/portable"
  if [ "\${1:-}" != stop ] && [ "\${1:-}" != reset ]; then
    [ -x "$P/node/bin/node" ] && "$P/node/bin/node" "$P/stand-run.js" stop >/dev/null 2>&1 || true
    echo "Скачиваю переносной стенд с $BASE ..."
    curl -fSL --retry 3 -H "X-Bugless-Token: $TOKEN" -o portable.tar "$BASE/stand/portable-$PLAT.tar"
    rm -rf "$P/app"
    tar -xf portable.tar
    if [ ! -x "$P/node/bin/node" ]; then
      echo "Распаковываю Node.js..."
      (cd "$P" && tar -xzf node.tar.gz && mv node-v*-* node)
    fi
  fi
  [ -x "$P/node/bin/node" ] || { echo "Стенд ещё не скачан: запустите sh take-stand.sh без параметров."; exit 1; }
  arg=\${1:-start}; [ "$arg" = portable ] && arg=start
  exec "$P/node/bin/node" "$P/stand-run.js" "$arg"
fi

if [ "$CE" = podman ] && [ "$(uname)" = Darwin ]; then podman machine inspect >/dev/null 2>&1 || podman machine init; podman machine start >/dev/null 2>&1 || true; fi
PR="bugless-$NAME"
case "\${1:-}" in
  stop) $CE compose -p "$PR" -f compose.json down; echo "Стенд остановлен."; exit 0 ;;
  reset) echo "Сбрасываю базу к исходной..."; $CE compose -p "$PR" -f compose.json down -v ;;
  *)
    echo "Скачиваю стенд с $BASE ..."
    curl -fSL --retry 3 -H "X-Bugless-Token: $TOKEN" -o files.tar "$BASE/stand/files.tar"
    curl -fSL --retry 3 -H "X-Bugless-Token: $TOKEN" -o images.tar "$BASE/stand/images.tar"
    tar -xf files.tar
    $CE load -i images.tar ;;
esac
$CE compose -p "$PR" -f compose.json up -d
i=0
until curl -s -o /dev/null "$APP"; do
  i=$((i+1)); [ $i -gt 90 ] && { echo "Стенд запущен, но $APP не отвечает: $CE compose -p $PR -f $DIR/compose.json logs"; exit 1; }
  sleep 2
done
echo "Стенд работает: $APP"
(command -v open >/dev/null && open "$APP") || (command -v xdg-open >/dev/null && xdg-open "$APP") || true
echo "Сбросить базу: sh $0 reset    Остановить: sh $0 stop"
`;
}

module.exports = { standCompose, checkPortable, windowsScript, unixScript, PLATFORMS };

if (require.main === module) {
  const [cmd, root] = process.argv.slice(2);
  const i = process.argv.indexOf('--engine');
  if (cmd !== 'pack' || !root) fail('usage: node stand.js pack <project root> [--engine docker|podman]');
  pack(path.resolve(root), i > 0 ? process.argv[i + 1] : null).catch((e) => fail(e.message));
}
