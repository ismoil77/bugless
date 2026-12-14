// Prices in sum (UZS), whole numbers.
module.exports = {
  products: [
    { sku: 'TEA', name: 'Чай зелёный', price: 45000 },
    { sku: 'CUP', name: 'Кружка', price: 25000 },
    { sku: 'HONEY', name: 'Мёд 500 г', price: 62500 },
    { sku: 'SPOON', name: 'Ложка', price: 7990 },
  ],
  promos: {
    SALE10: { kind: 'percent', value: 10 },
    MINUS5000: { kind: 'fixed', value: 5000, minSum: 20000 },
    NEWYEAR: { kind: 'percent', value: 15, until: '2026-12-01' },
  },
  DELIVERY: 15000,
  FREE_FROM: 100000,
  MAX_QTY: 10,
};
