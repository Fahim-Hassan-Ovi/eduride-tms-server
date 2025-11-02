const mongoose = require('mongoose');

const RouteSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  path: { type: Array, default: [] },
  start: { type: String },
  end: { type: String },
  departure: { type: String },
  arrival: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Route', RouteSchema);


