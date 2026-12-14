// Resets data.json: node seed.js
const { db } = require('./lib/app');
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
});
console.log('seeded');
