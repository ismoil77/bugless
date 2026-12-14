const form = document.getElementById('profile');
const save = document.getElementById('save');
const saved = document.getElementById('saved');
const left = document.getElementById('left');
const file = document.getElementById('file');
const fileError = document.getElementById('file-error');
const removeBtn = document.getElementById('remove');
const box = document.getElementById('avatar-box');
let initial = { name: form.elements.name.value, bio: form.elements.bio.value };

const dirty = () => form.elements.name.value !== initial.name || form.elements.bio.value !== initial.bio;
function update() {
  left.textContent = String(160 - form.elements.bio.value.length);
  save.disabled = !dirty();
}
form.addEventListener('input', update);
update();

window.addEventListener('beforeunload', (e) => { if (dirty()) e.preventDefault(); });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  form.querySelectorAll('.error').forEach((el) => (el.textContent = ''));
  save.disabled = true;
  const res = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: form.elements.name.value, bio: form.elements.bio.value }) });
  const out = await res.json();
  if (!res.ok) {
    for (const [k, v] of Object.entries(out.errors || {})) { const el = form.querySelector(`.error[data-for="${k}"]`); if (el) el.textContent = v; }
    update();
    return;
  }
  form.elements.name.value = out.name;
  initial = { name: out.name, bio: out.bio };
  update();
  saved.textContent = 'Профиль сохранён';
  setTimeout(() => (saved.textContent = ''), 3000);
});

file.addEventListener('change', async () => {
  fileError.textContent = '';
  const f = file.files[0];
  if (!f) return;
  const res = await fetch('/api/profile/avatar', { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f });
  const out = await res.json();
  file.value = '';
  if (!res.ok) { fileError.textContent = out.error; return; }
  box.innerHTML = `<img id="avatar" src="/avatars/${out.avatar}" width="96" height="96">`;
  removeBtn.hidden = false;
});

removeBtn.addEventListener('click', async () => {
  const res = await fetch('/api/profile/avatar', { method: 'DELETE' });
  const out = await res.json();
  box.innerHTML = '';
  const d = document.createElement('div');
  d.id = 'avatar'; d.className = 'initials'; d.textContent = out.initials;
  box.append(d);
  removeBtn.hidden = true;
});
