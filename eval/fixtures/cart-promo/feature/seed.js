// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'buyer@example.com', password: 'buyer-pass', name: 'Лола', role: 'user' },
    { id: 2, email: 'other@example.com', password: 'other-pass', name: 'Рустам', role: 'user' },
  ],
  carts: { 1: { items: { TEA: 1, CUP: 2 }, promo: null } },
});
console.log('seeded');
