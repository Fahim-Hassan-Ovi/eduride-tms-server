const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentEmail: String,
  amount: Number, // cents
  currency: { type: String, default: 'usd' },
  stripeSessionId: String,
  stripePaymentIntentId: String,
  status: { type: String, enum: ['pending','succeeded','failed'], default: 'pending' },
  validFrom: Date,
  validUntil: Date,
  cardPath: String
}, { timestamps: true });

module.exports = mongoose.model('Payment', PaymentSchema);


