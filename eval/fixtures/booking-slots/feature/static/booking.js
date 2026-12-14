// Booking page: day tabs, slots of the chosen day, and «Мои записи» for clients.
const $ = (id) => document.getElementById(id);
const MANAGER = window.ROLE === 'manager';
const CANCEL_BEFORE = 2 * 60 * 60 * 1000;
let data = null;
let loadedAt = 0;
let current = 0;

// The server's clock, which the slots are in.
const serverNow = () => data.now + (Date.now() - loadedAt);

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  Object.assign(e, attrs);
  e.append(...kids);
  return e;
};
const slotLabel = (s, day) => `${s.time}, ${day.label}`;

async function call(method, url, body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const out = await res.json().catch(() => ({}));
  return { ok: res.ok, out };
}

function renderTabs() {
  const tabs = $('tabs');
  tabs.innerHTML = '';
  data.days.forEach((day, i) => {
    const b = el('button', { type: 'button', textContent: day.label, className: i === current ? 'tab active' : 'tab' });
    b.setAttribute('aria-pressed', String(i === current));
    b.addEventListener('click', () => { current = i; render(); });
    tabs.append(b);
  });
}

function clientRow(s, day) {
  const row = el('div', { className: 'slot' }, el('b', { textContent: s.time }), ' ');
  if (s.mine) {
    row.append(el('span', { textContent: 'Вы записаны' }));
  } else if (s.free <= 0) {
    row.append(el('button', { type: 'button', textContent: 'Мест нет', disabled: true }), ' ');
    if (s.waitlisted) row.append(el('span', { textContent: 'Вы в листе ожидания' }));
    else {
      const w = el('button', { type: 'button', textContent: 'В лист ожидания' });
      w.addEventListener('click', async () => {
        const { ok, out } = await call('POST', '/api/booking/waitlist', { slot: s.id });
        toast(ok ? 'Вы в листе ожидания' : out.error);
        load();
      });
      row.append(w);
    }
  } else {
    const b = el('button', { type: 'button', textContent: 'Записаться' });
    b.addEventListener('click', async () => {
      b.disabled = true;
      const { ok, out } = await call('POST', '/api/booking', { slot: s.id });
      toast(ok ? `Вы записаны на ${slotLabel(s, day)}` : out.error);
      load();
    });
    row.append(el('span', { textContent: `Свободно: ${s.free}` }), ' ', b);
  }
  return row;
}

function managerRow(s, day) {
  const row = el('div', { className: 'slot' }, el('b', { textContent: s.time }), ' ', el('span', { textContent: s.free > 0 ? `Свободно: ${s.free}` : 'Мест нет' }));
  const list = el('ul');
  s.booked.forEach((b) => {
    const x = el('button', { type: 'button', textContent: 'Отменить' });
    x.addEventListener('click', () => cancel(b.id, `${b.name}, ${slotLabel(s, day)}`));
    list.append(el('li', {}, b.name, ' ', x));
  });
  if (s.booked.length) row.append(list);
  if (s.waiting.length) row.append(el('div', { className: 'waiting', textContent: `Лист ожидания: ${s.waiting.join(', ')}` }));
  return row;
}

async function cancel(id, what) {
  if (!confirm(`Отменить запись: ${what}?`)) return;
  const { ok, out } = await call('DELETE', '/api/booking/' + id);
  toast(ok ? 'Запись отменена' : out.error);
  load();
}

function renderSlots() {
  const box = $('slots');
  box.innerHTML = '';
  const day = data.days[current];
  if (!day.slots.length) { box.append(el('p', { textContent: 'На сегодня свободного времени больше нет' })); return; }
  day.slots.forEach((s) => box.append(MANAGER ? managerRow(s, day) : clientRow(s, day)));
}

function renderMy() {
  const ul = $('my-list');
  if (!ul) return;
  ul.innerHTML = '';
  if (!data.my.length) { ul.append(el('li', { textContent: 'Записей нет' })); return; }
  data.my.forEach((b) => {
    const li = el('li', {}, el('b', { textContent: b.label }));
    if (b.fromWaitlist) li.append(' ', el('small', { textContent: 'из листа ожидания' }));
    li.append(' ');
    if (b.start - serverNow() >= CANCEL_BEFORE) {
      const x = el('button', { type: 'button', textContent: 'Отменить' });
      x.addEventListener('click', () => cancel(b.id, b.label));
      li.append(x);
    } else {
      li.append(el('span', { className: 'muted', textContent: 'Отменить уже нельзя' }));
    }
    ul.append(li);
  });
}

function render() { renderTabs(); renderSlots(); renderMy(); }

async function load() {
  const res = await fetch('/api/booking');
  data = await res.json();
  loadedAt = Date.now();
  render();
}
load();
