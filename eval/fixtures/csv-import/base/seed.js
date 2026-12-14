// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [{ id: 1, email: 'manager@example.com', password: 'manager-pass', name: 'Менеджер', role: 'user' }],
  contacts: [
    { id: 1, name: 'Пётр Смирнов', email: 'petr@example.com', phone: '+998901112233' },
    { id: 2, name: 'Лейла Каримова', email: 'leyla@example.com', phone: '' },
  ],
});
console.log('seeded');
