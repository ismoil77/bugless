// Invite rules: validation, limits and the public view of an invite.
const crypto = require('node:crypto');

const ROLES = ['admin', 'member'];
const STATUSES = ['pending', 'accepted', 'revoked'];
const MAX_PENDING = 5;
const TTL_HOURS = 72;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const memberRole = (team, userId) => (team.members.find((m) => m.userId === userId) || {}).role;
const isActive = (inv, now) => inv.status === 'pending' && Date.parse(inv.expiresAt) > now;

// Checks a new invite for the team. Returns { status, error } or null when it may be created.
function checkInvite(d, team, inviterRole, body, now) {
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!EMAIL_RE.test(email)) return { status: 422, error: 'bad_email' };
  if (!ROLES.includes(body.role)) return { status: 422, error: 'bad_role' };
  if (body.role === 'admin' && inviterRole !== 'owner') return { status: 403, error: 'only_owner' };
  const memberEmails = team.members.map((m) => (d.users.find((u) => u.id === m.userId) || {}).email || '');
  if (memberEmails.some((e) => e.toLowerCase() === email.toLowerCase())) return { status: 409, error: 'already_member' };
  const pending = d.invites.filter((i) => i.teamId === team.id && isActive(i, now));
  if (pending.some((i) => i.email === email)) return { status: 409, error: 'duplicate' };
  if (pending.length > MAX_PENDING) return { status: 409, error: 'limit' };
  return null;
}

function newInvite(d, team, user, body, now) {
  return {
    id: Math.max(0, ...d.invites.map((i) => i.id)) + 1,
    teamId: team.id,
    email: body.email.trim(),
    role: body.role,
    status: 'pending',
    token: crypto.randomBytes(12).toString('hex'),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + TTL_HOURS * 60 * 1000).toISOString(),
    invitedBy: user.id,
  };
}

const view = (i) => ({ id: i.id, email: i.email, role: i.role, status: i.status, createdAt: i.createdAt, expiresAt: i.expiresAt, token: i.token });

module.exports = { STATUSES, memberRole, checkInvite, newInvite, view };
