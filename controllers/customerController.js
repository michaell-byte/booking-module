const { Customer } = require('../models');

// CREATE
exports.createCustomer = async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    if (!name || !email) {
      return res.status(400).json({ message: 'name dan email wajib diisi' });
    }

    const customer = await Customer.create({ name, email, phone });
    return res.status(201).json({ message: 'Customer berhasil dibuat', data: customer });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Email sudah terdaftar' });
    }
    return res.status(500).json({ message: 'Gagal membuat customer', error: error.message });
  }
};

// READ (list)
exports.getCustomers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const offset = (page - 1) * limit;

    const { Op } = require('sequelize');
    const where = search
      ? {
          [Op.or]: [
            { name: { [Op.like]: `%${search}%` } },
            { email: { [Op.like]: `%${search}%` } },
          ],
        }
      : {};

    const { count, rows } = await Customer.findAndCountAll({
      where,
      limit: Number(limit),
      offset: Number(offset),
      order: [['id', 'ASC']],
    });

    return res.json({
      total: count,
      page: Number(page),
      totalPages: Math.ceil(count / limit),
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengambil data customer', error: error.message });
  }
};

// READ (detail), sekaligus tampilkan riwayat booking
exports.getCustomerById = async (req, res) => {
  try {
    const { Booking, Room } = require('../models');
    const customer = await Customer.findByPk(req.params.id, {
      include: [{ model: Booking, as: 'bookings', include: [{ model: Room, as: 'room' }] }],
    });
    if (!customer) return res.status(404).json({ message: 'Customer tidak ditemukan' });
    return res.json({ data: customer });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengambil detail customer', error: error.message });
  }
};

// UPDATE
exports.updateCustomer = async (req, res) => {
  try {
    const customer = await Customer.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ message: 'Customer tidak ditemukan' });

    const { name, email, phone } = req.body;
    await customer.update({ name, email, phone });

    return res.json({ message: 'Customer berhasil diperbarui', data: customer });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal memperbarui customer', error: error.message });
  }
};

// DELETE
exports.deleteCustomer = async (req, res) => {
  try {
    const customer = await Customer.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ message: 'Customer tidak ditemukan' });

    await customer.destroy();
    return res.json({ message: 'Customer berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal menghapus customer', error: error.message });
  }
};
