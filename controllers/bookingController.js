const { Booking, Room, Customer, Payment } = require('../models');
const { checkoutBooking, cancelBooking } = require('../services/bookingTransactionService');

// ===== CRUD DASAR =====

// READ (list)
exports.getBookings = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;
    const where = status ? { status } : {};

    const { count, rows } = await Booking.findAndCountAll({
      where,
      limit: Number(limit),
      offset: Number(offset),
      order: [['id', 'DESC']],
      include: [
        { model: Room, as: 'room' },
        { model: Customer, as: 'customer' },
        { model: Payment, as: 'payment' },
      ],
    });

    return res.json({
      total: count,
      page: Number(page),
      totalPages: Math.ceil(count / limit),
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengambil data booking', error: error.message });
  }
};

// READ (detail)
exports.getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findByPk(req.params.id, {
      include: [
        { model: Room, as: 'room' },
        { model: Customer, as: 'customer' },
        { model: Payment, as: 'payment' },
      ],
    });
    if (!booking) return res.status(404).json({ message: 'Booking tidak ditemukan' });
    return res.json({ data: booking });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengambil detail booking', error: error.message });
  }
};

// UPDATE (hanya field non-kritis, mis. catatan tanggal — bukan status/payment)
exports.updateBooking = async (req, res) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking tidak ditemukan' });

    const { check_in_date, check_out_date } = req.body;
    await booking.update({ check_in_date, check_out_date });

    return res.json({ message: 'Booking berhasil diperbarui', data: booking });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal memperbarui booking', error: error.message });
  }
};

// DELETE
exports.deleteBooking = async (req, res) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking tidak ditemukan' });

    await booking.destroy();
    return res.json({ message: 'Booking berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal menghapus booking', error: error.message });
  }
};

// ===== ROUTE TRANSAKSI KOMPLEKS =====

// POST /api/bookings/checkout
// Menggabungkan: validasi ketersediaan room, perhitungan harga,
// pembuatan booking, pembuatan payment, dan update status — dalam satu DB transaction.
exports.checkout = async (req, res) => {
  try {
    const { customer_id, room_id, check_in_date, check_out_date, payment_method } = req.body;

    const result = await checkoutBooking({
      customer_id,
      room_id,
      check_in_date,
      check_out_date,
      payment_method,
    });

    return res.status(201).json({
      message: 'Booking berhasil dikonfirmasi dan pembayaran berhasil diproses',
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Gagal memproses booking' });
  }
};

// POST /api/bookings/:id/cancel
exports.cancel = async (req, res) => {
  try {
    const booking = await cancelBooking(req.params.id);
    return res.json({ message: 'Booking berhasil dibatalkan', data: booking });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Gagal membatalkan booking' });
  }
};
