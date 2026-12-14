const list = document.getElementById('list');
const empty = document.getElementById('empty');
const total = document.getElementById('total');
const info = document.getElementById('page-info');
const prev = document.getElementById('prev');
const next = document.getElementById('next');
const form = document.getElementById('add');
const addBtn = document.getElementById('add-btn');
let page = Number(new URLSearchParams(location.search).get('page')) || 1;

function toast(text, action) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text + ' ';
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => { el.remove(); action.run(); };
    el.append(b);
  }
  document.body.append(el);
  setTimeout(() => el.remove(), 5000);
}

async function load() {
  const res = await fetch('/api/tasks?page=' + page);
  const data = await res.json();
  page = data.page;
  history.replaceState(null, '', page > 1 ? '?page=' + page : location.pathname);
  list.innerHTML = '';
  for (const t of data.items) list.append(row(t));
  empty.hidden = data.total > 0;
  total.textContent = data.total ? `Всего: ${data.total}` : '';
  document.getElementById('pager').hidden = data.pages < 2;
  info.textContent = `Стр. ${data.page} из ${data.pages}`;
  prev.disabled = data.page <= 1;
  next.disabled = data.page >= data.pages;
}

function row(t) {
  const li = document.createElement('li');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = t.done;
  box.onchange = () => fetch('/api/tasks/' + t.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ done: box.checked }) }).then(load);
  const title = document.createElement('span');
  title.textContent = t.title;
  if (t.done) title.style.textDecoration = 'line-through';
  title.ondblclick = () => edit(li, title, t);
  const del = document.createElement('button');
  del.textContent = 'Удалить';
  del.onclick = async () => {
    await fetch('/api/tasks/' + t.id, { method: 'DELETE' });
    await load();
    toast('Задача удалена', { label: 'Отменить', run: async () => { await fetch('/api/tasks/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) }); load(); } });
  };
  li.append(box, ' ', title, ' ', del);
  return li;
}

function edit(li, title, t) {
  const input = document.createElement('input');
  input.value = t.title;
  input.maxLength = 80;
  title.replaceWith(input);
  input.focus();
  input.onkeydown = async (e) => {
    if (e.key === 'Escape') return load();
    if (e.key !== 'Enter') return;
    const res = await fetch('/api/tasks/' + t.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: input.value }) });
    if (!res.ok) return toast((await res.json()).error);
    load();
  };
}

form.elements.title.addEventListener('input', () => { addBtn.disabled = !form.elements.title.value.trim(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  addBtn.disabled = true;
  const res = await fetch('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: form.elements.title.value }) });
  if (!res.ok) { toast((await res.json()).error); addBtn.disabled = false; return; }
  form.reset();
  page = 1;
  load();
});
prev.onclick = () => { page--; load(); };
next.onclick = () => { page++; load(); };
load();
