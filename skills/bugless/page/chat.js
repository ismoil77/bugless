// Chat: the feed, the composer with commands, @people and #steps.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Chat
let unread = 0, unreadForMe = false; // unreadForMe: among them a mention, a direct message or a mark addressed to me
const feedIds = new Set();
function paintBadge() {
  const b = $('chat-badge');
  if (!unread) unreadForMe = false;
  b.hidden = !unread;
  b.textContent = unread > 9 ? '9+' : String(unread);
  b.classList.toggle('for-me', unreadForMe);
}
// "@Anna" in a text, as a whole name ("@Annabel" is someone else).
// Names may have spaces ("Ivan Petrov"): after "@", the longest name we know that the text starts with.
function knownNames() {
  return [...new Set([...people.map((p) => p.name), ...reviewsList.map((r) => r.name), myName(), runInfo.me].filter(Boolean))].sort((a, b) => b.length - a.length);
}
function nameAt(text) {
  const t = String(text).replace(/^@/, '');
  const hit = knownNames().find((n) => t.toLowerCase().startsWith(n.toLowerCase()) && !/[\p{L}\p{N}]/u.test(t.charAt(n.length)));
  if (hit) return { name: hit, rest: t.slice(hit.length).trim(), known: true };
  const m = t.match(/^([\p{L}\p{N}_.-]+)\s*([\s\S]*)$/u);
  return m ? { name: m[1], rest: m[2], known: false } : null;
}
const mentions = (text, name) => !!name && new RegExp('@' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu').test(text);
const chatUrl = () => 'chat' + (runInfo.guest ? '' : '?name=' + encodeURIComponent(myName()));
async function loadChat() {
  let list = [];
  try { marksDone = await (await fetch('marks', { cache: 'no-store' })).json(); } catch {}
  try { list = await (await fetch(chatUrl(), { cache: 'no-store' })).json(); } catch {}
  $('feed').replaceChildren();
  feedIds.clear();
  for (const m of list) addFeed(m, false);
  if (!list.length) $('feed').append(el('p', { class: 'empty' }, T.chatEmpty));
}
const timeOf = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
// Message text: `code`, names in «quotes», bare addresses and emails (copied on click), **bold**, #1.2 (a step: click opens it), #2 (a scenario), @Name.
function chatText(text) {
  const out = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(«[^«»\n]{1,120}»|“[^“”\n]{1,120}”|"[^"\n]{1,120}")|(https?:\/\/[^\s`<>«»"']+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)|#(\d+(?:\.\d+)?)\b|@([\p{L}\p{N}_.-]+)/gu;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(document.createTextNode(text.slice(last, m.index)));
    if (m[1]) out.push(chip(m[1].slice(1, -1)));
    else if (m[2]) out.push(el('b', {}, m[2].slice(2, -2)));
    else if (m[3]) out.push(document.createTextNode(m[3][0]), chip(m[3].slice(1, -1), 'name'), document.createTextNode(m[3].slice(-1)));
    else if (m[4]) {
      const value = m[4].replace(/[.,;:!?)\]»]+$/, ''); // the sentence's own punctuation stays text
      out.push(chip(value));
      re.lastIndex = m.index + value.length;
    } else if (m[5]) {
      const ref = m[5], step = stepByRef(ref), sc = !ref.includes('.') && scenarios[Number(ref) - 1];
      out.push(step || sc ? el('button', { class: 'ref', type: 'button', onclick: () => goRef(ref) }, '#' + ref) : document.createTextNode('#' + ref));
    } else out.push(el('span', { class: 'mention' }, '@' + m[6]));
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
  if (step) activate(step, false); // one smooth scroll below, not an instant one first
  target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (narrow()) document.body.classList.remove('chat-open');
}
function addFeed(m, live) {
  if (feedIds.has(m.id)) return;
  feedIds.add(m.id);
  $('feed').querySelector('.empty')?.remove();
  let node, addressed = false;
  if (m.kind === 'event') {
    if (m.status && els[m.step]) node = el('div', { class: 'ev' }, el('span', {}, T.evMark(m.from)), el('button', { class: 'ref', type: 'button', onclick: () => goRef(els[m.step].index) }, '#' + els[m.step].index), el('span', { class: 'pill ' + m.status }, T.tag[m.status]));
    else if (m.answer) node = el('div', { class: 'ev' }, ...(els[m.step] ? [el('span', {}, T.evAnswer('')), el('button', { class: 'ref', type: 'button', onclick: () => goRef(els[m.step].index) }, '#' + els[m.step].index)] : [el('span', {}, T.evAnswerGeneral)]));
    else if (m.assign) node = el('div', { class: 'ev' }, el('span', {}, T.evAssign(m.from, m.who, scNum(m.assign))));
    // A mark: the whole line (and its button) brings the mark back and scrolls to it.
    else if (m.ping) {
      node = el('div', { class: 'ev ping-ev' + (marksDone[m.id] ? ' done' : ''), 'data-id': m.id, onclick: () => showPing(m, true) }, el('span', {}, T.evPing(m.from, m.text)), el('button', { class: 'ref', type: 'button' }, T.pingShow));
      if (!live) showPing(m, false); // marks stay on the page until done
    }
    else if (m.kick !== undefined) node = el('div', { class: 'ev' }, el('span', {}, m.kick ? T.evKick(m.from, m.who) : T.evUnkick(m.from, m.who)));
    else return;
    if (live && m.assign && isMe(m.who)) toast('info', T.youAssigned(scNum(m.assign)));
    if (live && m.ping) {
      showPing(m, false);
      const forMe = (m.notify || []).some(isMe); // a mark with @Name: that person gets it like a mention
      if (forMe && !isMe(m.from)) addressed = true;
      if (!isMe(m.from)) toast('info', m.claude ? T.claudeName : m.from, { person: m.claude ? 'Claude' : m.from, description: (forMe ? T.toastMarkYou : T.toastMark) + (m.text ? ': ' + m.text : ''), duration: forMe ? 15000 : 10000, action: { label: T.pingShow, run: () => showPing(m, true) } });
    }
  } else {
    const mine = isMe(m.from) && !m.claude;
    node = el('div', { class: 'msg' + (m.claude ? ' claude' : '') + (mine ? ' mine' : '') },
      avatar(m.claude ? 'Claude' : m.from, 'sm'),
      el('div', { class: 'b' },
        el('div', { class: 'h' }, el('b', {}, m.claude ? T.claudeName : m.from), m.to ? el('span', { class: 'dm' }, isMe(m.to) ? T.dmLabel : T.dmTo(m.to)) : null, el('time', {}, timeOf(m.at))),
        m.claude && m.re ? el('div', { class: 're' }, '↳ ' + (m.asker ? m.asker + ': ' : '') + m.re.slice(0, 140)) : null,
        el('div', { class: 'tx' }, ...(m.claude ? claudeMsg(m.text) : chatText(m.text)))));
    if (live && !mine) {
      if (m.to && isMe(m.to)) (addressed = true, toast('info', m.from, { person: m.from, description: T.toastDm + ': ' + m.text.slice(0, 120) }));
      else if (mentions(m.text, myName())) (addressed = true, toast('info', m.from, { person: m.from, description: T.toastMention + ': ' + m.text.slice(0, 120) }));
    }
  }
  const feed = $('feed');
  const atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
  feed.append(node);
  if (atEnd || !live || isMe(m.from)) feed.scrollTop = feed.scrollHeight;
  if (live && !isMe(m.from) && narrow() && !document.body.classList.contains('chat-open')) (unread++, (unreadForMe ||= addressed), paintBadge());
}

