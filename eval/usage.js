#!/usr/bin/env node
// Time, tokens and cost of the runs made by live.sh: node eval/usage.js <work dir>
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(process.argv[2], 'usage');
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('-end')).map((x) => x.slice(0, -4))) {
  const sum = { turns: 0, write: 0, read: 0, out: 0, usd: 0 };
  for (const part of ['writer', 'questions', 'review']) {
    let r; try { r = JSON.parse(fs.readFileSync(path.join(dir, `${f}-${part}.json`), 'utf8')); } catch { console.log(`${f} ${part}: no answer`); continue; }
    const u = Object.values(r.modelUsage || {}).reduce((a, m) => ({ write: a.write + m.cacheCreationInputTokens + m.inputTokens, read: a.read + m.cacheReadInputTokens, out: a.out + m.outputTokens }), { write: 0, read: 0, out: 0 });
    console.log(`  ${f} ${part}: ${r.num_turns} turns, ${Math.round(r.duration_ms / 1000)} s, new ${u.write}, cached ${u.read}, out ${u.out}, $${r.total_cost_usd.toFixed(2)}${r.is_error ? ' ERROR' : ''}${(r.permission_denials || []).length ? ' denied ' + r.permission_denials.length : ''}`);
    sum.turns += r.num_turns; sum.write += u.write; sum.read += u.read; sum.out += u.out; sum.usd += r.total_cost_usd;
  }
  const sec = (x) => Number(fs.readFileSync(path.join(dir, `${f}-${x}`), 'utf8'));
  console.log(`${f}: ${sec('end') - sec('start')} s, ${sum.turns} turns, new ${sum.write}, cached ${sum.read}, out ${sum.out}, $${sum.usd.toFixed(2)}`);
}
