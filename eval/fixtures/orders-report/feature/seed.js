// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'manager@example.com', password: 'manager-pass', name: 'Менеджер Сабина', role: 'manager' },
    { id: 2, email: 'viewer@example.com', password: 'viewer-pass', name: 'Стажёр Олим', role: 'viewer' },
  ],
  orders: [
    { no: '0990', date: '2026-11-05', client: 'Иван Петров', sum: 5000 },
    { no: '1001', date: '2026-12-01', client: 'Иван Петров', sum: 150000 },
    { no: '1002', date: '2026-12-01', client: 'ООО "Ромашка"; филиал', sum: 2300000 },
    { no: '1003', date: '2026-12-03', client: 'Анна Ким', sum: 45500 },
    { no: '1004', date: '2026-12-05', client: 'Иван Петров', sum: 99000 },
    { no: '1005', date: '2026-12-07', client: 'Тимур Алиев', sum: 12000 },
    { no: '1006', date: '2026-12-07', client: 'Анна Ким', sum: 300000 },
    { no: '1007', date: '2026-12-08', client: 'Тимур Алиев', sum: 76000 },
  ],
});
console.log('seeded');
