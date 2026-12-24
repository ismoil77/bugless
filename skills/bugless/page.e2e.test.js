// Browser tests of the page: an owner and guests in real Chromium, each test with its own server.
// Needs Playwright (require('playwright')); without it the whole file is skipped.
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let playwright = null;
try {
  playwright = require('playwright');
} catch {}
const skip = playwright ? false : 'Playwright is not installed';

const SERVER = path.join(__dirname, 'server.js');
const RUN = '2026-12-15-1200-e2e';
const STEPS = { title: 'Demo', summary: 's', scenarios: [{ id: 's1', title: 'A', steps: [
  { id: 's1-1', do: 'Open the page', expect: 'It opens' },
  { id: 's1-2', do: 'Press the button', expect: 'It works' },
] }] };
// A guest opens the page by a public name; Chromium resolves it to 127.0.0.1, as a tunnel would deliver it.
const PUBLIC = 'demo.example.test';

function makeRun() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bl-e2e-'));
  const dir = path.join(root, '.bugless', 'threads', RUN);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(STEPS));
  return { root, dir };
}

const children = new Set();
process.on('exit', () => children.forEach((c) => c.kill()));

async function startServer(dir) {
  const child = spawn(process.execPath, [SERVER, dir, '--no-open', '--share', PUBLIC]);
  children.add(child);
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  await new Promise((resolve, reject) => {
    const check = () => /\?t=[\w-]+/.test(out) && /bugless: http:\/\/127\.0\.0\.1:\d+\//.test(out) && resolve();
    child.stdout.on('data', check);
    child.on('exit', (code) => reject(new Error(`exited ${code}: ${out}`)));
  });
  const port = Number(out.match(/bugless: http:\/\/127\.0\.0\.1:(\d+)\//)[1]);
  const token = out.match(/\?t=([\w-]+)/)[1];
  return { child, port, token };
}

// One server, one browser; owner() and guest(name) open pages and collect their errors.
async function setup(t, { viewport = { width: 1500, height: 900 } } = {}) {
  const { dir, root } = makeRun();
  const s = await startServer(dir);
  const browser = await playwright.chromium.launch({ args: [`--host-resolver-rules=MAP ${PUBLIC} 127.0.0.1`] });
  t.after(async () => {
    await browser.close().catch(() => {});
    s.child.kill();
    children.delete(s.child);
    fs.rmSync(root, { recursive: true, force: true });
  });
  const errors = [];
  const watch = (page, who) => {
    page.on('pageerror', (e) => errors.push(`${who} pageerror: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${who} console: ${m.text()}`));
  };
  const owner = async () => {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    watch(page, 'owner');
    await page.goto(`http://127.0.0.1:${s.port}/`);
    await page.waitForFunction(() => document.querySelectorAll('.step').length > 0);
    return page;
  };
  const guest = async (name) => {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    watch(page, name);
    await page.goto(`http://${PUBLIC}:${s.port}/?t=${s.token}`);
    await page.locator('#who-name').waitFor({ state: 'visible' });
    await page.fill('#who-name', name);
    await page.press('#who-name', 'Enter');
    await page.locator('#who').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.querySelectorAll('.step').length > 0);
    return page;
  };
  return { s, owner, guest, errors };
}

async function say(page, text) {
  await page.fill('#chat-input', text);
  await page.press('#chat-input', 'Enter');
  await page.waitForFunction(() => document.getElementById('chat-input').value === '');
}

const feedHas = (page, text, timeout = 3000) => page.locator('#feed').getByText(text).first().waitFor({ timeout });

test('page loads without errors, with both side panels, in Russian', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  const g = await guest('Guest');
  for (const page of [o, g]) {
    assert.equal(await page.locator('#nav').count(), 1);
    assert.equal(await page.locator('#chatp').count(), 1);
    assert.ok(await page.locator('#nav').isVisible(), 'the steps panel shows');
    assert.ok(await page.locator('#chatp').isVisible(), 'the chat panel shows');
    assert.match(await page.locator('#chat-title').textContent(), /[а-яё]/i, 'the chat title is Russian');
    assert.equal(await page.evaluate(() => LANG), 'ru');
  }
  await o.waitForTimeout(500);
  assert.deepEqual(errors, []);
});

