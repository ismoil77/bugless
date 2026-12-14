const list = document.getElementById('comments');
const total = document.getElementById('total');
const articleId = document.querySelector('section[data-article]').dataset.article;
const when = (iso) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

function item(c) {
  const li = document.createElement('li');
  li.innerHTML = '<div><b></b> <small></small> <small class="edited"></small></div><p class="text"></p><div class="actions"></div>';
  li.querySelector('b').textContent = c.author;
  li.querySelector('small').textContent = when(c.createdAt);
  li.querySelector('.edited').textContent = c.edited ? 'изменено' : '';
  li.querySelector('.text').textContent = c.text;
  const actions = li.querySelector('.actions');
  if (c.canEdit) {
    const b = document.createElement('button');
    b.textContent = 'Изменить';
    b.addEventListener('click', () => edit(li, c));
    actions.append(b);
  }
  if (c.canDelete) {
    const b = document.createElement('button');
    b.textContent = 'Удалить';
    b.addEventListener('click', () => remove(li, c));
    actions.append(b);
  }
  return li;
}

function edit(li, c) {
  const p = li.querySelector('.text');
  const area = document.createElement('textarea');
  area.maxLength = 500;
  area.value = c.text;
  const save = document.createElement('button');
  save.textContent = 'Сохранить';
  p.replaceWith(area);
  li.querySelector('.actions').replaceChildren(save);
  save.addEventListener('click', async () => {
    const res = await fetch('/api/comments/' + c.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: area.value }) });
    const data = await res.json();
    if (res.status === 403 && data.error === 'edit_window_closed') { toast('Время на изменение вышло'); li.replaceWith(item({ ...c, canEdit: false })); return; }
    if (!res.ok) { toast(data.error === 'empty' ? 'Комментарий пустой' : 'Не удалось сохранить'); return; }
    li.replaceWith(item(data));
  });
}

async function remove(li, c) {
  if (!confirm('Удалить комментарий?')) return;
  const res = await fetch('/api/comments/' + c.id, { method: 'DELETE' });
  if (!res.ok) return toast('Не удалось удалить');
  li.remove();
  total.textContent = Number(total.textContent) - 1;
}

for (const c of window.COMMENTS) list.append(item(c));

const form = document.getElementById('new');
if (form) {
  const area = form.elements.text;
  const send = form.querySelector('button');
  const count = document.getElementById('count');
  area.addEventListener('input', () => { count.textContent = `${area.value.length}/500`; send.disabled = !area.value.trim(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    send.disabled = true;
    const res = await fetch(`/api/articles/${articleId}/comments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: area.value }) });
    const data = await res.json();
    if (!res.ok) { toast(data.error === 'empty' ? 'Комментарий пустой' : 'Не удалось отправить'); send.disabled = false; return; }
    list.append(item(data));
    total.textContent = Number(total.textContent) + 1;
    area.value = '';
    count.textContent = '0/500';
  });
}
