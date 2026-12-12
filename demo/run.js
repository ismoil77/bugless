#!/usr/bin/env node
// Try bugless in one command: starts the demo app and opens the review page.
//   node demo/run.js         first run: find the two planted bugs
//   node demo/run.js again   recheck on the fixed app, with "before / what was fixed" on each step
//   add --fresh to start the run over (otherwise your marks are kept)
//   add --app-only to start only the app, then open the page from Claude Code
//   (in demo/: /bugless resume demo-login), so "Ask Claude" gets answers
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const again = process.argv.includes('again');
const name = again ? 'demo-login-again' : 'demo-login';
const runDir = path.join(__dirname, '.bugless', 'threads', name);

if (process.argv.includes('--fresh')) fs.rmSync(runDir, { recursive: true, force: true });
if (!fs.existsSync(path.join(runDir, 'steps.json'))) {
  fs.mkdirSync(runDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, again ? 'steps-again.json' : 'steps.json'), path.join(runDir, 'steps.json'));
}

const kids = [];
const start = (args, env) => {
  const p = spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  kids.push(p);
  return p;
};
start([path.join(__dirname, 'app.js')], { FIXED: again ? '1' : '0' });
console.log(`\nrun: ${path.relative(process.cwd(), runDir)}`);
if (process.argv.includes('--app-only')) {
  console.log(`Now in Claude Code, opened in demo/ with this plugin: /bugless resume ${name}`);
  console.log('Claude opens the page and answers "Ask Claude" questions there. Ctrl+C stops the app.\n');
  process.on('SIGINT', () => { kids.forEach((k) => k.kill()); process.exit(0); });
  return;
}
const page = start([path.join(__dirname, '..', 'skills', 'bugless', 'server.js'), runDir, ...process.argv.filter((a) => a === '--no-open')]);
console.log('Questions to Claude are saved; for live answers use --app-only with Claude Code (see demo/README.md).');
console.log('Ctrl+C stops both.\n');

page.on('exit', () => { // Finish on the page ends the run
  console.log(`\nresults: ${path.join(runDir, 'results.json')}`);
  kids.forEach((k) => k.kill());
});
process.on('SIGINT', () => { kids.forEach((k) => k.kill()); process.exit(0); });