test('chat message reaches the guest and a step ref opens the step', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  const g = await guest('Guest');
  await say(o, 'look at #1.2 please');
  await feedHas(g, 'please');
  const ref = g.locator('#feed button.ref', { hasText: '#1.2' });
  assert.equal(await ref.count(), 1);
  await ref.click();
  await g.waitForFunction(() => els['s1-2'].root.classList.contains('active'), null, { timeout: 2000 });
  assert.equal(await g.evaluate(() => activeId), 's1-2');
  assert.deepEqual(errors, []);
});

test('direct message reaches only its addressee', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  const g1 = await guest('Anna');
  const g2 = await guest('Boris');
  const me = await o.evaluate(() => myName());
  assert.ok(me, 'the owner has a name');
  await say(g1, `/лс @${me} secret`);
  await feedHas(o, 'secret');
  await say(g1, 'public line');
  await feedHas(g2, 'public line');
  assert.equal(await g2.locator('#feed').getByText('secret').count(), 0, 'the second guest does not see it');
  const chat = await g2.evaluate(async () => (await fetch('chat', { headers: { 'X-Bugless-Run': runName } })).text());
  assert.doesNotMatch(chat, /secret/);
  assert.deepEqual(errors, []);
});

// Known bug: a guest's EventSource carries no name (EventSource sends no X-Bugless-Reviewer header and the page
// adds &name= only for the owner), so the server never streams direct messages to guests; they appear on reload.
test('a guest sees a direct message live', { skip }, async (t) => {
  const { owner, guest } = await setup(t);
  const o = await owner();
  const g = await guest('Anna');
  await say(o, '/лс @Anna whisper');
  await feedHas(g, 'whisper');
});

test('a guest mark shows in the owner feed', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  const g = await guest('Guest');
  await g.evaluate(() => activate('s1-1'));
  const pass = g.locator('.step.active .seg.pass');
  await pass.click();
  assert.equal(await pass.getAttribute('aria-pressed'), 'true');
  await o.locator('#feed .ev', { hasText: 'Guest' }).locator('button.ref', { hasText: '#1.1' }).waitFor({ timeout: 4000 });
  assert.deepEqual(errors, []);
});

test('stand dialog closes by the cross, a click outside and Escape', { skip }, async (t) => {
  const { owner, errors } = await setup(t);
  const o = await owner();
  const dlg = o.locator('dialog#stand');
  const open = async () => {
    await o.click('#stand-btn');
    await dlg.waitFor({ state: 'visible' });
    assert.ok(await o.evaluate(() => document.getElementById('stand').open));
  };
  const closed = () => o.waitForFunction(() => !document.getElementById('stand').open, null, { timeout: 2000 });
  await open();
  assert.equal(await dlg.locator('.dlg-x').count(), 1);
  await dlg.locator('.dlg-x').click();
  await closed();
  await open();
  await o.mouse.click(5, 450);
  await closed();
  await open();
  await o.keyboard.press('Escape');
  await closed();
  assert.deepEqual(errors, []);
});

test('phone viewport has no sideways scroll', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t, { viewport: { width: 390, height: 800 } });
  for (const page of [await owner(), await guest('Guest')]) {
    await page.evaluate(() => window.scrollTo(400, 0));
    assert.equal(await page.evaluate(() => window.scrollX), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'nothing wider than the screen');
  }
  assert.deepEqual(errors, []);
});

