const q = document.getElementById('q');
const cat = document.getElementById('cat');
const stock = document.getElementById('stock');
const reset = document.getElementById('reset');
const hint = document.getElementById('hint');
const count = document.getElementById('count');
const results = document.getElementById('results');

const params = new URLSearchParams(location.search);
q.value = params.get('q') || '';
cat.value = params.get('cat') || '';
stock.checked = params.get('stock') === '1';

let timer;
function schedule() { clearTimeout(timer); timer = setTimeout(run, 300); }

function mark(name, text) {
  const frag = document.createDocumentFragment();
  const i = text.length >= 2 ? name.toLowerCase().indexOf(text.toLowerCase()) : -1;
  if (i < 0) { frag.append(name); return frag; }
  const m = document.createElement('mark');
  m.textContent = name.slice(i, i + text.length);
  frag.append(name.slice(0, i), m, name.slice(i + text.length));
  return frag;
}

async function run() {
  const text = q.value.trim();
  const p = new URLSearchParams();
  if (text) p.set('q', text);
  if (cat.value) p.set('cat', cat.value);
  if (stock.checked) p.set('stock', '1');
  history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
  reset.hidden = !p.toString();
  hint.textContent = text.length === 1 ? 'Введите минимум 2 символа' : '';
  const res = await fetch('/api/products?' + p);
  const { items } = await res.json();
  results.innerHTML = '';
  for (const it of items) {
    const li = document.createElement('li');
    li.append(mark(it.name, text));
    if (it.stock === 0) li.append(' — нет в наличии');
    results.append(li);
  }
  count.textContent = items.length ? `Найдено: ${items.length}` : (text.length >= 2 ? `Ничего не найдено по запросу «${text}»` : 'Ничего не найдено');
}

q.addEventListener('input', schedule);
cat.addEventListener('change', run);
stock.addEventListener('change', run);
reset.addEventListener('click', () => { q.value = ''; cat.value = ''; stock.checked = false; run(); });
run();
