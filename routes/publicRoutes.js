const express = require('express');
const router = express.Router();
const { upload } = require('../config/cloudinary');
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const Gallery = require('../models/Gallery');
const FAQ = require('../models/FAQ');
const Inquiry = require('../models/Inquiry');
const Review = require('../models/Review');
const Post = require('../models/Post');
const Offer = require('../models/Offer');
const { sendPhoneNotification } = require('../utils/notifier');

async function generateUniqueToken() {
  for (let i = 0; i < 10; i++) {
    const token = 'TOP-' + Math.floor(1000 + Math.random() * 9000);
    if (!(await Inquiry.findOne({ token }))) return token;
  }
  return 'TOP-' + Date.now().toString().slice(-5);
}

router.get('/home', async (req, res) => {
  try {
    const [settings, services, coaching, gallery, faqs, reviews, posts, offers] = await Promise.all([
      SiteSettings.findOne().select('-notifications.telegramBotToken -notifications.telegramChatId -notifications.ntfyTopic'),
      Service.find({ isActive: true }).sort({ order: 1, createdAt: 1 }),
      CoachingGuide.find({ isActive: true }).sort({ createdAt: -1 }),
      Gallery.find().sort({ createdAt: -1 }),
      FAQ.find().sort({ order: 1, createdAt: 1 }),
      Review.find({ isActive: true }).sort({ createdAt: -1 }),
      Post.find({ isActive: true }).sort({ createdAt: -1 }),
      Offer.find({ isActive: true }).sort({ createdAt: -1 })
    ]);
    res.json({ settings, services, coaching, gallery, faqs, reviews, posts, offers });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Payment Screenshot Upload by User during Booking
router.post('/upload-proof', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Screenshot upload nahi hua' });
  res.json({ url: req.file.path });
});

router.post('/posts/:id/like', async (req, res) => {
  try {
    const post = await Post.findByIdAndUpdate(req.params.id, { $inc: { likes: 1 } }, { new: true });
    if (!post) return res.status(404).json({ message: 'Post not found' });
    res.json({ likes: post.likes });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create Inquiry / Support / Seat Booking with Unique Token
router.post('/inquiry', async (req, res) => {
  try {
    const { name, phone, serviceId, offerId, serviceInterested, type, message, payment } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ message: 'Naam aur Phone Number zaroori hai' });
    }

    const token = await generateUniqueToken();
    const hasPayment = payment && (payment.utrNumber || payment.screenshotUrl || Number(payment.amount) > 0);

    const newInquiry = await Inquiry.create({
      token,
      name,
      phone,
      serviceId: serviceId || null,
      offerId: offerId || null,
      serviceInterested: serviceInterested || 'General Inquiry',
      type: type || 'Inquiry',
      message: message || '',
      status: hasPayment ? 'Under Review' : 'Pending',
      payment: hasPayment ? {
        amount: Number(payment.amount) || 0,
        utrNumber: payment.utrNumber || '',
        screenshotUrl: payment.screenshotUrl || '',
        paymentStatus: 'Pending'
      } : { paymentStatus: 'None' },
      messages: [{
        sender: 'user',
        text: message || `${type || 'Request'} submitted for ${serviceInterested || 'TOPPER'}${payment?.utrNumber ? ` (UTR: ${payment.utrNumber})` : ''}`
      }]
    });

    sendPhoneNotification({
      title: `${type || 'Inquiry'} [${token}] - ${name}`,
      phone,
      message: `Token: ${token}\nName: ${name}\nPhone: ${phone}\nService: ${serviceInterested || 'General'}\n${payment?.utrNumber ? `Paid: ₹${payment.amount} | UTR: ${payment.utrNumber}\n` : ''}Msg: ${message || 'N/A'}`
    });

    res.status(201).json({
      message: `Request submit ho gayi! Aapka Token: ${token}`,
      token,
      inquiry: newInquiry
    });
  } catch (err) {
    res.status(500).json({ message: 'Submit karne me error aaya', error: err.message });
  }
});

// Track Ticket by Token (TOP-1234) or Phone Number
router.get('/track/:query', async (req, res) => {
  try {
    const q = String(req.params.query || '').trim();
    if (!q) return res.status(400).json({ message: 'Token ya Phone Number daalein' });

    const byToken = await Inquiry.findOne({ token: q.toUpperCase() });
    if (byToken) return res.json({ tickets: [byToken] });

    const digits = q.replace(/\D/g, '').slice(-10);
    if (digits.length >= 10) {
      const byPhone = await Inquiry.find({ phone: { $regex: digits + '$' } }).sort({ createdAt: -1 });
      return res.json({ tickets: byPhone });
    }
    res.json({ tickets: [] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Live Chat: User Sends Message on Token
router.post('/tickets/:token/chat', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ message: 'Message khali hai' });
    const ticket = await Inquiry.findOne({ token: req.params.token.toUpperCase() });
    if (!ticket) return res.status(404).json({ message: 'Token nahi mila' });

    ticket.messages.push({ sender: 'user', text: text.trim() });
    await ticket.save();

    sendPhoneNotification({
      title: `Chat [${ticket.token}] - ${ticket.name}`,
      phone: ticket.phone,
      message: `${ticket.name}: ${text.trim()}`
    });

    res.json({ messages: ticket.messages });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
