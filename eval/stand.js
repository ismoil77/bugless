#!/usr/bin/env node
// Starts every built fixture app (seeded) on its port and keeps them running: node eval/stand.js <work dir> [fixture ...]
// Run it in the background; Ctrl+C or killing it stops all apps.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execSync } = require('node:child_process');

const here = __dirname;
const work = path.resolve(process.argv[2] || '/tmp/bugless-eval');
const names = process.argv.slice(3).length ? process.argv.slice(3) : fs.readdirSync(work).filter((n) => fs.existsSync(path.join(here, 'fixtures', n, 'truth.json')));
const kids = [];
for (const name of names) {
  const truth = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', name, 'truth.json'), 'utf8'));
  const dir = path.join(work, name);
  if (fs.existsSync(path.join(dir, 'seed.js'))) execSync('node seed.js', { cwd: dir, stdio: 'ignore' });
  const k = spawn('node', ['server.js'], { cwd: dir, env: { ...process.env, PORT: String(truth.port + Number(process.env.PORT_OFFSET || 0)) }, stdio: ['ignore', 'pipe', 'pipe'] });
  k.stdout.on('data', (b) => process.stdout.write(`[${name}] ${b}`));
  k.stderr.on('data', (b) => process.stdout.write(`[${name}] ${b}`));
  kids.push(k);
}
const stop = () => { kids.forEach((k) => k.kill()); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
