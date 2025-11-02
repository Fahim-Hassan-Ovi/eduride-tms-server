const mongoose = require('mongoose');

const DriverSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  phone: { type: String },
  email: { type: String },
  picture: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Driver', DriverSchema);