// The composer: commands, @people, #steps, each with a menu as you type (suggest.js: like Slack and Discord, the menu filters
// by what follows the sign, arrows pick, Enter or Tab puts it in). Each command has Russian and English words.
const CMDS = [
  ['claude', ['клод'], ['claude']], ['why', ['почему'], ['why']], ['bug', ['баг'], ['bug']], ['expect', ['должно'], ['expect', 'should']],
  ['visual', ['визуализируй', 'схема', 'нарисуй'], ['visual', 'visualize', 'draw']], ['fix', ['почини'], ['fix']], ['idea', ['лучше'], ['idea', 'better']],
  ['go', ['шаг'], ['go', 'step']], ['take', ['беру', 'взять'], ['take']], ['give', ['поручить', 'дать'], ['give']], ['dm', ['лс', 'лично'], ['dm', 'direct']],
  ['mark', ['метка', 'отметить'], ['mark', 'ping']], ['kick', ['отключить', 'выгнать'], ['kick', 'remove'], 'owner'],
];
const cmdOf = (word) => CMDS.find(([c, ru, en]) => c === word || ru.includes(word) || en.includes(word))?.[0];
const chatCommands = () => CMDS.filter((c) => !(c[3] === 'owner' && runInfo.guest))
  .map(([id, ru, en]) => ({ id, words: LANG === 'ru' ? [...ru, ...en] : [...en, ...ru], label: T.cmd[id][0], hint: T.cmd[id][1], icon: KIND_ICON[id] }));
