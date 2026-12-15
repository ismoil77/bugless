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

function askBlock(st) {
  let kind = 'free';
  const text = el('textarea', { placeholder: st.id === GENERAL ? T.askPlaceholderGeneral : T.askPlaceholder, 'aria-label': T.ask });
  const thread = el('div', { class: 'thread', 'aria-live': 'polite' });
  const chips = Object.entries(T.askKinds).map(([k, label]) => el('button', { class: 'chip', type: 'button', onclick: () => {
    kind = k;
    chips.forEach((c) => c.classList.toggle('on', c === chipFor[k]));
    root.classList.add('open');
    text.value = T.askPrefill[k];
    text.focus();
  } }, label));
  const chipFor = Object.fromEntries(Object.keys(T.askKinds).map((k, i) => [k, chips[i]]));
  const send = async () => {
    const q = text.value.trim();
    if (!q) return text.focus();
    if (!(await postAsk(st.id, kind, q))) return;
    text.value = '';
    kind = 'free';
    chips.forEach((c) => c.classList.remove('on'));
    toast('success', T.askSent, { duration: 2500, icon: 'send' });
    refreshAsks();
  };
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); send(); }
  });
  const copy = () => navigator.clipboard.writeText(promptFor(st, text.value.trim())).then(() => toast('success', T.promptCopied, { duration: 2000, icon: 'copy' }), () => {});
  const root = el('div', { class: 'ask' },
    el('div', { class: 'ask-head' },
      el('button', { class: 'label chip', type: 'button', onclick: () => { root.classList.toggle('open'); if (root.classList.contains('open')) text.focus(); } }, icon('spark'), T.ask),
      ...chips),
    el('div', { class: 'ask-form' }, text,
      el('div', { class: 'ask-actions' }, T.askHint, el('span', { class: 'spacer' }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: copy }, icon('copy'), T.askCopy),
        el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: send }, icon('send'), T.askSend))),
    claudeLine(), thread);
  asks.set(st.id, { thread });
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
