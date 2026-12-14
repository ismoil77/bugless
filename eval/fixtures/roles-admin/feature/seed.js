// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'admin@example.com', password: 'admin-pass', name: 'Админ Азиз', role: 'admin' },
    { id: 2, email: 'editor@example.com', password: 'editor-pass', name: 'Редактор Ева', role: 'editor' },
    { id: 3, email: 'viewer@example.com', password: 'viewer-pass', name: 'Зритель Виктор', role: 'viewer' },
    { id: 4, email: 'dilnoza@example.com', password: 'dilnoza-pass', name: 'Дильноза', role: 'viewer' },
  ],
});
console.log('seeded');
