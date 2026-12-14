// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({ users: [{ id: 1, email: 'malika@example.com', password: 'malika-pass', name: 'Малика', role: 'user', tz: 'Asia/Tashkent' }], reminders: [] });
console.log('seeded');
