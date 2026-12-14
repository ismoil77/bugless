#!/usr/bin/env node
// Builds the fixture repos for the eval: node eval/build.js <work dir> [fixture ...]
// Each fixture becomes a git repo: base/ committed, feature/ laid over it and left uncommitted,
// the way a session leaves a feature it has just built.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const here = __dirname;
const work = path.resolve(process.argv[2] || '/tmp/bugless-eval');
const all = fs.readdirSync(path.join(here, 'fixtures')).filter((n) => !n.startsWith('_') && fs.existsSync(path.join(here, 'fixtures', n, 'truth.json')));
const names = process.argv.slice(3).length ? process.argv.slice(3) : all;

const copy = (from, to) => fs.cpSync(from, to, { recursive: true });
const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: 'pipe', env: { ...process.env, GIT_AUTHOR_NAME: 'Dev', GIT_AUTHOR_EMAIL: 'dev@example.com', GIT_COMMITTER_NAME: 'Dev', GIT_COMMITTER_EMAIL: 'dev@example.com' } });

for (const name of names) {
  const src = path.join(here, 'fixtures', name);
  const dst = path.join(work, name);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(path.join(dst, 'lib'), { recursive: true });
  fs.mkdirSync(path.join(dst, 'static'), { recursive: true });
  copy(path.join(src, 'base'), dst);
  copy(path.join(here, 'fixtures/_common/app.js'), path.join(dst, 'lib/app.js'));
  copy(path.join(here, 'fixtures/_common/style.css'), path.join(dst, 'static/style.css'));
  fs.writeFileSync(path.join(dst, '.gitignore'), 'data.json\nuploads/\n.bugless/threads/\n');
  git(dst, 'init', '-q', '-b', 'main');
  git(dst, 'add', '-A');
  git(dst, 'commit', '-q', '-m', 'Initial app');
  copy(path.join(src, 'feature'), dst);
  console.log('built', dst);
}
