// Resets data.json: node seed.js
const { db } = require('./lib/app');
const today = new Date().toISOString().slice(0, 10);
db.save({
  users: [
    { id: 1, email: 'acc@example.com', password: 'acc-pass', name: 'Дилноза', role: 'accountant' },
    { id: 2, email: 'view@example.com', password: 'view-pass', name: 'Бахром', role: 'viewer' },
  ],
  lastNumber: 7,
  invoices: [
    { id: 1, number: 'INV-2026-0007', status: 'issued', client: 'ООО «Восток»', due: today, discount: 0,
      lines: [{ desc: 'Консультация', qty: 2, price: 150000, vat: 12 }] },
    { id: 2, number: null, status: 'draft', client: 'ИП Каримов', due: today, discount: 10,
      lines: [{ desc: 'Доставка', qty: 1, price: 4999, vat: 12 }, { desc: 'Упаковка', qty: 3, price: 1250, vat: 0 }] },
  ],
});
console.log('seeded');
