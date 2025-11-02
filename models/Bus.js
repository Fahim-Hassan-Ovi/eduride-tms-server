const mongoose = require('mongoose');

const BusSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  plate: { type: String },
  vehicleId: { type: String },
  capacity: { type: Number },
  upDriver: { type: String },
  downDriver: { type: String },
  route: { type: String },
  departure: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Bus', BusSchema);


