const CATEGORIES = { laptops: 'Ноутбуки', accessories: 'Аксессуары', monitors: 'Мониторы' };

// Searches by product name only, case-insensitive. Fewer than 2 characters means no text filter.
function search(catalog, { q, cat, stock }) {
  const text = q.trim().toLowerCase();
  return catalog.filter((p) =>
    (text.length < 2 || p.name.toLowerCase().includes(text)) &&
    (!cat || p.category === cat) &&
    (!stock || p.stock > 0));
}

module.exports = { search, CATEGORIES };
