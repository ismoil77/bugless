#!/usr/bin/env node
// Try the shared run with the demo shop:
//   node demo/shop/run.js          the shop + the review page shared on your Wi-Fi (links with a token)
//   node demo/shop/run.js stand    pack the stand first (portable for Windows, containers if Docker or Podman works),
//                                  then the same as above: the page shows "Take the stand"
//   add --fresh to start the review over
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const runDir = path.join(root, '.bugless', 'threads', 'demo-shop');
const bugless = path.join(root, '..', '..', 'skills', 'bugless');

if (process.argv.includes('--fresh')) fs.rmSync(runDir, { recursive: true, force: true });
if (!fs.existsSync(path.join(runDir, 'steps.json'))) {
  fs.mkdirSync(runDir, { recursive: true });
  fs.copyFileSync(path.join(root, 'steps.json'), path.join(runDir, 'steps.json'));
}

if (process.argv.includes('stand')) {
  // Containers only when an engine answers; otherwise just the portable Windows stand.
  const engine = ['docker', 'podman'].find((e) => spawnSync(e, ['info'], { stdio: 'ignore' }).status === 0);
  const compose = path.join(root, '.bugless', 'stand', 'compose.yaml');
  const off = compose + '.off';
  if (!engine && fs.existsSync(compose)) fs.renameSync(compose, off);
  try {
    const r = spawnSync(process.execPath, [path.join(bugless, 'stand.js'), 'pack', root, ...(engine ? ['--engine', engine] : [])], { stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status || 1);
  } finally {
    if (fs.existsSync(off)) fs.renameSync(off, compose);
  }
  if (!engine) console.log('(no Docker or Podman here: packed only the portable stand for Windows)');
}

const kids = [];
const start = (args) => {
  const p = spawn(process.execPath, args, { stdio: 'inherit' });
  kids.push(p);
  return p;
};
start([path.join(root, 'app', 'app.js')]);
const page = start([path.join(bugless, 'server.js'), runDir, '--share', 'lan', '--app', 'http://127.0.0.1:3100', '--port', '4800', '--app-port', '4801',
  ...process.argv.filter((a) => a === '--no-open')]);
console.log('\nGive the "share lan" link to the second person (same Wi-Fi). Your own page: http://127.0.0.1:4800/');
console.log('Ctrl+C stops everything.\n');
page.on('exit', () => {
  console.log(`\nresults: ${runDir}/results.json and ${runDir}/reviews/`);
  kids.forEach((k) => k.kill());
});
process.on('SIGINT', () => { kids.forEach((k) => k.kill()); process.exit(0); });
