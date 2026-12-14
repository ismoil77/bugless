// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'aliya@example.com', password: 'aliya-pass', name: 'Алия Каримова', role: 'client' },
    { id: 2, email: 'timur@example.com', password: 'timur-pass', name: 'Тимур Юсупов', role: 'client' },
    { id: 3, email: 'olga@example.com', password: 'olga-pass', name: 'Ольга Ли', role: 'manager' },
  ],
});
console.log('seeded');