test('a mark: drag a frame, write, send; the others see the frame and "Показать" scrolls to it', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  const g = await guest('Anna');
  // A long page on both, so there is somewhere to scroll.
  for (const page of [o, g]) await page.evaluate(() => document.getElementById('main').append(Object.assign(document.createElement('div'), { style: 'height:3000px' })));
  const before = await g.evaluate(() => activeId);
  assert.notEqual(before, 's1-2');

  // Mark mode: a hint bar, Esc leaves it.
  await g.click('#tool-ping');
  await g.locator('#ping-hint').waitFor({ state: 'visible' });
  assert.match(await g.locator('#ping-hint').textContent(), /Выделите область рамкой или кликните в точку/);
  await g.mouse.move(700, 450);
  await g.mouse.wheel(0, 400);
  await g.waitForFunction(() => scrollY > 0, null, { timeout: 2000 }); // the wheel still scrolls while marking
  await g.evaluate(() => scrollTo(0, 0));
  await g.keyboard.press('Escape');
  await g.locator('#ping-hint').waitFor({ state: 'detached' });
  assert.equal(await g.evaluate(() => document.body.classList.contains('pinging')), false);

  // The owner is far down the page when the mark arrives.
  await o.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await g.click('#tool-ping');
  const r = await g.evaluate(() => { const b = els['s1-2'].root.getBoundingClientRect(); return { x: b.left, y: b.top }; });
  await g.mouse.move(r.x + 20, r.y + 6);
  await g.mouse.down();
  await g.mouse.move(r.x + 120, r.y + 30, { steps: 4 });
  await g.mouse.move(r.x + 220, r.y + 56, { steps: 4 });
  await g.mouse.up();
  const form = g.locator('.ping-form textarea');
  await form.waitFor({ state: 'visible' });
  assert.equal(await g.evaluate(() => activeId), before, 'the press did not open the step under it');
  await g.waitForTimeout(300);
  assert.ok(await form.isVisible(), 'the words box does not close by itself');
  // the owner sees the frame while the guest is still writing
  await o.locator('.ping.draft.area', { hasText: 'выделяет' }).waitFor({ state: 'attached', timeout: 3000 });
  await form.fill('look at this');
  await form.press('Enter');
  await g.locator('.ping-form').waitFor({ state: 'detached' });

  const mark = o.locator('.ping.area:not(.draft)');
  await mark.waitFor({ state: 'attached', timeout: 4000 });
  assert.match(await mark.locator('.ping-pin').getAttribute('data-tip'), /Anna: look at this/);
  const box = await mark.locator('.ping-box').boundingBox();
  assert.ok(Math.abs(box.width - 200) <= 4 && Math.abs(box.height - 50) <= 4, 'the frame has the drawn size: ' + JSON.stringify(box));
  const inView = (page) => page.waitForFunction(() => {
    const b = document.querySelector('.ping.area:not(.draft) .ping-box').getBoundingClientRect();
    return b.top >= 0 && b.bottom <= innerHeight;
  }, null, { timeout: 4000 });
  assert.equal(await o.evaluate(() => { const b = document.querySelector('.ping.area:not(.draft) .ping-box').getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; }), false, 'not on screen yet');
  const toast = o.locator('.toast', { hasText: 'Новая метка' }).filter({ hasText: 'Anna' });
  await toast.waitFor({ timeout: 3000 });
  await toast.getByRole('button', { name: 'Показать' }).click();
  await inView(o);
  assert.ok(await o.evaluate(() => document.querySelector('.ping.area:not(.draft)').classList.contains('flash')));

  // The chat line does the same.
  await o.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await o.waitForFunction(() => document.querySelector('.ping.area:not(.draft) .ping-box').getBoundingClientRect().top < 0);
  await o.locator('#feed .ping-ev').click();
  await inView(o);

  // The author sees their own frame without a toast.
  await g.locator('.ping.area:not(.draft)').waitFor({ state: 'attached' });
  assert.equal(await g.locator('.toast', { hasText: 'Новая метка' }).count(), 0);

  // Like Figma: the pin opens the comment; its author closes it with "Выполнено", and it goes from everyone's page.
  await g.keyboard.press('Escape');
  await g.locator('.ping.area:not(.draft) .ping-pin').click();
  await g.locator('.ping-card', { hasText: 'look at this' }).waitFor();
  await g.locator('.ping-card').getByRole('button', { name: 'Выполнено' }).click();
  await o.waitForFunction(() => document.querySelector('.ping.area:not(.draft)').hidden);
  assert.ok(await o.locator('#feed .ping-ev.done').count() >= 1, 'the chat line shows it done');
  // The top bar button hides all marks for me only.
  await o.click('#tool-marks');
  assert.ok(await o.evaluate(() => document.body.classList.contains('marks-hidden')));
  await o.click('#tool-marks');

  // A plain click makes a point mark.
  await g.click('#tool-ping');
  await g.mouse.click(r.x + 40, r.y + 10);
  await g.locator('.ping-form textarea').waitFor({ state: 'visible' });
  await g.locator('.ping-form').getByRole('button', { name: 'Отправить' }).click();
  await o.locator('.ping:not(.area):not(.draft) i').waitFor({ state: 'attached', timeout: 4000 });
  assert.deepEqual(errors, []);
});

