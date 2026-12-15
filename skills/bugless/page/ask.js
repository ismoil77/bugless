// Ask Claude: questions on a step, answers, the wait bubble, follow-ups.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Ask Claude: questions go to asks/ on the server; the session waits on them (server.js --wait) and writes answers back.
const asks = new Map(); // step id -> { thread }
let askPoll;
async function postAsk(step, kind, q) {
  await flush(); // Claude should read the latest status and comment before the question wakes it
  try {
    const r = await fetch('asks/' + Date.now() + '-' + step + '.json', { method: 'PUT', headers: { 'X-Bugless-Run': runName },
      body: JSON.stringify({ step, kind, text: q }) });
    if (!r.ok) throw new Error(r.status);
    return true;
  } catch {
    toast('error', T.askFailed);
    return false;
  }
}
// Under the last answer: one-click follow-ups. Claude gets the earlier questions and answers on the step with them.
const followUps = (step) => el('div', { class: 'follow' }, el('span', { class: 'hint' }, T.followHint),
  ...Object.entries(T.followKinds).map(([k, label]) => el('button', { class: 'chip', type: 'button',
    onclick: async (e) => { e.currentTarget.disabled = true; if (await postAsk(step, k, label)) refreshAsks(); } }, label)));

// What "/" offers in the ask box: the kinds of question, by Russian and English words. Picking one is like pressing its chip.
const ASK_CMDS = [
  ['why', ['почему'], ['why']], ['bug', ['баг'], ['bug']], ['expect', ['должно'], ['expect', 'should']],
  ['visual', ['визуализируй', 'схема', 'нарисуй'], ['visual', 'visualize', 'draw']], ['fix', ['почини'], ['fix']], ['idea', ['лучше'], ['idea', 'better']],
  ['unclear', ['непонял', 'не-понял', 'неясно'], ['unclear']], ['more', ['подробнее'], ['more']], ['rephrase', ['по-другому', 'иначе'], ['rephrase', 'differently']],
];
const KIND_ICON = { claude: 'spark', why: 'note', bug: 'bang', expect: 'check', visual: 'pen', fix: 'flag', idea: 'spark', unclear: 'alert', more: 'expand', rephrase: 'undo',
  go: 'right', take: 'take', give: 'share', dm: 'send', mark: 'mark', kick: 'x' };
const askKindLabel = (k) => T.askKinds[k] || T.followKinds[k] || k;
const askKindOf = (word) => ASK_CMDS.find(([, ru, en]) => ru.includes(word) || en.includes(word))?.[0];
const askCommands = () => ASK_CMDS.map(([id, ru, en]) => ({ id, words: LANG === 'ru' ? [...ru, ...en] : [...en, ...ru], label: askKindLabel(id), hint: T.askCmd[id], icon: KIND_ICON[id] }));

function askBlock(st) {
  let kind = 'free';
  const text = el('textarea', { placeholder: st.id === GENERAL ? T.askPlaceholderGeneral : T.askPlaceholder, 'aria-label': T.ask });
  const thread = el('div', { class: 'thread', 'aria-live': 'polite' });
  const prefills = new Set(Object.values(T.askPrefill));
  const kindPill = el('span', { class: 'ask-kind', hidden: true });
  // One place sets the kind: a chip, a "/" command, a "/word" typed at the start and sent.
  const setKind = (k) => {
    kind = k;
    chips.forEach((c) => c.classList.toggle('on', c === chipFor[k]));
    kindPill.hidden = k === 'free';
    kindPill.replaceChildren(...(k === 'free' ? [] : [icon(KIND_ICON[k] || 'spark'), el('span', {}, askKindLabel(k)),
      el('button', { type: 'button', class: 'ask-kind-x', title: T.askKindClear, onclick: () => (setKind('free'), text.focus()) }, icon('x'))]));
    root.dataset.kind = k;
  };
  const chips = Object.entries(T.askKinds).map(([k, label]) => el('button', { class: 'chip', type: 'button', onclick: () => {
    setKind(k);
    root.classList.add('open');
    if (!text.value.trim() || prefills.has(text.value.trim())) text.value = T.askPrefill[k]; // never over what was typed
    text.focus();
  } }, label));
  const chipFor = Object.fromEntries(Object.keys(T.askKinds).map((k, i) => [k, chips[i]]));
  const send = async () => {
    let q = text.value.trim(), k = kind;
    const typed = q.match(/^\/([\p{L}-]+)(?:\s+([\s\S]*))?$/u), typedKind = typed && askKindOf(typed[1].toLowerCase());
    if (typedKind) (k = typedKind, (q = (typed[2] || '').trim()));
    if (!q && k !== 'free') q = T.askPrefill[k] || askKindLabel(k);
    if (!q) return text.focus();
    if (!(await postAsk(st.id, k, q))) return;
    text.value = '';
    setKind('free');
    toast('success', T.askSent, { duration: 2500, icon: 'send' });
    refreshAsks();
  };
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); send(); }
  });
  attachSuggest(text, { commands: askCommands, onCommand: (it) => setKind(it.id), people: true, refs: true, placement: 'bottom-start' });
  const copy = () => navigator.clipboard.writeText(promptFor(st, text.value.trim())).then(() => toast('success', T.promptCopied, { duration: 2000, icon: 'copy' }), () => {});
  const root = el('div', { class: 'ask' },
    el('div', { class: 'ask-head' },
      el('button', { class: 'label chip', type: 'button', onclick: () => { root.classList.toggle('open'); if (root.classList.contains('open')) text.focus(); } }, icon('spark'), T.ask),
      ...chips),
    el('div', { class: 'ask-form' }, text,
      el('div', { class: 'ask-actions' }, kindPill, el('span', { class: 'ask-hint' }, T.askHint), el('span', { class: 'spacer' }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: copy }, icon('copy'), T.askCopy),
        el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: send }, icon('send'), T.askSend))),
    claudeLine(), thread);
  asks.set(st.id, { thread, setKind, text, send });
  return root;
}

