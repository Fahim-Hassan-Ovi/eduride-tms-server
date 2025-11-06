const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const path = require('path');

dotenv.config();

const app = express();
app.use(helmet());
app.use(cors());
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/transport_mgt_dev';

// connect
mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true }).then(() => {
  console.log('Connected to MongoDB');
}).catch(err => {
  console.error('MongoDB connection error', err);
});

// load models from separate files
const Vehicle = require('./models/Vehicle');
const Route = require('./models/Route');
// Driver model removed - drivers are now users with role='driver'
const Bus = require('./models/Bus');
const Complaint = require('./models/Complaint');
const User = require('./models/User');
const BusRequest = require('./models/BusRequest');

// seed small mock data if empty
async function seedIfEmpty() {
  const vCount = await Vehicle.countDocuments();
  if (vCount === 0) {
    await Vehicle.create([
      { id: 'Bus-DM-01', name: 'Express Line A', number: 'DM-01', regNumber: 'KA-12-3456', picture: '' },
      { id: 'Bus-DM-02', name: 'InterCity 2', number: 'DM-02', regNumber: 'KA-12-3457', picture: '' },
    ]);
    console.log('Seeded vehicles');
  }
  const rCount = await Route.countDocuments();
  if (rCount === 0) {
    await Route.create([{ id: 'R-DM-01', name: 'Dhaka - Mymensingh Hwy', path: [[23.81,90.41],[24.74,90.42]] }]);
    console.log('Seeded routes');
  }
  // Driver model removed - use User model with role='driver' instead
  // Drivers are now created via User management
}

mongoose.connection.once('open', () => seedIfEmpty());

// mount routers
app.use('/api/auth', require('./routes/auth'));
app.use('/api/vehicles', require('./routes/vehicles'));
app.use('/api/routes', require('./routes/routes'));
// Driver model removed - drivers are now users with role='driver'
// app.use('/api/drivers', require('./routes/drivers'));
app.use('/api/buses', require('./routes/buses'));
app.use('/api/complaints', require('./routes/complaints'));
app.use('/api/users', require('./routes/users'));
// Payments (dev + stripe integration)
app.use('/api/payments', require('./routes/payments'));
app.use('/api/bus-requests', require('./routes/busRequests'));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => console.log(`Transport API listening on ${PORT}`));


