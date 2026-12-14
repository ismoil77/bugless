const { route, start, sendJson, json, db, tokenUser } = require('./lib/app');
const { STATUSES, memberRole, checkInvite, newInvite, view } = require('./invites');

route('GET', '/api/health', (req, res) => sendJson(res, 200, { ok: true }));

route('GET', '/api/me', (req, res) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  sendJson(res, 200, { id: user.id, email: user.email, name: user.name });
});

// A team is visible only to its members; anyone else gets 404.
route('GET', '/api/teams/:id', (req, res, { id }) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const d = db.load();
  const team = (d.teams || []).find((t) => t.id === Number(id));
  if (!team || !team.members.some((m) => m.userId === user.id)) return sendJson(res, 404, { error: 'not_found' });
  const members = team.members.map((m) => {
    const u = d.users.find((x) => x.id === m.userId) || {};
    return { userId: m.userId, name: u.name, email: u.email, role: m.role };
  });
  sendJson(res, 200, { id: team.id, name: team.name, members });
});

// Finds the team for a member of it: { d, team, role } or { status, error }.
function teamFor(user, id) {
  const d = db.load();
  d.invites = d.invites || [];
  const team = (d.teams || []).find((t) => t.id === Number(id));
  const role = team && memberRole(team, user.id);
  if (!role) return { status: 404, error: 'not_found' };
  return { d, team, role };
}

route('POST', '/api/teams/:id/invites', async (req, res, { id }) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const t = teamFor(user, id);
  if (t.error) return sendJson(res, t.status, { error: t.error });
  if (t.role === 'member') return sendJson(res, 403, { error: 'forbidden' });
  const body = await json(req);
  if (body === null) return sendJson(res, 400, { error: 'bad_json' });
  const now = Date.now();
  const bad = checkInvite(t.d, t.team, t.role, body, now);
  if (bad) return sendJson(res, bad.status, { error: bad.error });
  const inv = newInvite(t.d, t.team, user, body, now);
  t.d.invites.push(inv);
  db.save(t.d);
  sendJson(res, 201, view(inv));
});

route('GET', '/api/teams/:id/invites', (req, res, { id }, url) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const t = teamFor(user, id);
  if (t.error) return sendJson(res, t.status, { error: t.error });
  const status = url.searchParams.get('status');
  if (status && !STATUSES.includes(status)) return sendJson(res, 422, { error: 'bad_status' });
  const page = Math.max(1, parseInt(url.searchParams.get('page'), 10) || 1);
  let limit = parseInt(url.searchParams.get('limit'), 10) || 10;
  if (limit < 1) limit = 10;
  limit = Math.min(limit, 50);
  const all = t.d.invites
    .filter((i) => i.teamId === t.team.id && (!status || i.status === status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  const items = all.slice((page - 1) * limit, page * limit).map(view);
  sendJson(res, 200, { items, total: all.length, page, limit });
});

route('DELETE', '/api/teams/:id/invites/:inviteId', (req, res, { id, inviteId }) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const t = teamFor(user, id);
  if (t.error) return sendJson(res, t.status, { error: t.error });
  if (t.role === 'member') return sendJson(res, 403, { error: 'forbidden' });
  const inv = t.d.invites.find((i) => i.id === Number(inviteId) && i.teamId === t.team.id);
  if (!inv) return sendJson(res, 404, { error: 'not_found' });
  if (inv.status === 'accepted') return sendJson(res, 409, { error: 'accepted' });
  if (inv.status === 'pending') {
    inv.status = 'revoked';
    inv.revokedAt = new Date().toISOString();
    db.save(t.d);
  }
  sendJson(res, 200, view(inv));
});

route('POST', '/api/invites/:token/accept', (req, res, { token }) => {
  const user = tokenUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  const out = db.update((d) => {
    const inv = (d.invites || []).find((i) => i.token === token);
    if (!inv) return { status: 404, body: { error: 'not_found' } };
    if (inv.status === 'revoked') return { status: 410, body: { error: 'revoked' } };
    if (inv.status === 'accepted') return { status: 409, body: { error: 'used' } };
    if (Date.parse(inv.expiresAt) <= Date.now()) return { status: 410, body: { error: 'expired' } };
    if (inv.email.toLowerCase() !== user.email.toLowerCase()) return { status: 403, body: { error: 'wrong_user' } };
    const team = d.teams.find((t) => t.id === inv.teamId);
    if (!team.members.some((m) => m.userId === user.id)) team.members.push({ userId: user.id, role: inv.role });
    inv.status = 'accepted';
    inv.acceptedAt = new Date().toISOString();
    return { status: 200, body: { teamId: team.id, role: inv.role, status: inv.status } };
  });
  sendJson(res, out.status, out.body);
});

start(Number(process.env.PORT) || 4114);
