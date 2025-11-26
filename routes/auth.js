const express = require('express');
const bcrypt = require('bcrypt');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { userRegister } = require('../validators');
const User = require('../models/User');

const router = express.Router();
const jwtSecret = process.env.JWT_SECRET || 'dev_secret';

/* ✅ Allow CORS for all routes under /api/auth */
router.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

/* ✅ Handle preflight requests explicitly */
router.options('*', cors());




router.post('/register', async (req, res) => {
  const { error, value } = userRegister.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  const { email, password, name, role, phone, picture } = value;
  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ error: 'Email already registered' });
  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({ 
    email, 
    passwordHash: hash, 
    name, 
    role: role || 'student',
    phone: phone || '',
    picture: picture || ''
  });
  const token = jwt.sign({ id: user._id }, jwtSecret, { expiresIn: '7d' });
  res.json({ token, user: { id: user._id, email: user.email, name: user.name, role: user.role, phone: user.phone, picture: user.picture } });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Missing credentials' });
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user._id }, jwtSecret, { expiresIn: '7d' });
  res.json({ token, user: { id: user._id, email: user.email, name: user.name, role: user.role } });
});


module.exports = router;


