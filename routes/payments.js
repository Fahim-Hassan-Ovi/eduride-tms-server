const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || '');
const Payment = require('../models/Payment');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');
const PDFDocument = require('pdfkit');

const cardsDir = path.join(__dirname, '..', 'uploads', 'cards');

async function ensureCardsDir() {
  await fs.promises.mkdir(cardsDir, { recursive: true });
}

async function fileExists(filePath) {
  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
    return true;
  } catch (err) {
    return false;
  }
}

function buildCardPDF(doc, student, payment) {
  const cardWidth = 500;
  const cardHeight = 280;
  const startX = (doc.page.width - cardWidth) / 2;
  const startY = 80;

  doc.roundedRect(startX, startY, cardWidth, cardHeight, 12).fill('#0f172a');

  const pad = 20;
  const leftColX = startX + pad;
  const rightColX = startX + cardWidth - pad - 160;
  let y = startY + pad;

  doc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold').text('Transport Semester Card', leftColX, y);
  y += 26;
  doc.fontSize(10).font('Helvetica').fillColor('#c7d2fe').text('Valid proof for semester transport pass', leftColX, y);
  y += 26;

  if (student.picture) {
    try {
      const imgOptions = { fit: [140, 140], align: 'center', valign: 'center' };
      doc.image(student.picture, rightColX, startY + pad + 6, imgOptions);
    } catch (e) {
      // ignore image errors
    }
  }

  doc.fontSize(12).fillColor('#e6edf3').text('Name:', leftColX, y);
  doc.font('Helvetica-Bold').text(`${student.name || 'N/A'}`, leftColX + 60, y);
  doc.font('Helvetica').fillColor('#9fb3cf');
  y += 20;

  doc.fillColor('#e6edf3').font('Helvetica').text('Email:', leftColX, y);
  doc.font('Helvetica-Bold').fillColor('#e6edf3').text(`${student.email || 'N/A'}`, leftColX + 60, y);
  y += 20;

  doc.fillColor('#e6edf3').font('Helvetica').text('Student ID:', leftColX, y);
  doc.font('Helvetica-Bold').fillColor('#e6edf3').text(`${student._id}`, leftColX + 90, y);
  y += 30;

  const validFromText = payment.validFrom ? new Date(payment.validFrom).toLocaleDateString() : 'N/A';
  const validUntilText = payment.validUntil ? new Date(payment.validUntil).toLocaleDateString() : 'N/A';

  doc.fillColor('#c7f9d3').font('Helvetica-Bold').text('Valid From', leftColX, y);
  doc.font('Helvetica').fillColor('#e6edf3').text(validFromText, leftColX + 100, y);
  y += 18;
  doc.fillColor('#c7f9d3').font('Helvetica-Bold').text('Valid Until', leftColX, y);
  doc.font('Helvetica').fillColor('#e6edf3').text(validUntilText, leftColX + 100, y);

  doc.fontSize(8).fillColor('#93c5fd').text(
    'Present this card to the conductor/authority when boarding. This card is auto-generated for development purposes.',
    leftColX,
    startY + cardHeight - pad - 30,
    { width: cardWidth - pad * 2 - 160 }
  );
}

async function generateAndStoreCard(paymentId) {
  await ensureCardsDir();
  const payment = await Payment.findById(paymentId).populate('studentId');
  if (!payment) throw new Error('payment not found');
  const student = payment.studentId;
  const fileName = `transport-card-${payment._id}.pdf`;
  const filePath = path.join(cardsDir, fileName);

  if (payment.cardPath) {
    const previousPath = path.join(__dirname, '..', payment.cardPath);
    try { await fs.promises.unlink(previousPath); } catch (err) { if (err.code !== 'ENOENT') console.warn('Failed to remove old card', err); }
  }

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    buildCardPDF(doc, student, payment);
    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  payment.cardPath = `uploads/cards/${fileName}`;
  await payment.save();
  return payment;
}

