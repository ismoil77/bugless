#!/usr/bin/env node
// Try the shared run with the demo shop:
//   node demo/shop/run.js          the shop + the review page shared on your Wi-Fi (links with a token)
//   node demo/shop/run.js stand    pack the stand first (portable for Windows and this system, containers if Docker or
//                                  Podman works), then the same as above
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
  // Containers when Docker or Podman answers; the portable stand (Windows + this computer's system) always.
  const r = spawnSync(process.execPath, [path.join(bugless, 'stand.js'), 'pack', root], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}

// Questions from the page get answers from Claude Code itself (claude -p) when it is installed and signed in.
const hasClaude = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['claude'], { stdio: 'ignore' }).status === 0;
const kids = [];
const start = (args) => {
  const p = spawn(process.execPath, args, { stdio: 'inherit' });
  kids.push(p);
  return p;
};
// The shop: reuse it if it already answers (an earlier run left it on), otherwise start it.
(async () => {
  const up = await fetch('http://127.0.0.1:3100/', { signal: AbortSignal.timeout(1000) }).then(() => true, () => false);
  if (up) console.log('(the shop already answers on 3100: using it)');
  else start([path.join(root, 'app', 'app.js')]);
})();
const page = start([path.join(bugless, 'server.js'), runDir, '--share', 'lan', '--app', 'http://127.0.0.1:3100', '--port', '4800', '--app-port', '4801',
  ...(hasClaude ? ['--claude'] : []), ...process.argv.filter((a) => a === '--no-open')]);
console.log(`
  Your page:        http://127.0.0.1:4800/   (opens by itself)
  The shop itself:  http://127.0.0.1:3100/
  Second reviewer:  press "Поделиться" on the page. Same Wi-Fi: copy the link above ("share lan").
                    Elsewhere: "Через интернет (HTTPS)" gives an https link.
  Ask Claude:       ${hasClaude ? 'on: questions on the page are answered by `claude -p` from this computer' : 'off: install Claude Code (claude) and sign in, then start again'}
  Stand:            "Стенд" on the page (node demo/shop/run.js stand packs it first)
  Ctrl+C stops everything.
`);
page.on('exit', () => {
  console.log(`\nresults: ${runDir}/results.json and ${runDir}/reviews/`);
  kids.forEach((k) => k.kill());
});
process.on('SIGINT', () => { kids.forEach((k) => k.kill()); process.exit(0); });