test('the menu button opens the steps drawer in focus mode, on a laptop and a wide screen', { skip }, async (t) => {
  for (const width of [1280, 1500]) {
    const { owner, errors } = await setup(t, { viewport: { width, height: 800 } });
    const o = await owner();
    await o.click('#focus');
    await o.waitForFunction(() => document.body.classList.contains('focus'));
    assert.ok(await o.locator('#nav-btn').isVisible(), `${width}: the menu button shows in focus mode`);
    await o.locator('#nav').waitFor({ state: 'hidden' }); // closed at first (on a wide screen it slides away)
    await o.click('#nav-btn');
    await o.locator('#nav').waitFor({ state: 'visible' });
    await o.waitForTimeout(300); // the slide-in
    const box = await o.locator('#nav').boundingBox();
    assert.ok(await o.locator('#nav .nav-step').first().isVisible(), `${width}: the drawer shows the steps, not an empty panel`);
    assert.ok(box.x >= 0 && box.width > 200 && box.y >= 55, `${width}: the drawer is on screen, under the top bar`);
    await o.click('#nav-btn'); // the top bar stays clickable above the dimmed page
    await o.locator('#nav').waitFor({ state: 'hidden' });
    await o.click('#nav-btn');
    await o.locator('#nav').waitFor({ state: 'visible' });
    await o.keyboard.press('Escape');
    await o.locator('#nav').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
  }
});

test('on a wide screen the menu button slides the docked steps panel away and back', { skip }, async (t) => {
  const { owner, errors } = await setup(t, { viewport: { width: 1500, height: 800 } });
  const o = await owner();
  assert.ok(await o.locator('#nav-btn').isVisible(), 'the menu button shows');
  assert.ok(await o.locator('#nav').isVisible());
  const x0 = (await o.locator('main').boundingBox()).x;
  await o.click('#nav-btn');
  await o.locator('#nav').waitFor({ state: 'hidden' });
  assert.ok((await o.locator('main').boundingBox()).x < x0, 'the page moves into the free room');
  await o.click('#nav-btn');
  await o.locator('#nav').waitFor({ state: 'visible' });
  assert.deepEqual(errors, []);
});

