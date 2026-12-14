const form = document.getElementById('signup');
const btn = document.getElementById('submit');
const nameInput = form.elements.name;
const counter = document.getElementById('name-count');

nameInput.addEventListener('input', () => { counter.textContent = nameInput.value.length + '/40'; });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  form.querySelectorAll('.error').forEach((el) => (el.textContent = ''));
  btn.disabled = true;
  btn.textContent = 'Создаём…';
  const data = {
    name: form.elements.name.value,
    email: form.elements.email.value,
    password: form.elements.password.value,
    terms: form.elements.terms.checked,
  };
  try {
    const res = await fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const out = await res.json();
    if (res.ok) { location.href = out.redirect; return; }
    for (const [field, msg] of Object.entries(out.errors || {})) {
      const el = form.querySelector(`.error[data-for="${field}"]`);
      if (el) el.textContent = msg;
    }
    form.elements.password.value = '';
  } catch {
    alert('Нет связи с сервером. Попробуйте ещё раз.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Создать аккаунт';
  }
});
