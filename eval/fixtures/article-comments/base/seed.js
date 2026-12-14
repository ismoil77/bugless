// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'anna@example.com', password: 'anna-pass', name: 'Анна', role: 'user' },
    { id: 2, email: 'boris@example.com', password: 'boris-pass', name: 'Борис', role: 'user' },
    { id: 3, email: 'admin@example.com', password: 'admin-pass', name: 'Модератор', role: 'admin' },
  ],
  articles: [{ id: 1, title: 'Как заварить зелёный чай', body: 'Вода 80 градусов, три минуты.' }],
});
console.log('seeded');