test('the chat drawer: reviewers and the feed do not overlap, Esc and the scrim close it', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t, { viewport: { width: 1280, height: 800 } });
  const o = await owner();
  const guests = [];
  for (const n of ['Anna', 'Boris', 'Vika', 'Gleb']) guests.push(await guest(n));
  await guests[0].click('#chat-btn'); // on a laptop the chat is a drawer
  for (let i = 0; i < 8; i++) await say(guests[0], `line ${i} ` + 'words '.repeat(12));
  await o.click('#chat-btn');
  await o.locator('#chatp').waitFor({ state: 'visible' });
  await o.waitForFunction(() => document.querySelectorAll('#people .person').length >= 5);
  await feedHas(o, 'line 7');
  await o.waitForTimeout(250);
  const [people, feed, panel] = await Promise.all(['#people', '#feed', '#chatp'].map((s) => o.locator(s).boundingBox()));
  assert.ok(people.y + people.height <= feed.y, `the reviewers list ends above the feed (${people.y + people.height} <= ${feed.y})`);
  assert.ok(panel.y >= 55 && panel.y + panel.height <= 801, 'the drawer sits under the top bar and fits the window');
  const first = await o.locator('#feed .msg').first().boundingBox();
  await o.locator('#feed').evaluate((f) => (f.scrollTop = 0));
  const top = await o.locator('#feed .msg').first().boundingBox();
  assert.ok(top.y >= feed.y, 'scrolled to the top, the first message is not under the reviewers list');
  assert.ok(first, 'there are messages');
  // the last message is in view
  const last = await o.locator('#feed').evaluate((f) => (f.scrollTop = f.scrollHeight, f.lastElementChild.getBoundingClientRect().bottom <= f.getBoundingClientRect().bottom + 1));
  assert.ok(last);
  // fold the list: the feed grows
  await o.click('#people-toggle');
  assert.ok(!(await o.locator('#people').isVisible()));
  assert.ok((await o.locator('#feed').boundingBox()).height > feed.height);
  await o.click('#people-toggle');
  await o.keyboard.press('Escape'); // the chat input has focus: its Esc closes the drawer
  await o.locator('#chatp').waitFor({ state: 'hidden' });
  await o.click('#chat-btn');
  await o.locator('#chatp').waitFor({ state: 'visible' });
  await o.mouse.click(100, 400); // the dimmed page
  await o.locator('#chatp').waitFor({ state: 'hidden' });
  assert.ok(await o.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
  assert.deepEqual(errors, []);
});

test('hints: a title becomes a styled tooltip on hover and keyboard focus, Escape hides it', { skip }, async (t) => {
  const { owner, errors } = await setup(t);
  const o = await owner();
  const tip = o.locator('#bugless-tip');
  // no native title left: the hints went to data-tip, an icon-only button keeps one as its name
  assert.equal(await o.locator('body [title]').count(), 0);
  assert.ok(await o.locator('#focus').getAttribute('data-tip'));
  assert.ok(await o.locator('#focus').getAttribute('aria-label'));
  // a title set later turns into a hint too
  await o.evaluate(() => { const b = document.createElement('button'); b.id = 'late'; b.textContent = 'Late'; b.title = 'A late hint'; document.querySelector('.topbar').append(b); });
  await o.waitForFunction(() => document.getElementById('late').dataset.tip === 'A late hint' && !document.getElementById('late').hasAttribute('title'));
  await o.hover('.take');
  await tip.waitFor({ state: 'visible', timeout: 2000 });
  assert.equal(await tip.textContent(), await o.locator('.take').first().getAttribute('data-tip'));
  await o.mouse.move(5, 450);
  await tip.waitFor({ state: 'hidden', timeout: 2000 });
  await o.locator('#focus').focus();
  await o.keyboard.press('Shift+Tab');
  await o.keyboard.press('Tab'); // keyboard focus on the button
  await tip.waitFor({ state: 'visible', timeout: 2000 });
  await o.keyboard.press('Escape');
  await tip.waitFor({ state: 'hidden', timeout: 2000 });
  assert.deepEqual(errors, []);
});

// The "/ @ #" menu: one component (suggest.js) in the chat, the "Спросить Claude" box and a mark's words.
const menuItems = (page) => page.evaluate(() => {
  const n = document.getElementById('bugless-suggest');
  return n && n.matches(':popover-open') ? [...n.querySelectorAll('.sg-item')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()) : null;
});
const waitMenu = (page) => page.waitForFunction(() => document.getElementById('bugless-suggest')?.matches(':popover-open'), null, { timeout: 2000 });