function mentionInto(text) {
  const t = $('chat-input');
  t.value = (t.value && !/\s$/.test(t.value) ? t.value + ' ' : t.value) + text;
  if (narrow()) document.body.classList.add('chat-open');
  t.focus();
}
function setupComposer() {
  const t = $('chat-input');
  const grow = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 128) + 'px'; };
  attachSuggest(t, { commands: chatCommands, people: { claude: true }, refs: true, placement: 'top-start' });
  t.addEventListener('input', grow);
  t.addEventListener('keydown', (e) => {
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
  const m = text.match(/^\/([\p{L}-]+)\s*([\s\S]*)$/u);
  const claudeAt = /^@claude\b\s*/i;
  if (!m) return claudeAt.test(text) ? { text, ask: { step: GENERAL, kind: 'free', text: text.replace(claudeAt, '') } } : { text };
  const cmd = cmdOf(m[1].toLowerCase()), rest = m[2].trim();
  const ref = rest.match(/^#?(\d+(?:\.\d+)?)\b\s*/), step = ref && stepByRef(ref[1]);
  const done = () => { t.value = ''; t.dispatchEvent(new Event('input')); return null; };
  switch (cmd) {
    case 'claude': return rest ? { text: '@Claude ' + rest, ask: { step: GENERAL, kind: 'free', text: rest } } : (toast('info', T.cmdUsage('/' + m[1] + ' ' + T.textWord)), null);
    case 'why': case 'bug': case 'fix': case 'idea': case 'expect': case 'visual': {
      if (ref && !step) return toast('info', T.noStep(ref[1])), null;
      const q = (step ? rest.slice(ref[0].length) : rest) || T.askKinds[cmd];
      return { text: `@Claude ${step ? '#' + els[step].index + ' ' : ''}${T.askKinds[cmd]} ${q === T.askKinds[cmd] ? '' : q}`.trim(), ask: { step: step || GENERAL, kind: cmd, text: q } };
    }
    case 'go': return ref ? (goRef(ref[1]), done()) : (toast('info', T.cmdUsage('/' + m[1] + ' #1.2')), null);
    case 'mark': return setPinging(true), done();
    case 'kick': {
      const who = nameAt(rest);
      if (runInfo.guest) return toast('info', T.onlyOwnerKick), null;
      return who && !who.rest ? (kick(who.name, true), done()) : (toast('info', T.cmdUsage('/' + m[1] + ' @' + T.nameWord)), null);
    }
    case 'take': {
      const sc = ref && scenarios[parseInt(ref[1], 10) - 1];
      return sc ? (assign(sc.id, myName(), true), done()) : (toast('info', T.cmdUsage('/' + m[1] + ' #1')), null);
    }
    case 'give': {
      const sc = ref && scenarios[parseInt(ref[1], 10) - 1], who = ref && nameAt(rest.slice(rest.indexOf(ref[0]) + ref[0].length).trim());
      return sc && who ? (giveScenario(sc.id, who.name), done()) : (toast('info', T.cmdUsage('/' + m[1] + ' #1 @' + T.nameWord)), null);
    }
    case 'dm': {
      const who = nameAt(rest);
      if (who && who.rest && !who.known) toast('warning', T.dmUnknown(who.name)); // sent, but nobody by that name has been here
      return who && who.rest ? { text: who.rest, to: who.name } : (toast('info', T.cmdUsage('/' + m[1] + ' @' + T.nameWord + ' ' + T.textWord)), null);
    }
    default: return { text };
  }
}
