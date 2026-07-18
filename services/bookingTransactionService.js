const { Op } = require('sequelize');
const { sequelize, Room, Customer, Booking, Payment } = require('../models');

/**
 * Menghitung jumlah malam menginap.
 */
function calculateNights(checkIn, checkOut) {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diffMs = end.getTime() - start.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Transaksi kompleks: checkout booking.
 *
 * Alur:
 * 1. Buka transaction DB (SERIALIZABLE-ish via row lock) supaya aman dari race condition
 *    saat dua orang booking kamar yang sama di waktu yang bersamaan.
 * 2. Kunci baris Room (SELECT ... FOR UPDATE) agar tidak ada proses lain yang bisa
 *    membaca/mengubah baris ini sampai transaksi selesai.
 * 3. Cek apakah customer & room valid, serta room tidak dalam status maintenance.
 * 4. Cek bentrok tanggal terhadap booking lain yang masih aktif (pending/confirmed)
 *    untuk room yang sama.
 * 5. Hitung total harga = jumlah malam x harga per malam.
 * 6. Buat record Booking (status pending).
 * 7. Buat record Payment terkait booking tsb.
 * 8. Jika payment berhasil, update status booking jadi 'confirmed', simpan paid_at.
 *    Jika payment gagal, seluruh transaksi di-rollback (booking & payment batal dibuat).
 * 9. Commit transaction jika semua langkah sukses.
 *
 * Jika ada error di langkah mana pun, seluruh perubahan di-rollback otomatis
 * sehingga data tetap konsisten (tidak ada booking "menggantung" tanpa payment, dsb).
 */
async function checkoutBooking({ customer_id, room_id, check_in_date, check_out_date, payment_method }) {
  if (!customer_id || !room_id || !check_in_date || !check_out_date || !payment_method) {
    const err = new Error('customer_id, room_id, check_in_date, check_out_date, payment_method wajib diisi');
    err.statusCode = 400;
    throw err;
  }

  const nights = calculateNights(check_in_date, check_out_date);
  if (nights <= 0) {
    const err = new Error('check_out_date harus setelah check_in_date');
    err.statusCode = 400;
    throw err;
  }

  // Mulai transaksi database
  const result = await sequelize.transaction(async (t) => {
    // 1. Validasi customer
    const customer = await Customer.findByPk(customer_id, { transaction: t });
    if (!customer) {
      const err = new Error('Customer tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    // 2. Kunci baris room supaya tidak ada proses lain yang bisa
    //    memesan kamar yang sama secara bersamaan (row-level lock).
    const room = await Room.findByPk(room_id, {
      transaction: t,
      lock: t.LOCK.UPDATE, // SELECT ... FOR UPDATE
    });

    if (!room) {
      const err = new Error('Room tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    if (room.status === 'maintenance') {
      const err = new Error('Room sedang dalam perbaikan dan tidak bisa dipesan');
      err.statusCode = 409;
      throw err;
    }

    // 3. Cek bentrok tanggal terhadap booking aktif lain di room yang sama
    const conflictingBooking = await Booking.findOne({
      where: {
        room_id,
        status: { [Op.in]: ['pending', 'confirmed'] },
        [Op.and]: [
          { check_in_date: { [Op.lt]: check_out_date } },
          { check_out_date: { [Op.gt]: check_in_date } },
        ],
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (conflictingBooking) {
      const err = new Error('Room sudah dipesan pada rentang tanggal tersebut');
      err.statusCode = 409;
      throw err;
    }

    // 4. Hitung total harga
    const totalPrice = Number(room.price_per_night) * nights;

    // 5. Buat booking (status awal: pending)
    const booking = await Booking.create(
      {
        customer_id,
        room_id,
        check_in_date,
        check_out_date,
        total_price: totalPrice,
        status: 'pending',
      },
      { transaction: t }
    );

    // 6. Buat payment terkait booking
    //    (di real-world, ini bisa memanggil payment gateway eksternal;
    //     di sini disimulasikan langsung berhasil).
    const paymentSuccess = true;

    const payment = await Payment.create(
      {
        booking_id: booking.id,
        amount: totalPrice,
        payment_method,
        status: paymentSuccess ? 'paid' : 'failed',
        paid_at: paymentSuccess ? new Date() : null,
      },
      { transaction: t }
    );

    if (!paymentSuccess) {
      // Melempar error di dalam callback transaction akan
      // otomatis melakukan ROLLBACK terhadap booking & payment di atas.
      const err = new Error('Pembayaran gagal diproses');
      err.statusCode = 402;
      throw err;
    }

    // 7. Update status booking jadi confirmed karena payment berhasil
    await booking.update({ status: 'confirmed' }, { transaction: t });

    return { booking, payment };
  });
  // Jika sampai sini tanpa error, transaction sudah otomatis COMMIT

  return result;
}

/**
 * Transaksi pembatalan booking: mengubah status booking & payment sekaligus.
 * Disertakan sebagai contoh transaksi kompleks kedua yang lebih ringkas.
 */
async function cancelBooking(bookingId) {
  return sequelize.transaction(async (t) => {
    const booking = await Booking.findByPk(bookingId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
      include: [{ model: Payment, as: 'payment' }],
    });

    if (!booking) {
      const err = new Error('Booking tidak ditemukan');
      err.statusCode = 404;
      throw err;
    }

    if (booking.status === 'cancelled') {
      const err = new Error('Booking sudah dibatalkan sebelumnya');
      err.statusCode = 409;
      throw err;
    }

    await booking.update({ status: 'cancelled' }, { transaction: t });

    if (booking.payment) {
      await booking.payment.update({ status: 'failed' }, { transaction: t });
    }

    return booking;
  });
}

module.exports = { checkoutBooking, cancelBooking, calculateNights };