test('"/" in the step ask box lists the kinds; picking "Визуализируй" sends kind visual with the typed words', { skip }, async (t) => {
  const { owner, errors } = await setup(t);
  const o = await owner();
  const sent = [];
  o.on('request', (r) => r.method() === 'PUT' && /\/asks\//.test(r.url()) && sent.push(JSON.parse(r.postData())));
  await o.evaluate(() => activate('s1-1'));
  await o.locator('.step.active .ask .label').click();
  const box = o.locator('.step.active .ask textarea');
  await box.click();
  await o.keyboard.type('/');
  await waitMenu(o);
  const all = await menuItems(o);
  for (const label of ['Почему так?', 'Это баг?', 'Как должно быть?', 'Визуализируй', 'Почини', 'Как лучше?', 'Не понял', 'Подробнее']) assert.ok(all.some((x) => x.startsWith(label)), label + ' is in the list');
  // The menu sits next to the box and inside the window.
  // The step may still be gliding into view: give the menu a moment to follow it.
  let m, b; const vp = o.viewportSize();
  for (let i = 0; i < 20; i++) { m = await o.locator('#bugless-suggest').boundingBox(); b = await box.boundingBox(); if (Math.abs(m.x - b.x) < 2) break; await o.waitForTimeout(50); }
  assert.ok(m.y >= 0 && m.y + m.height <= vp.height && m.x >= 0 && m.x + m.width <= vp.width, 'inside the window');
  assert.ok(Math.abs(m.x - b.x) < 2, 'lined up with the box ' + m.x + ' ' + b.x);
  await o.keyboard.type('виз');
  assert.deepEqual((await menuItems(o)).map((x) => x.split(' ')[0]), ['Визуализируй']);
  await o.keyboard.press('Enter');
  assert.equal(await menuItems(o), null, 'picking closes the menu');
  assert.equal(await box.inputValue(), '', 'the command word leaves the box');
  assert.equal(await o.locator('.step.active .ask .chip.on').textContent(), 'Визуализируй', 'its chip lights up');
  await o.keyboard.type('что-то');
  await o.keyboard.press('Control+Enter');
  await o.waitForFunction(() => document.querySelector('.step.active .ask textarea').value === '');
  // Typed without the menu: "/почему тут пусто" sent at once.
  await box.fill('/почему тут пусто');
  await o.keyboard.press('Control+Enter');
  await o.waitForFunction(() => document.querySelector('.step.active .ask textarea').value === '');
  assert.deepEqual(sent.map((a) => [a.step, a.kind, a.text]), [['s1-1', 'visual', 'что-то'], ['s1-1', 'why', 'тут пусто']]);
  // "@" and "#" work in the ask box too; Esc closes the menu and leaves the box open.
  await box.type('#1.');
  await waitMenu(o);
  assert.deepEqual((await menuItems(o)).map((x) => x.split(' ')[0]), ['#1.1', '#1.2']);
  await o.keyboard.press('Escape');
  assert.equal(await menuItems(o), null);
  assert.ok(await box.isVisible(), 'Esc closed only the menu');
  assert.deepEqual(errors, []);
});

test('the chat menu: "/" commands, "@" people, "#" steps; arrows, Enter and Esc', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  await guest('Anna');
  await o.waitForFunction(() => people.some((p) => p.name === 'Anna'));
  await o.click('#chat-input');
  await o.keyboard.type('/');
  await waitMenu(o);
  const cmds = await menuItems(o);
  for (const w of ['/клод', '/почему', '/визуализируй', '/шаг', '/беру', '/поручить', '/лс', '/метка', '/отключить']) assert.ok(cmds.some((x) => x.endsWith(w)), w + ' is listed');
  await o.keyboard.type('по');
  assert.ok((await menuItems(o)).some((x) => x.endsWith('/почему')));
  await o.keyboard.press('Escape');
  assert.equal(await menuItems(o), null, 'Esc closes the menu');
  assert.equal(await o.inputValue('#chat-input'), '/по', 'and keeps the text');
  await o.fill('#chat-input', '');
  await o.type('#chat-input', '@');
  await waitMenu(o);
  assert.deepEqual((await menuItems(o)).map((x) => x.split(' ').slice(1, 2)[0]), ['Claude', 'Anna']);
  await o.keyboard.press('ArrowDown');
  await o.keyboard.press('Tab');
  assert.equal(await o.inputValue('#chat-input'), '@Anna ');
  await o.type('#chat-input', 'see #');
  await waitMenu(o);
  assert.deepEqual((await menuItems(o)).map((x) => x.split(' ')[0]), ['#1', '#1.1', '#1.2']);
  await o.locator('#bugless-suggest .sg-item', { hasText: '#1.2' }).click(); // a click picks too
  assert.equal(await o.inputValue('#chat-input'), '@Anna see #1.2 ');
  await o.keyboard.press('Enter');
  await feedHas(o, 'see');
  assert.deepEqual(errors, []);
});

