const { route, start, sendJson, db, tokenUser } = require('./lib/app');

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

start(Number(process.env.PORT) || 4114);
