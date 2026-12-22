#!/usr/bin/env node
// Prints the helper prompt for one fixture, shaped like step 3 of skills/bugless/SKILL.md:
// node eval/prompt.js <plugin copy dir> <work dir> <fixture> <run name>
// The plugin copy holds only what the plugin ships (no eval/, no docs/), so the helper cannot see the answers.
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

console.log(`You are the bugless helper. Project under test: \`${repo}\` (a git repository; the feature is the uncommitted change).
Run folder: \`${runDir}/\`

What was built (language of this conversation: Russian, write the steps in Russian):
${task}

What is running: the app at \`http://localhost:${truth.port + Number(process.env.PORT_OFFSET || 0)}\`, started from \`${repo}\` with \`${truth.start}\` (do not start or stop it).${seeded ? ` Data is in \`${repo}/data.json\`; \`node seed.js\` there resets it to the demo state, test logins are in \`seed.js\`.` : ''}

Read \`${plugin}/skills/${require(plugin + '/.claude-plugin/plugin.json').name}/steps-guide.md\` first and follow it. The other helper writes \`checks.json\`.
Mode: ${limits[truth.mode]}.
Templates: pick the ones that fit the diff with \`${plugin}/rules/choose-templates.md\` (templates are in \`${plugin}/templates/\`).
There is no \`.bugless/\` folder in this project yet.
Work only inside \`${repo}\` and the plugin folder. When done, also save your report as \`report.txt\` in the run folder, then reply with the same report, nothing else.`);