test('a mark with @name: the named person gets a toast and the chat badge', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t, { viewport: { width: 1280, height: 800 } });
  const o = await owner();
  const g = await guest('Anna');
  const me = await o.evaluate(() => myName());
  await g.waitForFunction((n) => people.some((p) => p.name === n), me);
  await g.click('#tool-ping');
  const r = await g.evaluate(() => { const b = els['s1-1'].root.getBoundingClientRect(); return { x: b.left, y: b.top }; });
  await g.mouse.move(r.x + 20, r.y + 6);
  await g.mouse.down();
  await g.mouse.move(r.x + 200, r.y + 50, { steps: 4 });
  await g.mouse.up();
  const words = g.locator('.ping-form textarea');
  await words.waitFor({ state: 'visible' });
  await words.type('@');
  await waitMenu(g);
  assert.ok((await menuItems(g)).some((x) => x.includes(me)), 'the owner is in the list');
  await g.keyboard.press('Enter'); // picks, does not send
  assert.equal(await g.locator('.ping-form').count(), 1);
  assert.equal(await words.inputValue(), `@${me} `);
  await g.keyboard.type('посмотри');
  await g.keyboard.press('Enter');
  await o.locator('.toast', { hasText: `Метка для вас: @${me} посмотри` }).filter({ hasText: 'Anna' }).waitFor({ timeout: 4000 });
  assert.equal(await o.locator('#chat-badge').isVisible(), true, 'the chat button shows the unread badge');
  assert.match(await o.locator('#chat-badge').getAttribute('class'), /for-me/);
  assert.deepEqual(errors, []);
});

test('after a break in the connection the page shows what was sent meanwhile, once', { skip }, async (t) => {
  const { owner, guest, errors } = await setup(t);
  const o = await owner();
  const g = await guest('Guest');
  await say(o, 'before the break');
  await feedHas(g, 'before the break');
  await g.evaluate(() => liveES.close());
  await say(o, 'during the break');
  await o.evaluate(() => assign('s1', 'Guest', true));
  await g.waitForTimeout(300);
  assert.equal(await g.locator('#feed').getByText('during the break').count(), 0);
  await g.evaluate(() => catchUp());
  await feedHas(g, 'during the break');
  assert.equal(await g.locator('#feed').getByText('before the break').count(), 1);
  await g.waitForFunction(() => takersOf('s1').includes('Guest'));
  assert.deepEqual(errors, []);
});

