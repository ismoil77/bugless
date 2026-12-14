// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'acc@example.com', password: 'acc-pass', name: 'Дилноза', role: 'accountant' },
    { id: 2, email: 'view@example.com', password: 'view-pass', name: 'Бахром', role: 'viewer' },
  ],
});
console.log('seeded');
