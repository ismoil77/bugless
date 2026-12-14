// Resets data.json: node seed.js
const { db } = require('./lib/app');
db.save({
  users: [
    { id: 1, email: 'shop1@example.com', password: 'shop1-pass', name: 'Магазин 1', role: 'user' },
    { id: 2, email: 'shop2@example.com', password: 'shop2-pass', name: 'Магазин 2', role: 'user' },
  ],
  tokens: { 'test-token-shop1': 1, 'test-token-shop2': 2 },
  products: [
    { sku: 'TEA-GREEN', name: 'Зелёный чай', price: 45000 },
    { sku: 'TEA-BLACK', name: 'Чёрный чай', price: 39000 },
    { sku: 'CUP', name: 'Пиала', price: 25000 },
  ],
  orders: [],
});
console.log('seeded');