test('a mark made just before the tab closes is saved; a full localStorage does not stop saving', { skip }, async (t) => {
  const { owner, s } = await setup(t);
  const o = await owner();
  await o.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  const saved = async () => (await (await fetch(`http://127.0.0.1:${s.port}/results.json`)).json()).steps || {};
  await o.evaluate(() => setStatus('s1-1', 'pass'));
  for (let i = 0; i < 40 && !(await saved())['s1-1']; i++) await o.waitForTimeout(50);
  assert.equal((await saved())['s1-1']?.status, 'pass');
  await o.evaluate(() => setStatus('s1-2', 'skip'));
  await o.goto('about:blank');
  for (let i = 0; i < 40 && !(await saved())['s1-2']; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal((await saved())['s1-2']?.status, 'skip');
});

test('the viewer zooms photos and the pictures Claude drew', { skip }, async (t) => {
  const { owner, errors } = await setup(t);
  const page = await owner();
  await page.locator('#step-s1-1 input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await page.click('#step-s1-1 .thumb-open');
  await page.waitForFunction(() => document.querySelector('#viewer-stage img')?.naturalWidth > 0);
  await page.waitForFunction(() => document.getElementById('viewer').getAnimations().length === 0); // the dialog has grown to its size

  const scale = () => page.$eval('#viewer-stage img', (n) => Math.round((100 * n.getBoundingClientRect().width) / n.offsetWidth) / 100);
  const box = () => page.$eval('#viewer-stage img', (n) => { const b = n.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width }; });
  assert.equal(await scale(), 1, 'opens fitted');
  // A click enlarges, a second one fits again; the viewer stays open.
  await page.click('#viewer-stage img');
  assert.ok((await scale()) >= 2.4);
  await page.click('#viewer-stage img');
  assert.equal(await scale(), 1);
  // The wheel keeps the point under the pointer in place.
  const fit = await box(), at = { x: fit.x + fit.w * 0.4, y: fit.y + 20 };
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -200);
  await page.waitForFunction(() => parseInt(document.getElementById('viewer-scale').textContent) > 400);
  const big = await box();
  assert.ok(Math.abs((at.x - big.x) / big.w - 0.4) < 0.01, 'the same point is under the pointer');
  // Dragging moves it and is not taken for a click.
  await page.mouse.down();
  await page.mouse.move(at.x + 60, at.y, { steps: 4 });
  await page.mouse.up();
  assert.ok(Math.abs((await box()).x - big.x - 60) < 6);
  assert.ok((await scale()) > 4);
  // Keys and buttons.
  await page.keyboard.press('0');
  assert.equal(await scale(), 1);
  assert.ok(await page.isDisabled('#viewer-out'));
  await page.keyboard.press('+');
  assert.equal(await page.textContent('#viewer-scale'), '150%');
  await page.click('#viewer-out');
  assert.equal(await page.textContent('#viewer-scale'), '100%');
  // Two fingers.
  await page.evaluate(() => {
    const img = document.querySelector('#viewer-stage img'), b = img.getBoundingClientRect(), y = b.y + b.height / 2, x = b.x + b.width / 2;
    img.setPointerCapture = () => {};
    const f = (type, pointerId, dx) => img.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: x + dx, clientY: y }));
    f('pointerdown', 11, -20); f('pointerdown', 12, 20); f('pointermove', 11, -40); f('pointermove', 12, 40); f('pointerup', 11, -40); f('pointerup', 12, 40);
  });
  assert.equal(await page.textContent('#viewer-scale'), '200%');
  await page.keyboard.press('Escape');
  assert.equal(await page.$('#viewer[open]'), null);

  await page.evaluate(() => document.querySelector('#step-s1-1').append(drawing('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="red"/></svg>')));
  await page.click('.drawing-open');
  await page.waitForSelector('#viewer-stage img.drawing');
  assert.ok(await page.isHidden('#viewer-next'), 'a drawing opens alone');
  await page.click('#viewer-in');
  assert.equal(await page.textContent('#viewer-scale'), '150%');
  await page.click('#viewer-close');
  assert.deepEqual(errors, []);
});
