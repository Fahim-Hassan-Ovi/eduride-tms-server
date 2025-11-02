const mongoose = require('mongoose');

const ComplaintSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  student: { type: String },
  driverId: { type: String },
  message: { type: String },
  status: { type: String, enum: ['open','resolved','in_progress'], default: 'open' },
  feedback: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Complaint', ComplaintSchema);


