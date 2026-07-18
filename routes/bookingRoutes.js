const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');

// PENTING: route statis ('/checkout') harus didaftarkan SEBELUM route dinamis ('/:id')
// supaya Express tidak salah mencocokkan "checkout" sebagai nilai :id
router.post('/checkout', bookingController.checkout); // <-- route transaksi kompleks
router.post('/:id/cancel', bookingController.cancel);

router.get('/', bookingController.getBookings);
router.get('/:id', bookingController.getBookingById);
router.put('/:id', bookingController.updateBooking);
router.delete('/:id', bookingController.deleteBooking);

module.exports = router;
