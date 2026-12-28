const express = require('express');
const router = express.Router();
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const Gallery = require('../models/Gallery');
const FAQ = require('../models/FAQ');
const Inquiry = require('../models/Inquiry');

// Website ke liye saara data ek saath
router.get('/home', async (req, res) => {
  try {
    const [settings, services, coaching, gallery, faqs] = await Promise.all([
      SiteSettings.findOne(),
      Service.find({ isActive: true }).sort({ order: 1, createdAt: 1 }),
      CoachingGuide.find({ isActive: true }).sort({ createdAt: -1 }),
      Gallery.find().sort({ createdAt: -1 }),
      FAQ.find().sort({ order: 1, createdAt: 1 })
    ]);
    res.json({ settings, services, coaching, gallery, faqs });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Student Inquiry / Support Form Submit
router.post('/inquiry', async (req, res) => {
  try {
    const { name, phone, serviceInterested, type, message } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ message: 'Naam aur Phone Number zaroori hai' });
    }
    const newInquiry = await Inquiry.create({
      name,
      phone,
      serviceInterested: serviceInterested || 'General Inquiry',
      type: type || 'Inquiry',
      message: message || ''
    });
    res.status(201).json({ message: 'Aapki request mil gayi hai! Hum jald contact karenge.', inquiry: newInquiry });
  } catch (err) {
    res.status(500).json({ message: 'Submit karne me error aaya', error: err.message });
  }
});

module.exports = router;
