// Resets data.json to the demo state: node seed.js
const { db } = require('./lib/app');
db.save({ users: [{ id: 1, email: 'anna@example.com', password: 'anna-pass-1', name: 'Анна', role: 'user' }] });
console.log('seeded');
