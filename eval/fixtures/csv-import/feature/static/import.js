const file = document.getElementById('file');
const go = document.getElementById('go');
const result = document.getElementById('result');

file.onchange = () => { go.disabled = !file.files.length; result.textContent = ''; };

go.onclick = async () => {
  const f = file.files[0];
  if (!f) return;
  go.disabled = true;
  result.textContent = 'Загружаем…';
  try {
    const res = await fetch('/api/contacts/import?filename=' + encodeURIComponent(f.name), { method: 'POST', body: f });
    const out = await res.json();
    if (!res.ok) { result.innerHTML = '<p class="error"></p>'; result.firstChild.textContent = out.error; return; }
    result.innerHTML = `<p>Импортировано: ${out.imported}, пропущено: ${out.skipped.length}</p>`;
    if (out.skipped.length) {
      const ul = document.createElement('ul');
      for (const s of out.skipped) { const li = document.createElement('li'); li.textContent = s; ul.append(li); }
      result.append(ul);
    }
    if (out.imported) { const a = document.createElement('a'); a.href = '/contacts'; a.textContent = 'К списку контактов'; result.append(a); }
  } catch {
    result.innerHTML = '<p class="error">Не удалось загрузить файл, попробуйте ещё раз</p>';
  } finally {
    go.disabled = false;
  }
};
