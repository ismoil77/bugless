// Parses an uploaded contacts CSV. Comma-separated only, first row must be a header with name and email.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ROWS = 500;

function parseCsv(text, existingEmails) {
  text = text.replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return { fatal: 'Файл пустой' };
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const iName = header.indexOf('name');
  const iEmail = header.indexOf('email');
  const iPhone = header.indexOf('phone');
  if (iName < 0 || iEmail < 0) return { fatal: 'В первой строке нужны колонки name и email' };
  if (lines.length - 1 > MAX_ROWS) return { fatal: `Не больше ${MAX_ROWS} строк за раз` };
  const seen = new Set(existingEmails);
  const ok = [];
  const skipped = [];
  lines.slice(1).forEach((line, i) => {
    const n = i + 2; // line number in the file, header is line 1
    const cols = line.split(',');
    const name = (cols[iName] || '').trim();
    const email = (cols[iEmail] || '').trim().toLowerCase();
    const phone = iPhone >= 0 ? (cols[iPhone] || '').trim() : '';
    if (!name) return skipped.push(`Строка ${n}: нет имени`);
    if (!EMAIL.test(email)) return skipped.push(`Строка ${n}: неверный email`);
    if (seen.has(email)) return skipped.push(`Строка ${n}: такой email уже есть`);
    seen.add(email);
    ok.push({ name, email, phone });
  });
  return { ok, skipped };
}

module.exports = { parseCsv, MAX_ROWS };
