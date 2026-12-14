function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

document.querySelectorAll('select[data-id]').forEach((sel) => {
  let prev = sel.value;
  sel.addEventListener('change', async () => {
    sel.disabled = true;
    const res = await fetch(`/api/users/${sel.dataset.id}/role`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: sel.value }) });
    sel.disabled = false;
    if (res.ok) { prev = sel.value; toast('Роль обновлена'); } else { sel.value = prev; toast('Не удалось изменить роль'); }
  });
});
