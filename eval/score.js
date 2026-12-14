#!/usr/bin/env node
// Scores one eval iteration: node eval/score.js <results dir>
// <results dir>/<fixture>/ holds steps.json, report.txt and judge.json. Writes scores.json and prints a table.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const here = __dirname;
const dir = path.resolve(process.argv[2]);
const server = process.argv[3] || path.join(here, '../skills/bugless/server.js');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const limits = { normal: 27, api: 21, quick: 7 };
const VAGUE = /(работает корректно|корректно работает|всё хорошо|все хорошо|без ошибок\.?$|как ожидается|должно работать)/i;
const SETUP = /^(запустите|установите|выполните `?(npm|node|yarn)|откройте терминал)/i;

const rows = [];
for (const name of fs.readdirSync(dir).filter((n) => fs.existsSync(path.join(dir, n, 'steps.json')) || fs.existsSync(path.join(dir, n, 'judge.json'))).sort()) {
  const f = path.join(dir, name);
  const truth = read(path.join(here, 'fixtures', name, 'truth.json'));
  const row = { fixture: name, holdout: !!truth.holdout };
  let steps = null;
  try { steps = read(path.join(f, 'steps.json')); } catch { row.error = 'no steps.json'; }
  // structure: the plugin's own check
  try { execFileSync('node', [server, f, '--check'], { stdio: 'pipe' }); row.check = true; } catch (e) { row.check = false; row.checkError = String(e.stderr || e.message).trim(); }
  const all = steps ? steps.scenarios.flatMap((s) => s.steps) : [];
  row.steps = all.length;
  row.scenarios = steps ? steps.scenarios.length : 0;
  const lint = [];
  if (all.length > limits[truth.mode]) lint.push(`too many steps: ${all.length}`);
  for (const s of all) {
    if (VAGUE.test(s.expect || '')) lint.push(`${s.id}: vague expect`);
    if (SETUP.test(s.do || '')) lint.push(`${s.id}: setup step`);
  }
  // forbidden claims: deterministic anchors, matched on expect texts
  const forbidden = [];
  for (const fb of truth.forbidden || []) {
    const re = new RegExp(fb.pattern, 'iu');
    for (const s of all) if (re.test(s.expect || '')) forbidden.push(`${s.id}: ${fb.id} (${fb.why})`);
  }
  row.lint = lint;
  row.forbidden = forbidden;
  let judge = null;
  try { judge = read(path.join(f, 'judge.json')); } catch { row.judgeError = 'no judge.json'; }
  const ids = truth.items.map((i) => i.id);
  if (judge) {
    const it = judge.items || {};
    row.covered = ids.filter((id) => it[id] && it[id].covered).length;
    row.correct = ids.filter((id) => it[id] && it[id].covered && it[id].correct).length;
    row.items = ids.length;
    row.missed = ids.filter((id) => !(it[id] && it[id].covered));
    row.wrong = ids.filter((id) => it[id] && it[id].covered && !it[id].correct).map((id) => `${id}: ${it[id].note || ''}`);
    const claims = judge.claims || [];
    row.claims = claims.length;
    row.contradicted = claims.filter((c) => c.verdict === 'contradicted').length;
    row.unsupported = claims.filter((c) => c.verdict === 'unsupported').length;
    row.badClaims = claims.filter((c) => c.verdict === 'contradicted' || c.verdict === 'unsupported').map((c) => `${c.step} [${c.verdict}] ${c.claim} — ${c.why}`);
    row.ruleBreaks = (judge.rule_breaks || []).map((r) => `${r.step}: ${r.rule}${r.note ? ' — ' + r.note : ''}`);
    row.itemAcc = row.correct / row.items;
    row.coverage = row.covered / row.items;
    row.precision = row.claims ? (row.claims - row.contradicted - row.unsupported) / row.claims : 0;
    // headline accuracy: items right and claims true, minus deterministic penalties
    const penalty = 0.02 * (forbidden.length + lint.length + row.ruleBreaks.length) + (row.check ? 0 : 0.2);
    row.accuracy = Math.max(0, (row.itemAcc + row.precision) / 2 - penalty);
  }
  rows.push(row);
}
const pct = (x) => (x === undefined ? '  —  ' : (100 * x).toFixed(1).padStart(5) + '%');
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const groups = { dev: rows.filter((r) => !r.holdout && r.accuracy !== undefined), holdout: rows.filter((r) => r.holdout && r.accuracy !== undefined) };
const total = {};
for (const [g, rs] of Object.entries(groups)) if (rs.length) total[g] = { accuracy: mean(rs.map((r) => r.accuracy)), itemAcc: mean(rs.map((r) => r.itemAcc)), coverage: mean(rs.map((r) => r.coverage)), precision: mean(rs.map((r) => r.precision)), n: rs.length };
fs.writeFileSync(path.join(dir, 'scores.json'), JSON.stringify({ rows, total }, null, 2));

console.log('fixture            steps check  cover  items  claims  acc    | forbidden lint rules');
for (const r of rows) console.log(`${(r.fixture + (r.holdout ? '*' : '')).padEnd(18)} ${String(r.steps).padStart(5)} ${r.check ? '  ok ' : ' FAIL'} ${pct(r.coverage)} ${pct(r.itemAcc)} ${pct(r.precision)} ${pct(r.accuracy)} | ${r.forbidden.length} ${r.lint.length} ${(r.ruleBreaks || []).length}`);
for (const [g, t] of Object.entries(total)) console.log(`${g.padEnd(18)} n=${t.n}       ${pct(t.coverage)} ${pct(t.itemAcc)} ${pct(t.precision)} ${pct(t.accuracy)}`);
