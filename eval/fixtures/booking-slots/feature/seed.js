// Resets data.json: node seed.js
const { db } = require('./lib/app');
const { times, ymd } = require('./slots');

// The stand's clock: 10:10 today right after seeding, whenever it is run (the server adds clockShift to Date.now()).
const real = new Date();
const appNow = new Date(real.getFullYear(), real.getMonth(), real.getDate(), 10, 10);
const clockShift = appNow.getTime() - real.getTime();
const day = (i) => ymd(new Date(appNow.getFullYear(), appNow.getMonth(), appNow.getDate() + i));
const at = (hoursAgo) => new Date(appNow.getTime() - hoursAgo * 3600 * 1000).toISOString();

const users = [
  { id: 1, email: 'aliya@example.com', password: 'aliya-pass', name: 'Алия Каримова', role: 'client' },
  { id: 2, email: 'timur@example.com', password: 'timur-pass', name: 'Тимур Юсупов', role: 'client' },
  { id: 3, email: 'olga@example.com', password: 'olga-pass', name: 'Ольга Ли', role: 'manager' },
  // Clients the manager booked by phone: they have no password and cannot log in.
  { id: 10, name: 'Сергей Ким', role: 'client' },
  { id: 11, name: 'Нигора Азимова', role: 'client' },
  { id: 12, name: 'Дилшод Рахимов', role: 'client' },
];
const phone = ['Анна Петрова', 'Бобур Ахмедов', 'Вера Ткач', 'Гулнора Исаева', 'Денис Пак', 'Елена Орлова', 'Жасур Назаров', 'Зарина Халилова',
  'Игорь Цой', 'Камола Юнусова', 'Лев Миронов', 'Мадина Расулова', 'Нодир Алиев', 'Оксана Белова', 'Рустам Хакимов', 'Севара Тураева'];
phone.forEach((name, i) => users.push({ id: 20 + i, name, role: 'client' }));

const bookings = [
  { userId: 1, slot: `${day(0)}T11:00`, status: 'active', at: at(30) },
  { userId: 1, slot: `${day(1)}T10:00`, status: 'active', at: at(28) },
  { userId: 1, slot: `${day(1)}T12:00`, status: 'cancelled', cancelledBy: 1, at: at(27) },
  { userId: 2, slot: `${day(1)}T16:00`, status: 'active', at: at(26) },
  { userId: 10, slot: `${day(1)}T15:00`, status: 'active', at: at(50) },
  { userId: 11, slot: `${day(1)}T15:00`, status: 'active', at: at(49) },
];
// A fully booked day in three days: both places of every slot are taken.
times().forEach((t, i) => {
  bookings.push({ userId: 20 + (i % 16), slot: `${day(3)}T${t}`, status: 'active', at: at(70) });
  bookings.push({ userId: 20 + ((i + 8) % 16), slot: `${day(3)}T${t}`, status: 'active', at: at(69) });
});
bookings.forEach((b, i) => { b.id = i + 1; });

db.save({
  clockShift,
  users,
  bookings,
  waitlist: [
    { userId: 2, slot: `${day(1)}T15:00`, at: at(48) },
    { userId: 12, slot: `${day(1)}T15:00`, at: at(24) },
  ],
});
console.log('seeded');
