#!/usr/bin/env node
// Prints what blind.sh found: node eval/blind-table.js <n>
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, 'results', `iter-${process.argv[2]}`);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const total = { 'judge.json': [0, 0], 'judge-previous.json': [0, 0] };
for (const f of fs.readdirSync(dir).filter((x) => fs.existsSync(path.join(dir, x, 'judge.json')))) {
  const items = read(path.join(__dirname, 'fixtures', f, 'truth.json')).items;
  for (const file of Object.keys(total)) {
    const j = read(path.join(dir, f, file));
    const lost = items.filter((i) => !(j.items[i.id] && j.items[i.id].correct));
    total[file][0] += items.length - lost.length; total[file][1] += items.length;
    console.log(`${f} ${file === 'judge.json' ? 'new' : 'previous'}: ${items.length - lost.length}/${items.length}, claims ${j.claims_total}, wrong ${(j.claims || []).length}, rule breaks ${(j.rule_breaks || []).length}`);
    for (const i of lost) console.log(`  - ${i.id}: ${(j.items[i.id] || {}).note || 'missed'}`);
    for (const c of j.claims || []) console.log(`  ! ${c.step} ${c.verdict}: ${c.claim} (${c.why})`);
    for (const r of j.rule_breaks || []) console.log(`  * ${r.step} ${r.rule}: ${r.note || ''}`);
  }
}
for (const [file, [a, b]] of Object.entries(total)) console.log(`${file === 'judge.json' ? 'new' : 'previous'}: ${a}/${b} (${(100 * a / b).toFixed(0)}%)`);
