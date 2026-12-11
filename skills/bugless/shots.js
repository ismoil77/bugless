#!/usr/bin/env node
// Screenshots for /bugless ui: every page at 360, 768 and 1280 px, light and dark, into <run dir>/files/.
// Uses Playwright when the project (or the machine) has it; bugless itself still installs nothing.
// usage: node shots.js <run dir> <name>=<url> [<name>=<url> ...] [--widths 360,768,1280] [--no-dark]
const fs = require('node:fs');
const path = require('node:path');

const fail = (msg) => {
  console.error('bugless shots: ' + msg);
  process.exit(1);
};
const args = process.argv.slice(2);
const runDir = args[0] && path.resolve(args[0]);
if (!runDir || !fs.existsSync(runDir)) fail('usage: node shots.js <run dir> <name>=<url> ... [--widths 360,768,1280] [--no-dark]');
const wIdx = args.indexOf('--widths');
const widths = wIdx > 0 ? args[wIdx + 1].split(',').map(Number).filter(Boolean) : [360, 768, 1280];
const dark = !args.includes('--no-dark');
const pages = args.slice(1).filter((a, i, all) => a.includes('=') && all[i] !== '--widths' && all[i - 1] !== '--widths').map((a) => {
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
        const ctx = await browser.newContext({ viewport: { width, height: Math.round(width < 600 ? width * 2 : width * 0.65) }, colorScheme: scheme });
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
  fs.writeFileSync(path.join(runDir, 'shots.json'), JSON.stringify(made, null, 2));
  for (const m of made) {
    const notes = [m.overflow ? 'horizontal scroll' : '', m.errors.length ? `${m.errors.length} console errors` : ''].filter(Boolean).join(', ');
    console.log(`bugless shots: ${m.file}${notes ? ' (' + notes + ')' : ''}`);
  }
})().catch((e) => fail(e.message));
