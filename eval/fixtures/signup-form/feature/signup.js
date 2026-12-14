// Server-side validation of the sign-up form. All checks run on the server; the page only shows the messages.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSignup({ name, email, password, terms }) {
  const errors = {};
  const n = typeof name === 'string' ? name.trim() : '';
  if (n.length < 2) errors.name = 'Имя: от 2 до 40 символов';
  else if (n.length > 40) errors.name = 'Имя: от 2 до 40 символов';
  if (!email) errors.email = 'Введите email';
  else if (!EMAIL.test(email)) errors.email = 'Проверьте формат email';
  if (!password) errors.password = 'Введите пароль';
  else if (password.length < 10) errors.password = 'Пароль: минимум 10 символов';
  else if (!/\d/.test(password)) errors.password = 'Пароль должен содержать хотя бы одну цифру';
  if (terms !== true) errors.terms = 'Нужно принять условия';
  return errors;
}

module.exports = { validateSignup };
