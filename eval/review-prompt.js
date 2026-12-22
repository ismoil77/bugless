#!/usr/bin/env node
// Prints the reviewer prompt for one fixture, shaped like step 3b of skills/bugless/SKILL.md:
// node eval/review-prompt.js <plugin copy dir> <work dir> <fixture> <run name>
// The reviewer sees what the helper saw (the intent, the code, the running app), never truth.json.
const fs = require('node:fs');
const path = require('node:path');

const [plugin, work, name, run] = process.argv.slice(2).map((x, i) => (i < 2 ? path.resolve(x) : x));
const here = __dirname;
const truth = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', name, 'truth.json'), 'utf8'));
const task = fs.readFileSync(path.join(here, 'fixtures', name, 'task.md'), 'utf8').trim();
const repo = path.join(work, name);
const runDir = path.join(repo, '.bugless/threads', run);
const limits = { normal: 'normal (about 25 steps)', api: 'api (steps with `request`, at most 35)', quick: 'quick (at most 7)' };
const seeded = fs.existsSync(path.join(repo, 'seed.js'));

console.log(`You are the bugless reviewer. Project under test: \`${repo}\` (a git repository; the feature is the uncommitted change).
Run folder: \`${runDir}/\` (steps.json, inventory.md, report.txt and files/ are there, written by another helper).

What was built (language of this conversation: Russian, the steps are in Russian):
${task}

What is running: the app at \`http://localhost:${truth.port + Number(process.env.PORT_OFFSET || 0)}\`, started from \`${repo}\` with \`${truth.start}\` (do not start or stop it).${seeded ? ` Data is in \`${repo}/data.json\`; test logins are in \`seed.js\`. The helper has already prepared the data: do not reset it.` : ''}

Read \`${plugin}/skills/${require(plugin + '/.claude-plugin/plugin.json').name}/review-guide.md\` first and follow it.
Mode: ${limits[truth.mode]}.
Work only inside \`${repo}\` and the plugin folder. Reply with your review lines, nothing else.`);
