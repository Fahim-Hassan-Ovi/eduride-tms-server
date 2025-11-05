const mongoose = require('mongoose');

const DriverSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  phone: { type: String },
  email: { type: String, required: true, unique: true }, // Required - must match User email
  picture: { type: String },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Reference to User model
  location: {
    lat: { type: Number },
    lng: { type: Number },
    lastUpdated: { type: Date }
  }
}, { timestamps: true });

module.exports = mongoose.model('Driver', DriverSchema);


