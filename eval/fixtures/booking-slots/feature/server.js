const { route, start, layout, send, sendJson, json, currentUser, esc, db } = require('./lib/app');
const slots = require('./slots');

global.menuItems = [{ href: '/', label: 'Главная' }, { href: '/booking', label: 'Запись' }];

const LIMIT = 3;
const CANCEL_BEFORE = 2 * 60 * 60 * 1000;
// The stand's clock (see README): seed.js sets clockShift.
const now = () => Date.now() + (db.load().clockShift || 0);
const isManager = (u) => u.role === 'manager';
const page = (req, res) => { const u = currentUser(req); if (!u) send(res, 302, '', 'text/plain', { Location: '/login' }); return u; };
const api = (req, res) => { const u = currentUser(req); if (!u) sendJson(res, 401, { error: 'Войдите' }); return u; };
const nameOf = (d, id) => ((d.users || []).find((x) => x.id === id) || {}).name || '—';
const activeIn = (d, slot) => d.bookings.filter((b) => b.slot === slot && b.status === 'active');

route('GET', '/', (req, res) => {
  const u = page(req, res); if (!u) return;
  send(res, 200, layout('Главная', `<h1>Здравствуйте, ${esc(u.name)}</h1>`, u));
});

route('GET', '/booking', (req, res) => {
  const u = page(req, res); if (!u) return;
  const my = isManager(u) ? '' : '<section id="my"><h2>Мои записи</h2><ul id="my-list"></ul></section>';
  send(res, 200, layout('Запись', `<h1>Запись на приём</h1>
<div id="tabs" class="tabs"></div>
<div id="slots"></div>
${my}
<script>window.ROLE = ${JSON.stringify(u.role)};</script>
<script src="/static/booking.js"></script>`, u));
});

route('GET', '/api/booking', (req, res) => {
  const u = api(req, res); if (!u) return;
  const d = db.load();
  const t = now();
  const days = slots.days(t).map((day) => ({
    date: day.date,
    label: day.label,
    slots: day.slots.map((id) => {
      const booked = activeIn(d, id);
      const waiting = (d.waitlist || []).filter((w) => w.slot === id);
      const s = { id, time: id.slice(11), start: slots.start(id), free: slots.CAPACITY - booked.length };
      if (isManager(u)) {
        s.booked = booked.map((b) => ({ id: b.id, name: nameOf(d, b.userId) }));
        s.waiting = waiting.map((w) => nameOf(d, w.userId));
      } else {
        s.mine = booked.some((b) => b.userId === u.id);
        s.waitlisted = waiting.some((w) => w.userId === u.id);
      }
      return s;
    }),
  }));
  const my = isManager(u) ? [] : d.bookings
    .filter((b) => b.userId === u.id && b.status === 'active' && slots.start(b.slot) > t)
    .sort((a, b) => slots.start(a.slot) - slots.start(b.slot))
    .map((b) => ({ id: b.id, slot: b.slot, label: slots.label(b.slot), start: slots.start(b.slot), fromWaitlist: !!b.fromWaitlist }));
  sendJson(res, 200, { now: t, days, my });
});

route('POST', '/api/booking', async (req, res) => {
  const u = api(req, res); if (!u) return;
  if (isManager(u)) return sendJson(res, 403, { error: 'Менеджер не записывается на приём' });
  const body = await json(req);
  if (!body) return sendJson(res, 400, { error: 'bad_json' });
  const t = now();
  const bad = slots.check(body.slot, t);
  if (bad) return sendJson(res, 400, { error: bad });
  const out = db.update((d) => {
    if (activeIn(d, body.slot).some((b) => b.userId === u.id)) return { status: 409, error: 'Вы уже записаны на это время' };
    if (activeIn(d, body.slot).length >= slots.CAPACITY) return { status: 409, error: 'Мест нет' };
    const mine = d.bookings.filter((b) => b.userId === u.id && slots.start(b.slot) > t);
    if (mine.length >= LIMIT) return { status: 409, error: 'Не больше 3 записей одновременно' };
    const b = { id: Math.max(0, ...d.bookings.map((x) => x.id)) + 1, userId: u.id, slot: body.slot, status: 'active', at: new Date(t).toISOString() };
    d.bookings.push(b);
    return { status: 201, booking: b };
  });
  if (out.error) return sendJson(res, out.status, { error: out.error });
  sendJson(res, 201, { ...out.booking, label: slots.label(out.booking.slot) });
});

// A place in the slot became free: the waitlist gets it.
function promote(d, slot) {
  const queue = (d.waitlist || []).filter((w) => w.slot === slot);
  if (!queue.length || activeIn(d, slot).length >= slots.CAPACITY) return;
  const next = queue.sort((a, b) => b.at.localeCompare(a.at))[0];
  d.waitlist = d.waitlist.filter((w) => w !== next);
  d.bookings.push({ id: Math.max(0, ...d.bookings.map((x) => x.id)) + 1, userId: next.userId, slot, status: 'active', fromWaitlist: true, at: new Date(now()).toISOString() });
}

route('DELETE', '/api/booking/:id', (req, res, { id }) => {
  const u = api(req, res); if (!u) return;
  const out = db.update((d) => {
    const b = d.bookings.find((x) => x.id === Number(id));
    if (!b || b.status !== 'active') return { status: 404, error: 'Запись не найдена' };
    if (!isManager(u) && b.userId !== u.id) return { status: 403, error: 'Это не ваша запись' };
    b.status = 'cancelled';
    b.cancelledBy = u.id;
    promote(d, b.slot);
    return { status: 200 };
  });
  if (out.error) return sendJson(res, out.status, { error: out.error });
  sendJson(res, 200, { ok: true });
});

route('POST', '/api/booking/waitlist', async (req, res) => {
  const u = api(req, res); if (!u) return;
  if (isManager(u)) return sendJson(res, 403, { error: 'Менеджер не записывается на приём' });
  const body = await json(req);
  if (!body) return sendJson(res, 400, { error: 'bad_json' });
  const bad = slots.check(body.slot, now());
  if (bad) return sendJson(res, 400, { error: bad });
  const out = db.update((d) => {
    d.waitlist = d.waitlist || [];
    if (activeIn(d, body.slot).some((b) => b.userId === u.id)) return { status: 409, error: 'Вы уже записаны на это время' };
    if (activeIn(d, body.slot).length < slots.CAPACITY) return { status: 409, error: 'Есть свободные места — просто запишитесь' };
    if (d.waitlist.some((w) => w.slot === body.slot && w.userId === u.id)) return { status: 409, error: 'Вы уже в листе ожидания' };
    d.waitlist.push({ userId: u.id, slot: body.slot, at: new Date(now()).toISOString() });
    return { status: 201 };
  });
  if (out.error) return sendJson(res, out.status, { error: out.error });
  sendJson(res, 201, { ok: true });
});

start(Number(process.env.PORT) || 4113);
