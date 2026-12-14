const groups = document.getElementById('groups');
const empty = document.getElementById('empty');
const form = document.getElementById('add');
const err = document.getElementById('err');
const tz = document.getElementById('tz');

function render({ items }) {
  groups.innerHTML = '';
  empty.hidden = items.length > 0;
  for (const g of ['Сегодня', 'Завтра', 'Позже']) {
    const mine = items.filter((r) => r.group === g);
    if (!mine.length) continue;
    const h = document.createElement('h2'); h.textContent = g; groups.append(h);
    const ul = document.createElement('ul');
    for (const r of mine) {
      const li = document.createElement('li');
      const [y, m, d] = r.day.split('-');
      li.textContent = `${g === 'Позже' ? `${d}.${m}.${y} ` : ''}${r.time} — ${r.title} `;
      const del = document.createElement('button');
      del.textContent = 'Удалить';
      del.onclick = async () => {
        if (!confirm('Удалить напоминание?')) return;
        render(await (await fetch('/api/reminders/' + r.id, { method: 'DELETE' })).json());
      };
      li.append(del);
      ul.append(li);
    }
    groups.append(ul);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.textContent = '';
  const res = await fetch('/api/reminders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: form.elements.title.value, at: form.elements.at.value }) });
  const out = await res.json();
  if (!res.ok) { err.textContent = out.error; return; }
  form.reset();
  render(out);
});

tz.addEventListener('change', async () => {
  render(await (await fetch('/api/me/tz', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tz: tz.value }) })).json());
});

fetch('/api/reminders').then((r) => r.json()).then(render);
