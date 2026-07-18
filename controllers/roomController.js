const { Room } = require('../models');

// CREATE
exports.createRoom = async (req, res) => {
  try {
    const { room_number, room_type, price_per_night, capacity } = req.body;

    if (!room_number || !price_per_night) {
      return res.status(400).json({ message: 'room_number dan price_per_night wajib diisi' });
    }

    const room = await Room.create({ room_number, room_type, price_per_night, capacity });
    return res.status(201).json({ message: 'Room berhasil dibuat', data: room });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal membuat room', error: error.message });
  }
};

// READ (list, dengan pagination sederhana)
exports.getRooms = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, room_type } = req.query;
    const offset = (page - 1) * limit;

    const where = {};
    if (status) where.status = status;
    if (room_type) where.room_type = room_type;

    const { count, rows } = await Room.findAndCountAll({
      where,
      limit: Number(limit),
      offset: Number(offset),
      order: [['id', 'ASC']],
    });

    return res.json({
      message: 'Berhasil mengambil data room',
      total: count,
      page: Number(page),
      totalPages: Math.ceil(count / limit),
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengambil data room', error: error.message });
  }
};

// READ (detail)
exports.getRoomById = async (req, res) => {
  try {
    const room = await Room.findByPk(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room tidak ditemukan' });
    return res.json({ data: room });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengambil detail room', error: error.message });
  }
};

// UPDATE
exports.updateRoom = async (req, res) => {
  try {
    const room = await Room.findByPk(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room tidak ditemukan' });

    const { room_number, room_type, price_per_night, capacity, status } = req.body;
    await room.update({ room_number, room_type, price_per_night, capacity, status });

    return res.json({ message: 'Room berhasil diperbarui', data: room });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal memperbarui room', error: error.message });
  }
};

// DELETE
exports.deleteRoom = async (req, res) => {
  try {
    const room = await Room.findByPk(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room tidak ditemukan' });

    await room.destroy();
    return res.json({ message: 'Room berhasil dihapus' });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal menghapus room', error: error.message });
  }
};
