// Chat: the feed, the composer with commands, @people and #steps.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Chat
let unread = 0;
const feedIds = new Set();
function paintBadge() { const b = $('chat-badge'); b.hidden = !unread; b.textContent = unread > 9 ? '9+' : String(unread); }
async function loadChat() {
  let list = [];
  try { list = await (await fetch('chat' + (runInfo.guest ? '' : '?name=' + encodeURIComponent(myName())), { cache: 'no-store' })).json(); } catch {}
  $('feed').replaceChildren();
  feedIds.clear();
  for (const m of list) addFeed(m, false);
  if (!list.length) $('feed').append(el('p', { class: 'empty' }, T.chatEmpty));
}
const timeOf = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
// Message text: `code`, **bold**, #1.2 (a step: click opens it), #2 (a scenario), @Name.
function chatText(text) {
  const out = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|#(\d+(?:\.\d+)?)\b|@([\p{L}\p{N}_.-]+)/gu;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(document.createTextNode(text.slice(last, m.index)));
    if (m[1]) out.push(el('code', {}, m[1].slice(1, -1)));
    else if (m[2]) out.push(el('b', {}, m[2].slice(2, -2)));
    else if (m[3]) {
      const ref = m[3], step = stepByRef(ref), sc = !ref.includes('.') && scenarios[Number(ref) - 1];
      out.push(step || sc ? el('button', { class: 'ref', type: 'button', onclick: () => goRef(ref) }, '#' + ref) : document.createTextNode('#' + ref));
    } else out.push(el('span', { class: 'mention' }, '@' + m[4]));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(document.createTextNode(text.slice(last)));
  return out;
}
// Claude in the chat: code blocks and drawn ```svg pictures, the rest as a chat message (with #1.2 links).
function claudeMsg(text) {
  const langs = [...String(text).matchAll(/```([\w-]*)/g)].map((m) => m[1].toLowerCase());
  return String(text).split(/```[\w-]*\n?/).flatMap((part, i) => i % 2 === 0 ? chatText(part)
    : langs[i - 1] === 'svg' && /^\s*<svg[\s>]/.test(part) ? [el('img', { class: 'answer-svg', alt: '', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(part) })]
    : [el('pre', { class: 'answer-code' }, part.replace(/\n$/, ''))]);
}
function goRef(ref) {
  const step = stepByRef(ref);
  const target = step ? els[step].root : scenarios[Number(ref) - 1]?.root;
  if (!target) return toast('info', T.noStep(ref));
  if (step) activate(step);
  target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (narrow()) document.body.classList.remove('chat-open');
}
function addFeed(m, live) {
  if (feedIds.has(m.id)) return;
  feedIds.add(m.id);
  $('feed').querySelector('.empty')?.remove();
  let node;
  if (m.kind === 'event') {
    if (m.status && els[m.step]) node = el('div', { class: 'ev' }, el('span', {}, T.evMark(m.from, '')), el('button', { class: 'ref', type: 'button', onclick: () => goRef(els[m.step].index) }, '#' + els[m.step].index), el('span', { class: 'pill ' + m.status }, T.tag[m.status]));
    else if (m.answer) node = el('div', { class: 'ev' }, ...(els[m.step] ? [el('span', {}, T.evAnswer('')), el('button', { class: 'ref', type: 'button', onclick: () => goRef(els[m.step].index) }, '#' + els[m.step].index)] : [el('span', {}, T.evAnswerGeneral)]));
    else if (m.assign) node = el('div', { class: 'ev' }, el('span', {}, T.evAssign(m.from, m.who, scNum(m.assign))));
    // A mark: the whole line (and its button) brings the mark back and scrolls to it.
    else if (m.ping) node = el('div', { class: 'ev ping-ev', onclick: () => showPing(m, true) }, el('span', {}, T.evPing(m.from, m.text)), el('button', { class: 'ref', type: 'button' }, T.pingShow));
    else if (m.kick !== undefined) node = el('div', { class: 'ev' }, el('span', {}, m.kick ? T.evKick(m.from, m.who) : T.evUnkick(m.from, m.who)));
    else return;
    if (live && m.assign && isMe(m.who)) toast('info', T.youAssigned(scNum(m.assign)));
    if (live && m.ping) { showPing(m, false); if (!isMe(m.from)) toast('info', T.pinged(m.from), { description: m.text || '', icon: 'mark', duration: 10000, action: { label: T.pingShow, run: () => showPing(m, true) } }); }
  } else {
    const mine = isMe(m.from) && !m.claude;
    node = el('div', { class: 'msg' + (m.claude ? ' claude' : '') + (mine ? ' mine' : '') },
      el('span', { class: 'av', style: `background:${m.claude ? 'var(--accent)' : colorOf(m.from)}` }, m.claude ? 'C' : initials(m.from)),
      el('div', { class: 'b' },
        el('div', { class: 'h' }, el('b', {}, m.claude ? T.claudeName : m.from), m.to ? el('span', { class: 'dm' }, isMe(m.to) ? T.dmLabel : T.dmTo(m.to)) : null, el('time', {}, timeOf(m.at))),
        m.claude && m.re ? el('div', { class: 're' }, '↳ ' + (m.asker ? m.asker + ': ' : '') + m.re.slice(0, 140)) : null,
        el('div', { class: 'tx' }, ...(m.claude ? claudeMsg(m.text) : chatText(m.text)))));
    if (live && !mine) {
      if (m.to && isMe(m.to)) toast('info', T.dmGot(m.from), { description: m.text.slice(0, 120) });
      else if (new RegExp('@' + myName().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu').test(m.text)) toast('info', T.mentioned(m.from), { description: m.text.slice(0, 120) });
    }
  }
  const feed = $('feed');
  const atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
  feed.append(node);
  if (atEnd || !live || isMe(m.from)) feed.scrollTop = feed.scrollHeight;
  if (live && !isMe(m.from) && narrow() && !document.body.classList.contains('chat-open')) (unread++, paintBadge());
}

// The composer: commands, @people, #steps, each with a menu as you type (like Slack and Discord: the menu filters
// by what follows the sign, arrows pick, Enter or Tab puts it in).
const CMDS = [
  ['claude', ['клод']], ['why', ['почему']], ['bug', ['баг']], ['expect', ['должно']], ['visual', ['схема', 'визуализируй']], ['fix', ['почини']], ['idea', ['лучше']],
  ['go', ['шаг']], ['take', ['беру']], ['give', ['поручить']], ['dm', ['лс', 'лично']],
];
const cmdOf = (word) => CMDS.find(([c, al]) => c === word || al.includes(word))?.[0];
let sugg = { items: [], at: 0, from: 0 };
function mentionInto(text) {
  const t = $('chat-input');
  t.value = (t.value && !/\s$/.test(t.value) ? t.value + ' ' : t.value) + text;
  if (narrow()) document.body.classList.add('chat-open');
  t.focus();
}
function suggestions(t) {
  const pos = t.selectionStart, before = t.value.slice(0, pos);
  let m = before.match(/^\/([\p{L}]*)$/u);
  if (m) return { from: 0, list: CMDS.filter(([c, al]) => [c, ...al].some((w) => w.startsWith(m[1].toLowerCase())))
    .map(([c, al]) => ({ label: '/' + (LANG === 'ru' ? al[0] : c), hint: T.cmd[c][0] + ' · ' + T.cmd[c][1], put: '/' + (LANG === 'ru' ? al[0] : c) + ' ' })) };
  m = before.match(/(^|\s)@([\p{L}\p{N}_.-]*)$/u);
  if (m) {
    const who = ['Claude', ...new Set([...people.map((p) => p.name), ...reviewsList.map((r) => r.name)].filter((n) => !isMe(n) && n.toLowerCase() !== 'claude'))];
    return { from: pos - m[2].length - 1, list: who.filter((n) => n.toLowerCase().startsWith(m[2].toLowerCase())).map((n) => ({ label: '@' + n, hint: n === 'Claude' ? T.cmd.claude[1] : '', put: '@' + n + ' ' })) };
  }
  m = before.match(/(^|\s)#([\d.]*)$/u);
  if (m) {
    const scs = steps.scenarios.map((sc, i) => ({ ref: String(i + 1), hint: T.refScenario + ': ' + sc.title }));
    const sts = order.map((id) => ({ ref: els[id].index, hint: String(findStep(id)?.do || '').replace(/`/g, '') }));
    return { from: pos - m[2].length - 1, list: [...scs, ...sts].filter((x) => x.ref.startsWith(m[2]))
      .map((x) => ({ label: '#' + x.ref, hint: x.hint, put: '#' + x.ref + ' ' })).slice(0, 30) };
  }
  return null;
}
function paintSuggest() {
  const box = $('suggest');
  box.hidden = !sugg.items.length;
  box.replaceChildren(...sugg.items.map((it, i) => el('button', { type: 'button', class: i === sugg.at ? 'on' : '', role: 'option',
    onmousedown: (e) => { e.preventDefault(); pick(i); } }, el('b', {}, it.label), it.hint ? el('span', {}, it.hint) : null)));
  box.children[sugg.at]?.scrollIntoView({ block: 'nearest' });
}
function pick(i) {
  const t = $('chat-input'), it = sugg.items[i];
  if (!it) return;
  t.value = t.value.slice(0, sugg.from) + it.put + t.value.slice(t.selectionStart);
  t.selectionStart = t.selectionEnd = sugg.from + it.put.length;
  sugg.items = [];
  paintSuggest();
  t.focus();
  t.dispatchEvent(new Event('input'));
}
function setupComposer() {
  const t = $('chat-input');
  const grow = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 128) + 'px'; };
  const refresh = () => { const s = suggestions(t); sugg = s ? { items: s.list, at: 0, from: s.from } : { items: [] }; paintSuggest(); };
  t.addEventListener('input', () => (grow(), refresh()));
  t.addEventListener('click', refresh);
  t.addEventListener('blur', () => setTimeout(() => ((sugg.items = []), paintSuggest()), 120));
  t.addEventListener('keydown', (e) => {
    if (sugg.items.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugg.at = (sugg.at + (e.key === 'ArrowDown' ? 1 : -1) + sugg.items.length) % sugg.items.length; return paintSuggest(); }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return pick(sugg.at); }
      if (e.key === 'Escape') { e.preventDefault(); sugg.items = []; return paintSuggest(); }
    }
    if (e.key === 'Escape') { t.blur(); document.body.classList.remove('chat-open'); }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); }
  });
  $('composer').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = t.value.trim();
    if (!text) return;
    const body = parseCommand(text);
    if (!body) return; // a local command (go, take, give), already done
    const r = await fetch('chat', { method: 'PUT', headers: { 'X-Bugless-Run': runName }, body: JSON.stringify({ name: myName(), ...body }) }).catch(() => null);
    if (!r || !r.ok) return toast('error', T.saveFailed);
    t.value = '';
    grow();
  });
}
// What a line means: a message, a direct message, a question to Claude (with a step), or a local action.
function parseCommand(text) {
  const t = $('chat-input');
  const m = text.match(/^\/([\p{L}]+)\s*([\s\S]*)$/u);
  const claudeAt = /^@claude\b\s*/i;
  if (!m) return claudeAt.test(text) ? { text, ask: { step: GENERAL, kind: 'free', text: text.replace(claudeAt, '') } } : { text };
  const cmd = cmdOf(m[1].toLowerCase()), rest = m[2].trim();
  const ref = rest.match(/^#?(\d+(?:\.\d+)?)\b\s*/), step = ref && stepByRef(ref[1]);
  const done = () => { t.value = ''; t.dispatchEvent(new Event('input')); return null; };
  switch (cmd) {
    case 'claude': return { text: '@Claude ' + rest, ask: { step: GENERAL, kind: 'free', text: rest } };
    case 'why': case 'bug': case 'fix': case 'idea': case 'expect': case 'visual': {
      if (ref && !step) return toast('info', T.noStep(ref[1])), null;
      const q = (step ? rest.slice(ref[0].length) : rest) || T.askKinds[cmd];
      return { text: `@Claude ${step ? '#' + els[step].index + ' ' : ''}${T.askKinds[cmd]} ${q === T.askKinds[cmd] ? '' : q}`.trim(), ask: { step: step || GENERAL, kind: cmd, text: q } };
    }
    case 'go': return ref ? (goRef(ref[1]), done()) : null;
    case 'take': {
      const sc = ref && scenarios[parseInt(ref[1], 10) - 1];
      return sc ? (assign(sc.id, myName(), true), done()) : (toast('info', T.cmdUsage('/' + m[1] + ' #1')), null);
    }
    case 'give': {
      const sc = ref && scenarios[parseInt(ref[1], 10) - 1], who = rest.match(/@?([\p{L}\p{N}_.-]+)\s*$/u);
      return sc && who ? (giveScenario(sc.id, who[1]), done()) : (toast('info', T.cmdUsage('/' + m[1] + ' #1 @' + T.nameWord)), null);
    }
    case 'dm': {
      const who = rest.match(/^@?([\p{L}\p{N}_.-]+)\s*([\s\S]*)$/u);
      return who && who[2] ? { text: who[2], to: who[1] } : (toast('info', T.cmdUsage('/' + m[1] + ' @' + T.nameWord + ' ' + T.textWord)), null);
    }
    default: return { text };
  }
}
