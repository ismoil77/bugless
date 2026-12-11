#!/usr/bin/env node
// Screenshots for /bugless ui: every page at 360, 768 and 1280 px, light and dark, into <run dir>/files/.
// Uses Playwright when the project (or the machine) has it; bugless itself still installs nothing.
// usage: node shots.js <run dir> <name>=<url> [<name>=<url> ...] [--widths 360,768,1280] [--no-dark] [--storage <state.json>]
// --storage: a Playwright storage state (cookies, localStorage) for pages behind sign-in; make one with
//   npx playwright codegen --save-storage=.bugless/auth.json <login url>
const fs = require('node:fs');
const path = require('node:path');

const fail = (msg) => {
  console.error('bugless shots: ' + msg);
  process.exit(1);
};
const args = process.argv.slice(2);
const USAGE = 'usage: node shots.js <run dir> <name>=<url> ... [--widths 360,768,1280] [--no-dark] [--storage <state.json>]';
if (!args[0] || args[0].startsWith('--')) fail(USAGE);
const runDir = path.resolve(args[0]);
fs.mkdirSync(runDir, { recursive: true }); // shots may be taken before the steps are written
const valueOf = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  if (!args[i + 1] || args[i + 1].startsWith('--')) fail(`${flag} needs a value. ${USAGE}`);
  return args[i + 1];
};
const widths = (valueOf('--widths') || '360,768,1280').split(',').map(Number).filter((w) => w >= 200 && w <= 4000);
if (!widths.length) fail('--widths: give widths in px, like 360,768,1280');
const storage = valueOf('--storage');
if (storage && !fs.existsSync(storage)) fail(`storage state ${storage} not found`);
const dark = !args.includes('--no-dark');
const values = new Set(['--widths', '--storage'].map((f) => args[args.indexOf(f) + 1]).filter((v, i) => args.includes(['--widths', '--storage'][i])));
const pages = args.slice(1).filter((a) => !a.startsWith('--') && !values.has(a) && a.includes('=')).map((a) => {
  const at = a.indexOf('=');
  return { name: a.slice(0, at), url: a.slice(at + 1) };
});
if (!pages.length) fail('give at least one <name>=<url>');
for (const p of pages) {
  if (!/^[\w-]+$/.test(p.name)) fail(`bad name ${p.name}: letters, digits, - and _ only`);
  if (!/^https?:\/\//i.test(p.url)) fail(`url for ${p.name} must start with http:// or https://`);
}

function loadPlaywright() {
  const tries = [process.cwd(), runDir, __dirname];
  for (const from of tries) {
    try {
      return require(require.resolve('playwright', { paths: [from] }));
    } catch {}
  }
  try {
    return require('playwright');
  } catch {}
  return null;
}

(async () => {
  const pw = loadPlaywright();
  if (!pw) fail('Playwright is not installed. Install it in the project (npm i -D playwright && npx playwright install chromium) or take the screenshots by hand.');
  const browser = await pw.chromium.launch(process.env.BUGLESS_CHROMIUM ? { executablePath: process.env.BUGLESS_CHROMIUM } : {});
  const outDir = path.join(runDir, 'files');
  fs.mkdirSync(outDir, { recursive: true });
  const made = [];
  for (const p of pages) {
    for (const width of widths) {
      for (const scheme of dark ? ['light', 'dark'] : ['light']) {
        const ctx = await browser.newContext({ viewport: { width, height: Math.round(width < 600 ? width * 2 : width * 0.65) }, colorScheme: scheme, ...(storage ? { storageState: storage } : {}) });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
        try {
          await page.goto(p.url, { waitUntil: 'networkidle', timeout: 30000 });
        } catch (e) {
          errors.push('load: ' + e.message.split('\n')[0]);
        }
        const file = `ui-${p.name}-${width}${scheme === 'dark' ? '-dark' : ''}.png`;
        await page.screenshot({ path: path.join(outDir, file), fullPage: true });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth).catch(() => false);
        made.push({ page: p.name, width, scheme, file, overflow, errors });
        await ctx.close();
      }
    }
  }
  await browser.close();
  // Several calls add up: a later shot of the same file replaces the earlier entry.
  let all = [];
  try { all = JSON.parse(fs.readFileSync(path.join(runDir, 'shots.json'), 'utf8')); } catch {}
  const names = new Set(made.map((m) => m.file));
  fs.writeFileSync(path.join(runDir, 'shots.json'), JSON.stringify([...all.filter((m) => !names.has(m.file)), ...made], null, 2));
  for (const m of made) {
    const notes = [m.overflow ? 'horizontal scroll' : '', m.errors.length ? `${m.errors.length} console errors` : ''].filter(Boolean).join(', ');
    console.log(`bugless shots: ${m.file}${notes ? ' (' + notes + ')' : ''}`);
  }
})().catch((e) => fail(e.message));
