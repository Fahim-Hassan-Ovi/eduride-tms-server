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
// configure CORS to allow localhost (dev) and the Vercel API domain
// const allowedOrigins = [
//   'http://localhost:5173',
//   'https://incandescent-klepon-742b20.netlify.app'
// ];
// app.use(cors({
//   origin: (origin, callback) => {
//     // allow requests with no origin (mobile apps, curl, server-to-server)
//     if (!origin) return callback(null, true);
//     if (allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
//     return callback(new Error('CORS policy: origin not allowed'));
//   }
// }));

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.options('*', cors()); // Handle preflight requests

// ✅ Body Parsers
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());



app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/transport_mgt_dev';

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

// connect
mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log('mongoose.connect() resolved');
  })
  .catch(err => {
    console.error('mongoose.connect() error', err);
  });

// connection events and startup tasks
mongoose.connection.on('connected', () => {
  try {
    console.log('Mongoose connected to host:', mongoose.connection.host, 'db:', mongoose.connection.name);
  } catch (e) {
    console.log('Mongoose connected (details unavailable)');
  }
});

mongoose.connection.on('error', (err) => {
  console.error('Mongoose connection error:', err);
});

mongoose.connection.once('open', async () => {
  try {
    console.log('MongoDB connection OPEN');
    const cols = await mongoose.connection.db.listCollections().toArray();
    console.log('Existing collections:', (cols.map(c => c.name).join(', ') || '<none>'));

    await seedIfEmpty();

    // bootstrap admin user always (env-provided credentials)
    await (async function bootstrapAdminIfNeeded() {
      const adminEmail = process.env.ADMIN_EMAIL;
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminEmail || !adminPassword) {
        console.log('ADMIN_EMAIL or ADMIN_PASSWORD not set - skipping admin bootstrap');
        return;
      }
      try {
        const existing = await User.findOne({ email: adminEmail });
        if (existing) {
          console.log('Admin user already exists:', adminEmail);
          return;
        }
        const bcrypt = require('bcrypt');
        const name = process.env.ADMIN_NAME || 'Admin';
        const phone = process.env.ADMIN_PHONE || '';
        const passwordHash = await bcrypt.hash(adminPassword, 10);
        const admin = await User.create({
          email: adminEmail,
          passwordHash,
          name,
          role: 'admin',
          phone
        });
        console.log('Bootstrapped admin user:', adminEmail);
      } catch (err) {
        console.error('Failed to bootstrap admin user:', err);
      }
    })();
  } catch (err) {
    console.error('Startup tasks failed:', err);
  }
});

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


