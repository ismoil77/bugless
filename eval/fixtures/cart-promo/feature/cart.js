const { products, promos, DELIVERY, FREE_FROM } = require('./catalog');

// Builds what the page shows from the stored cart { items: { sku: qty }, promo: code|null }.
function totals(cart) {
  const lines = Object.entries(cart.items || {}).map(([sku, qty]) => {
    const p = products.find((x) => x.sku === sku);
    return { sku, name: p.name, price: p.price, qty, sum: p.price * qty };
  });
  const subtotal = lines.reduce((s, l) => s + l.sum, 0);
  const promo = cart.promo ? promos[cart.promo] : null;
  let discount = 0;
  if (promo && promo.kind === 'percent') discount = Math.floor((subtotal * promo.value) / 100);
  if (promo && promo.kind === 'fixed') discount = Math.min(promo.value, subtotal);
  const afterDiscount = subtotal - discount;
  // Free delivery from FREE_FROM sum after the discount.
  const delivery = lines.length === 0 || afterDiscount > FREE_FROM ? 0 : DELIVERY;
  return { lines, subtotal, promo: cart.promo || null, discount, delivery, total: afterDiscount + delivery };
}

function checkPromo(code, subtotal, today) {
  const p = promos[code];
  if (!p) return 'bad_code';
  if (p.until && today > p.until) return 'expired';
  if (p.minSum && subtotal < p.minSum) return 'min_sum';
  return null;
}

module.exports = { totals, checkPromo };
