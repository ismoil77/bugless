// richLines from the page's scripts (page.html and page/*.js), run against a minimal DOM stub
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8');
// The scripts page.html loads from page/, in its order.
const files = [...html.matchAll(/<script src="page\/([a-z0-9-]+\.js)"><\/script>/g)].map((m) => m[1]);
const src = files.map((f) => fs.readFileSync(path.join(__dirname, 'page', f), 'utf8')).join('\n');
const code = src.match(/const LIST_ITEM[\s\S]*?\n}\n/)[0];
const el = (tag, props, ...c) => ({ tag, c, append(...x) { this.c.push(...x); } });
const richLines = new Function('el', 'rich', code + 'return richLines;')(el, (t) => [t]);
const render = (t) => richLines(t).map((n) => n.tag + ':' + n.c.map((x) => (x.c ? x.c.join('') : x)).join('|'));

test('expect: "- " lines form one list, other lines stay separate', () => {
  assert.deepStrictEqual(render('Lead:\r\n- a\n\n- b c\r- \nEnd'), ['div:Lead:', 'ul:a|b c', 'div:- ', 'div:End']);
});

// The paste handler from the page: where a pasted file goes
const onPaste = (activeId, notesLast, { text = '', field = false } = {}) => {
  const handler = src.match(/addEventListener\('paste', ([\s\S]*?\n\})\);/)[1];
  const calls = [];
  new Function('activeId', 'notesLast', 'GENERAL', 'upload', 'return ' + handler)(activeId, notesLast, '_general', (id, f) => calls.push([id, f]))(
    { clipboardData: { files: ['f'], getData: () => text }, target: { matches: () => field }, preventDefault() {} });
  return calls;
};

test('paste: a file goes to the notes when they were used last, else to the open step', () => {
  assert.deepStrictEqual(onPaste('s1-1', true), [['_general', 'f']]);
  assert.deepStrictEqual(onPaste(undefined, true), [['_general', 'f']]);
  assert.deepStrictEqual(onPaste('s1-1', false), [['s1-1', 'f']]);
  assert.deepStrictEqual(onPaste(undefined, false), []);
});

test('paste: text copied with a picture of it stays text in a field', () => {
  assert.deepStrictEqual(onPaste('s1-1', false, { text: 'A1\tB1', field: true }), []);
  assert.deepStrictEqual(onPaste('s1-1', false, { text: 'A1\tB1' }), [['s1-1', 'f']]);
});

test('expect: dashes that are not list items stay text', () => {
  assert.deepStrictEqual(render('-5 °C\na - b'), ['div:-5 °C', 'div:a - b']);
  assert.deepStrictEqual(render(undefined), []);
});

test('page: every inline script parses', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length > 0);
  for (const s of scripts) assert.doesNotThrow(() => new Function(s));
});

test('page: it loads every script and the styles in page/, and each script parses', () => {
  const inDir = fs.readdirSync(path.join(__dirname, 'page'));
  assert.deepStrictEqual(files.slice().sort(), inDir.filter((f) => f.endsWith('.js')).sort());
  assert.ok(html.includes('<link rel="stylesheet" href="page/page.css">') && inDir.includes('page.css'));
  for (const f of files) assert.doesNotThrow(() => new Function(fs.readFileSync(path.join(__dirname, 'page', f), 'utf8')), f);
  assert.strictEqual(files.at(-1), 'init.js'); // the start runs after everything it calls is defined
});

test('page: the icon sprite has each id once, and every icon the scripts use is in it', () => {
  const ids = [...html.matchAll(/<symbol id="i-([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'no id twice');
  const all = html + src;
  const used = new Set([
    ...[...all.matchAll(/#i-([a-z0-9-]+)/g)].map((m) => m[1]),
    ...[...all.matchAll(/\bicon(?:\(|: )'([a-z0-9-]+)'/g)].map((m) => m[1]),
    ...[...all.matchAll(/(?:STATUS_ICON|TOAST_ICONS) = \{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map((x) => x[1])),
    ...[...all.matchAll(/thumbIcon\([^)]*\? '([a-z-]+)' : '([a-z-]+)'\)/g)].flatMap((m) => [m[1], m[2]]),
  ]);
  assert.ok(used.size > 20);
  for (const u of used) assert.ok(ids.includes(u), `icon i-${u} is in the sprite`);
});
