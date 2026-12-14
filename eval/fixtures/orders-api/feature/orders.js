// Validates an order body against the catalog. Returns { error, status, sku } or { lines, total }.
function priceOrder(body, products) {
  const items = body && body.items;
  if (!Array.isArray(items) || !items.length) return { status: 422, error: 'items_required' };
  if (items.length > 20) return { status: 422, error: 'too_many_items' };
  const lines = [];
  for (const it of items) {
    const p = products.find((x) => x.sku === it.sku);
    if (!p) return { status: 404, error: 'unknown_sku', sku: it.sku };
    if (!Number.isInteger(it.qty) || it.qty < 1 || it.qty > 99) return { status: 422, error: 'bad_qty', sku: it.sku };
    lines.push({ sku: p.sku, qty: it.qty, price: p.price, sum: p.price * it.qty });
  }
  return { lines, total: lines.reduce((s, l) => s + l.sum, 0) };
}

module.exports = { priceOrder };
