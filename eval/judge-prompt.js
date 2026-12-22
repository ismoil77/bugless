#!/usr/bin/env node
// Prints the judge prompt for one fixture: node eval/judge-prompt.js <work dir> <fixture> <results dir>
const path = require('node:path');
const [work, name, out] = process.argv.slice(2);
const here = __dirname;
const r = path.resolve(out, name);
console.log(`Read \`${here}/judge.md\` and follow it.
Repo: \`${path.resolve(work, name)}\` (the feature is the uncommitted change; read the code, do not change anything, do not call the running app).
Intent: \`${here}/fixtures/${name}/task.md\`. Items: \`${here}/fixtures/${name}/truth.json\` (use "items" only).
Checklist: \`${r}/steps.json\`, plus \`${r}/checks.json\` if it exists. Helper's report: \`${r}/report.txt\`.
Output: \`${r}/judge.json\`.`);
