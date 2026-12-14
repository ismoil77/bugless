// Resets data.json: node seed.js
const { db } = require('./lib/app');
const H = 3600 * 1000;
const now = Date.now();
const at = (ms) => new Date(now + ms).toISOString();
db.save({
  users: [
    { id: 1, email: 'olim@example.com', password: 'olim-pass', name: 'Олим', role: 'user' },
    { id: 2, email: 'anna@example.com', password: 'anna-pass', name: 'Анна', role: 'user' },
    { id: 3, email: 'bobur@example.com', password: 'bobur-pass', name: 'Бобур', role: 'user' },
    { id: 4, email: 'dilnoza@example.com', password: 'dilnoza-pass', name: 'Дилноза', role: 'user' },
    { id: 5, email: 'kamola@example.com', password: 'kamola-pass', name: 'Камола', role: 'user' },
  ],
  tokens: { 'tok-olim': 1, 'tok-anna': 2, 'tok-bobur': 3, 'tok-dilnoza': 4, 'tok-kamola': 5 },
  teams: [
    { id: 1, name: 'Склад', members: [{ userId: 1, role: 'owner' }, { userId: 2, role: 'admin' }, { userId: 3, role: 'member' }] },
    { id: 2, name: 'Офис', members: [{ userId: 5, role: 'owner' }] },
  ],
  // Ready-made invites so every outcome of accept can be tried without waiting 72 hours.
  invites: [
    { id: 1, teamId: 1, email: 'anna@example.com', role: 'admin', status: 'accepted', token: 'inv-accepted', createdAt: at(-240 * H), expiresAt: at(-168 * H), invitedBy: 1 },
    { id: 2, teamId: 1, email: 'old@example.com', role: 'member', status: 'revoked', token: 'inv-revoked', createdAt: at(-72 * H), expiresAt: at(0), invitedBy: 1 },
    { id: 3, teamId: 1, email: 'farrukh@example.com', role: 'member', status: 'pending', token: 'inv-farrukh', createdAt: at(-1 * H), expiresAt: at(71 * H), invitedBy: 2 },
    { id: 4, teamId: 2, email: 'dilnoza@example.com', role: 'member', status: 'pending', token: 'inv-expired', createdAt: at(-120 * H), expiresAt: at(-48 * H), invitedBy: 5 },
  ],
});
console.log('seeded');
