const mongoose = require('mongoose');

const BusSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  plate: { type: String },
  vehicleId: { type: String }, // Reference to Vehicle template
  capacity: { type: Number },
  upDriver: { type: String }, // User email for up trip driver
  downDriver: { type: String }, // User email for down trip driver
  route: { type: String },
  departure: { type: String },
  stops: { type: [String], default: [] },
  // flags to indicate which passenger groups the bus serves
  studentBus: { type: Boolean, default: false },
  staffBus: { type: Boolean, default: false },
  // assigned passengers (optional, admin-managed). Stored as denormalized snapshot.
  assignedPassengers: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: String,
    email: String,
    role: String
  }],
  // Computed location from assigned driver (not stored, computed on read)
}, { timestamps: true });

module.exports = mongoose.model('Bus', BusSchema);


