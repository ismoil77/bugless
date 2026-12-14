// Resets data.json: node seed.js [tasks count for the first user]
const { db } = require('./lib/app');
const n = Number(process.argv[2] || 0);
const tasks = Array.from({ length: n }, (_, i) => ({ id: i + 1, userId: 1, title: `Задача ${i + 1}`, done: false, createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() }));
db.save({
  users: [
    { id: 1, email: 'olga@example.com', password: 'olga-pass', name: 'Ольга', role: 'user' },
    { id: 2, email: 'ivan@example.com', password: 'ivan-pass', name: 'Иван', role: 'user' },
  ],
  tasks,
});
console.log('seeded with', n, 'tasks');
