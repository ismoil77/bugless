# Booking

Run: `node seed.js && node server.js` (port 4113).
Users: see `seed.js` (clients Алия and Тимур, manager Ольга; the other clients were booked by phone and cannot log in).
Slots: `slots.js`. The page is `static/booking.js`.
The stand's clock: `seed.js` sets `clockShift` in data.json so that the app's time is 10:10 today right after seeding, whenever the stand is started. The server and the page both use that clock.