// Create checkout session (dev-friendly: returns payment record and session url when available)
router.post('/create-checkout-session', authMiddleware, async (req, res) => {
  try {
    const { studentId, amount } = req.body; // amount in cents
    const user = await User.findById(studentId);
    if (!user) return res.status(404).json({ error: 'student not found' });

    // Create a stripe session only if stripe key is provided; otherwise create a local pending payment
    let session = null;
    if (process.env.STRIPE_SECRET_KEY) {
      session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: { name: 'Semester Transport Fee' },
            unit_amount: amount
          },
          quantity: 1
        }],
        success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/payments/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/payments/cancel`,
        metadata: { studentId: user._id.toString(), studentEmail: user.email }
      });
    }

    const p = await Payment.create({
      studentId: user._id,
      studentEmail: user.email,
      amount,
      currency: 'usd',
      stripeSessionId: session ? session.id : undefined,
      status: 'pending'
    });

    res.json({ url: session ? session.url : undefined, paymentId: p._id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Webhook endpoint (optional). Body parsed as raw in server.js before express.json middleware
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    if (process.env.STRIPE_WEBHOOK_SECRET) {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } else {
      event = JSON.parse(req.body.toString());
    }
  } catch (err) {
    console.error('Webhook signature verification failed', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const { studentId } = session.metadata || {};
    try {
      const payment = await Payment.findOne({ stripeSessionId: session.id });
      if (payment) {
        payment.status = 'succeeded';
        payment.stripePaymentIntentId = session.payment_intent;
        const now = new Date();
        payment.validFrom = now;
        const validUntil = new Date(now);
        validUntil.setMonth(validUntil.getMonth() + 6);
        payment.validUntil = validUntil;
        await payment.save();
        await User.findByIdAndUpdate(studentId, { subscriptionValidUntil: validUntil });
        await generateAndStoreCard(payment._id);
      }
    } catch (err) {
      console.error('Error handling checkout.session.completed', err);
    }
  }

  res.json({ received: true });
});

// Dev-only: mark payment succeeded without Stripe
router.post('/mock-success', authMiddleware, async (req, res) => {
  try {
    const { paymentId } = req.body;
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ error: 'payment not found' });

    payment.status = 'succeeded';
    payment.validFrom = new Date();
    const validUntil = new Date();
    validUntil.setMonth(validUntil.getMonth() + 6);
    payment.validUntil = validUntil;
    await payment.save();
    await User.findByIdAndUpdate(payment.studentId, { subscriptionValidUntil: validUntil });
    const updated = await generateAndStoreCard(payment._id);
    res.json({ ok: true, payment: updated.toObject ? updated.toObject() : updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Lookup payment by stripe session id
router.get('/session/:sessionId', authMiddleware, async (req, res) => {
  try {
    const sessionId = req.params.sessionId;
    const payment = await Payment.findOne({ stripeSessionId: sessionId });
    if (!payment) return res.status(404).json({ error: 'payment not found' });
    res.json(payment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List current user's payments
router.get('/mine', authMiddleware, async (req, res) => {
  try {
    const payments = await Payment.find({ studentId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items: payments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin/staff listing of all payments
router.get('/', authMiddleware, requireRole(['admin', 'staff']), async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate('studentId', 'name email role picture subscriptionValidUntil')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items: payments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generate / stream PDF transport card
router.get('/:paymentId/card', authMiddleware, async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.paymentId).populate('studentId');
    if (!payment) return res.status(404).send('Not found');

    const requester = req.user;
    const ownsPayment = requester && payment.studentId && payment.studentId._id.toString() === requester._id.toString();
    const canAccess = ownsPayment || ['admin', 'staff'].includes(requester?.role);
    if (!canAccess) return res.status(403).json({ error: 'Forbidden' });

    if (!payment.cardPath) {
      await generateAndStoreCard(payment._id);
    }

    const absolutePath = path.join(__dirname, '..', payment.cardPath);
    const exists = await fileExists(absolutePath);
    if (!exists) {
      await generateAndStoreCard(payment._id);
    }

    const filePath = path.join(__dirname, '..', payment.cardPath);
    res.sendFile(filePath);
  } catch (err) {
    console.error(err);
    res.status(500).send('Failed to generate PDF');
  }
});

module.exports = router;


