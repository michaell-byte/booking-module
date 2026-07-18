const sequelize = require('../config/database');
const Room = require('./Room');
const Customer = require('./Customer');
const Booking = require('./Booking');
const Payment = require('./Payment');

// Relasi Customer <-> Booking
Customer.hasMany(Booking, { foreignKey: 'customer_id', as: 'bookings' });
Booking.belongsTo(Customer, { foreignKey: 'customer_id', as: 'customer' });

// Relasi Room <-> Booking
Room.hasMany(Booking, { foreignKey: 'room_id', as: 'bookings' });
Booking.belongsTo(Room, { foreignKey: 'room_id', as: 'room' });

// Relasi Booking <-> Payment
Booking.hasOne(Payment, { foreignKey: 'booking_id', as: 'payment' });
Payment.belongsTo(Booking, { foreignKey: 'booking_id', as: 'booking' });

module.exports = {
  sequelize,
  Room,
  Customer,
  Booking,
  Payment,
};