// Answers are short Markdown: code fences, **bold**, `code` and "- " lists; everything still goes through textContent.
function md(text) {
  const out = [];
  const langs = [...String(text).matchAll(/```([\w-]*)/g)].map((m) => m[1].toLowerCase());
  String(text).split(/```[\w-]*\n?/).forEach((part, i) => {
    // A ```svg block is a picture Claude drew. As an <img> it cannot run scripts or load anything.
    if (i % 2 === 1 && langs[i - 1] === 'svg' && /^\s*<svg[\s>]/.test(part))
      return out.push(el('img', { class: 'answer-svg', alt: '', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(part) }));
    if (i % 2 === 1) return out.push(el('pre', { class: 'answer-code' }, part.replace(/\n$/, '')));
    part.split('**').forEach((bit, j) => {
      const nodes = rich(bit.replace(/^- /gm, '• '));
      out.push(...(j % 2 ? [el('strong', {}, ...nodes)] : nodes));
    });
  });
  return out;
}

// A ready prompt with everything about the step, for pasting into any chat with Claude.
function promptFor(st, question) {
  const r = results.steps[st.id] || {};
  const general = st.id === GENERAL;
  return [
    `Feature: ${steps.title}` + (steps.summary ? ` (${steps.summary})` : ''),
    general ? `General notes about the whole feature: ${r.comment || '-'}` : `Step ${els[st.id].index}: ${st.do}`,
    general ? null : `Expected: ${st.expect}`,
    st.url ? `Page: ${st.url}` : null,
    general ? null : `My result: ${r.status ? T.tag[r.status] : '-'}` + (r.comment ? `. Comment: ${r.comment}` : ''),
    r.media?.length ? `Screenshots: ${r.media.join(', ')} (in the run folder ${runName})` : null,
    '',
    question || T.askPrefill.why,
  ].filter((x) => x !== null).join('\n');
}

// A question without an answer yet: who has it, for how long, and what Claude is doing (reads a file, searches).
function waitBubble(a) {
  if (claudeNow === 'off' && !a.progress) return el('div', { class: 'bubble wait' }, T.askWaitOff);
  if (!a.progress) return el('div', { class: 'bubble wait' }, claudeNow === 'auto' && !a.seen ? T.askQueued : T.askWait);
  const b = el('div', { class: 'bubble wait', 'data-started': String(a.progress.started), 'data-note': a.progress.note === 'starting' ? '' : a.progress.note });
  tickWait(b);
  return b;
}
function tickWait(b) {
  const s = Math.max(0, Math.round((Date.now() - Number(b.dataset.started)) / 1000));
  b.textContent = T.askThinking(s) + (b.dataset.note ? ' · ' + b.dataset.note : '');
}
setInterval(() => document.querySelectorAll('.bubble.wait[data-started]').forEach(tickWait), 1000);

async function refreshAsks() {
  let list;
  clearTimeout(askPoll);
  try {
    list = await (await fetch('asks', { cache: 'no-store' })).json();
  } catch {
    askPoll = setTimeout(refreshAsks, 5000); // the server may be restarting (resume): keep trying
    return;
  }
  const byStep = new Map();
  for (const a of list) (byStep.get(a.step) || byStep.set(a.step, []).get(a.step)).push(a);
  for (const [stepId, { thread }] of asks) {
    const items = byStep.get(stepId) || [];
    const last = items[items.length - 1];
    thread.replaceChildren(...items.flatMap((a) => [
      el('div', { class: 'bubble q' }, ...present(a.from ? el('span', { class: 'from' }, a.from) : null, a.text)),
      a.answer ? el('div', { class: 'bubble a' + (a.answer.startsWith('⚠') ? ' failed' : '') }, ...md(a.answer.trim())) : waitBubble(a),
    ]), ...(last && last.answer && !last.answer.startsWith('⚠') ? [followUps(stepId)] : []));
  }
  if (list.some((a) => !a.answer)) askPoll = setTimeout(refreshAsks, live ? 10000 : 2500); // the event stream says when an answer comes
}
