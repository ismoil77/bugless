// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({ users: [{ id: 1, email: 'timur@example.com', password: 'timur-pass', name: 'Тимур Алиев', role: 'user', bio: '', avatar: null }] });
console.log('seeded');
