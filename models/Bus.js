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
  // Computed location from assigned driver (not stored, computed on read)
}, { timestamps: true });

module.exports = mongoose.model('Bus', BusSchema);


