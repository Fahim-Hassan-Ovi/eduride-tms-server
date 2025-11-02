const mongoose = require('mongoose');

const VehicleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  number: { type: String },
  regNumber: { type: String },
  picture: { type: String },
  lat: { type: Number, default: 0 },
  lng: { type: Number, default: 0 },
  driver: { type: String },
  route: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Vehicle', VehicleSchema);


