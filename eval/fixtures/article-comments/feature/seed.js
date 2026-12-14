// Resets data.json: node seed.js (comment times are relative to now)
const { db } = require('./lib/app');
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
db.save({
  users: [
    { id: 1, email: 'anna@example.com', password: 'anna-pass', name: 'Анна', role: 'user' },
    { id: 2, email: 'boris@example.com', password: 'boris-pass', name: 'Борис', role: 'user' },
    { id: 3, email: 'admin@example.com', password: 'admin-pass', name: 'Модератор', role: 'admin' },
  ],
  articles: [{ id: 1, title: 'Как заварить зелёный чай', body: 'Вода 80 градусов, три минуты.' }],
  comments: [
    { id: 1, articleId: 1, userId: 2, text: 'А сколько грамм на чашку?', createdAt: ago(180), editedAt: null },
    { id: 2, articleId: 1, userId: 1, text: 'Две ложки, не больше.', createdAt: ago(120), editedAt: null },
    { id: 3, articleId: 1, userId: 2, text: 'Спасибо!', createdAt: ago(60), editedAt: null },
  ],
});
console.log('seeded');
