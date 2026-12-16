// Saving and finishing: localStorage and the server, uploads, finish(); keys, paste and drop on the page.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- saving: localStorage at once, server debounced; the newer updatedAt wins on load
const storeKey = () => 'bugless:' + runName + (reviewer ? ':' + reviewer : '');
function changed() {
  results.finished = false;
  results.updatedAt = new Date().toISOString();
  if (activeId) results.current = activeId; // "who checks what" shows it
  if (!runInfo.guest && myName()) results.reviewer = myName();
  sendPresence();
  localStorage.setItem(storeKey(), JSON.stringify(results));
  finishArmed = false;
  $('finish').classList.remove('armed');
  paintHeader();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 300);
}

function put(path, body) {
  return fetch(path, { method: 'PUT', body, headers: { 'X-Bugless-Run': runName } });
}

async function flush() {
  if (foreign || document.body.classList.contains('finished')) return false; // the run is over; a late save has nowhere to go
  let r;
  try {
    r = await put('results.json', JSON.stringify(results));
  } catch {
    setBanner('offline');
    return false;
  }
  if (r.status === 409) return setBanner('foreign'), false;
  // The server answered but could not save (a full disk, say): telling the user it is unreachable would send them to resume for nothing.
  if (!r.ok) return setBanner('saveFailed', `${r.status} ${await r.text()}`), false;
  setBanner(null);
  return true;
}

let saveFailing = false;
function setBanner(kind, detail = '') {
  if (kind === 'foreign') foreign = true;
  if (!kind && offline) toast('success', T.reconnected);
  if (!kind && saveFailing) toast('success', T.savedAgain);
  offline = kind === 'offline';
  saveFailing = kind === 'saveFailed';
  $('banner').classList.toggle('on', !!kind || foreign);
  $('banner-text').textContent = foreign ? T.foreign : kind ? T[kind] + (detail ? ': ' + detail : '') : '';
  clearInterval(retryTimer);
  if (offline || saveFailing) retryTimer = setInterval(flush, 3000);
}

async function upload(id, file) {
  id ??= GENERAL;
  if (offline || foreign) return setBanner(foreign ? 'foreign' : 'offline');
  const fromName = /\.([\w]{1,8})$/.exec(file.name || '');
  const ext = (fromName ? fromName[1] : (file.type.split('/')[1] || 'bin').replace(/^x-/, '').replace(/\W/g, '')).toLowerCase();
  const name = `${(id === GENERAL ? 'note' : id).replace(/[^\w-]/g, '_')}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const label = file.name || name;
  const tid = toast('default', T.uploading, { description: label, progress: 0, duration: Infinity });
  let r;
  uploading++;
  try {
    r = await putWithProgress('media/' + name, file, (p) => toast('default', T.uploading, { id: tid, description: label, progress: p, duration: Infinity }));
  } catch {
    uploading--;
    setBanner('offline');
    return toast('error', T.uploadFailed, { id: tid, description: label });
  }
  uploading--;
  if (r.status === 409) return dismissToast(tid), setBanner('foreign');
  if (!r.ok) return toast('error', T.uploadFailed, { id: tid, description: `${label}: ${r.status} ${r.text}` });
  setMedia(id, [...mediaOf(id), 'media/' + name]);
  paintMedia(id);
  changed();
  toast('success', T.attached, { id: tid, description: `${id === GENERAL ? T.general : `${T.step} ${els[id].index}`}: ${label}` }); // says where it went: a paste picks the target itself
}

// fetch cannot report upload progress; XHR can.
function putWithProgress(path, body, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', path);
    x.setRequestHeader('X-Bugless-Run', runName);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => resolve({ status: x.status, ok: x.status >= 200 && x.status < 300, text: x.responseText });
    x.onerror = () => reject(new Error('network'));
    x.send(body);
  });
}

async function finish() {
  // Finishing stops the server, which would cut an upload in progress and lose the file.
  if (uploading) return toast('warning', T.waitUploads);
  if (!finishArmed) return openReview();
  finishArmed = false;
  clearTimeout(saveTimer);
  results.finished = true;
  results.updatedAt = new Date().toISOString();
  localStorage.setItem(storeKey(), JSON.stringify(results));
  if (!(await flush())) { results.finished = false; return toast('error', T.finishFailed); }
  clearInterval(retryTimer);
  $('done-strip').append(...[...$('top-strip').children].map((c) => el('span', { class: c.className })));
  document.body.classList.add('finished');
  window.scrollTo(0, 0);
}

function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('bugless:theme', dark ? 'dark' : 'light');
  paintTheme();
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('#chatp')) return; // the chat has its own keys
  if (!activeId || document.body.classList.contains('finished') || document.querySelector('dialog[open]')) return;
  const inField = e.target.matches('textarea, input');
  if (inField) {
    if (e.key === 'Escape') e.target.blur();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.blur(); move(1); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // A Latin letter is taken as typed (QWERTY, Dvorak, AZERTY); on other layouts (Cyrillic…) the key's QWERTY position stands in.
  const k = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
  if (k === 'f') { e.preventDefault(); return setFocus(!document.body.classList.contains('focus')); }
  if (k === 'g') { e.preventDefault(); return goGeneral(); }
  if (k === 'j' || e.key === 'ArrowDown') { e.preventDefault(); move(1); }
  else if (k === 'k' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
  else if (KEY_STATUS[k]) { e.preventDefault(); setStatus(activeId, KEY_STATUS[k]); } // setStatus may focus the comment, and the key would be typed into it
  else if (k === 'c') { e.preventDefault(); els[activeId].comment.focus(); }
  else if (k === 'o') { const url = safeUrl(findStep(activeId).url); if (url) window.open(url, '_blank', 'noopener'); }
});

document.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])];
  // Spreadsheets and word processors copy text together with a picture of it: in a field the text is what was meant.
  if (e.target.matches?.('textarea, input') && e.clipboardData.getData('text/plain')) return;
  if (!files.length || (!notesLast && !activeId)) return;
  e.preventDefault();
  files.forEach((f) => upload(notesLast ? GENERAL : activeId, f));
});
for (const type of ['pointerdown', 'focusin']) document.addEventListener(type, (e) => { notesLast = !!e.target.closest?.('.general'); });
// Files dropped outside a step or the general notes should not navigate the tab away.
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());

const findStep = (id) => steps.scenarios.flatMap((s) => s.steps).find((s) => s.id === id);
