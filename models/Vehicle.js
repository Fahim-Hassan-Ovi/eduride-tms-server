const mongoose = require('mongoose');

const VehicleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  number: { type: String },
  regNumber: { type: String },
  picture: { type: String },
  // Removed driver and route - these belong to Bus instances, not Vehicle templates
}, { timestamps: true });

module.exports = mongoose.model('Vehicle', VehicleSchema);


