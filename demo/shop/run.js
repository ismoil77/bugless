#!/usr/bin/env node
// Try the shared run with the demo shop:
//   node demo/shop/run.js          the shop + the review page shared on your Wi-Fi (links with a token)
//   node demo/shop/run.js stand    pack the stand again first (it packs itself when missing or packed by an older bugless)
//   add --session <id>             answers on the page come from a copy of that Claude Code session
//   add --fresh                    start the review over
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

// The stand must be ready to take: pack it when asked, when it was never packed, or when an older bugless packed it
// (its take-stand.cmd would download a file that is not there).
function standReady() {
  const bundle = path.join(root, '.bugless', 'stand', 'bundle');
  try {
    const info = JSON.parse(fs.readFileSync(path.join(bundle, 'stand.json'), 'utf8'));
    return (info.platforms || []).some((p) => fs.existsSync(path.join(bundle, `portable-${p}.tar`)));
  } catch { return false; }
}
if (process.argv.includes('stand') || !standReady()) {
  console.log('Packing the stand once (Node.js and PostgreSQL for Windows and this system, the app, the test database): a couple of minutes...');
  // Containers when Docker or Podman answers; the portable stand (Windows + this computer's system) always.
  const r = spawnSync(process.execPath, [path.join(bugless, 'stand.js'), 'pack', root], { stdio: 'inherit' });
  if (r.status !== 0) console.error('The stand did not pack (see above). The review still starts; "Стенд" on the page can pack it again.');
}

// --session <id>: answers come from a copy of that Claude Code session (it knows your talk about the feature).
// Started from a Claude Code session itself, that session is used.
const sessionAt = process.argv.indexOf('--session');
const session = (sessionAt > 0 && process.argv[sessionAt + 1]) || process.env.CLAUDE_CODE_SESSION_ID || null;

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
  ...(hasClaude ? ['--claude'] : []), ...(hasClaude && session ? ['--session', session] : []), ...process.argv.filter((a) => a === '--no-open')]);
console.log(`
  Your page:        http://127.0.0.1:4800/   (opens by itself)
  The shop itself:  http://127.0.0.1:3100/
  Second reviewer:  press "Поделиться" on the page. Same Wi-Fi: copy the link above ("share lan").
                    Elsewhere: "Через интернет (HTTPS)" gives an https link.
  Ask Claude:       ${!hasClaude ? 'off: install Claude Code (claude) and sign in, then start again' : session ? `on: answered by a copy of Claude Code session ${session}` : 'on: answered by `claude -p` on this computer (add --session <id> to answer from your Claude Code session)'}
  Stand:            "Стенд" on the page: take-stand.cmd (Windows) / take-stand.sh, ready to run
  Ctrl+C stops everything.
`);
page.on('exit', () => {
  console.log(`\nresults: ${runDir}/results.json and ${runDir}/reviews/`);
  kids.forEach((k) => k.kill());
});
// Ctrl+C, a closed terminal or kill: the shop and the page go with it, never left running on their ports.
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { kids.forEach((k) => k.kill()); process.exit(0); });
