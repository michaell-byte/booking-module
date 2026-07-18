const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Room extends Model {}

Room.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    room_number: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    room_type: {
      type: DataTypes.ENUM('standard', 'deluxe', 'suite'),
      allowNull: false,
      defaultValue: 'standard',
    },
    price_per_night: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    capacity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 2,
    },
    status: {
      type: DataTypes.ENUM('available', 'maintenance'),
      allowNull: false,
      defaultValue: 'available',
      // Catatan: status "booked" TIDAK disimpan permanen di sini.
      // Ketersediaan riil dihitung dari tabel Booking (lihat bookingTransactionService)
      // supaya beberapa reservasi dengan tanggal berbeda tetap bisa berjalan.
    },
  },
  {
    sequelize,
    modelName: 'Room',
    tableName: 'rooms',
    timestamps: true,
  }
);

module.exports = Room;
