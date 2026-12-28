const express = require('express');
const router = express.Router();
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const Gallery = require('../models/Gallery');
const FAQ = require('../models/FAQ');
const Inquiry = require('../models/Inquiry');
const Review = require('../models/Review');
const Post = require('../models/Post');
const { sendPhoneNotification } = require('../utils/notifier');

router.get('/home', async (req, res) => {
  try {
    const [settings, services, coaching, gallery, faqs, reviews, posts] = await Promise.all([
      SiteSettings.findOne().select('-notifications.telegramBotToken -notifications.telegramChatId -notifications.ntfyTopic'),
      Service.find({ isActive: true }).sort({ order: 1, createdAt: 1 }),
      CoachingGuide.find({ isActive: true }).sort({ createdAt: -1 }),
      Gallery.find().sort({ createdAt: -1 }),
      FAQ.find().sort({ order: 1, createdAt: 1 }),
      Review.find({ isActive: true }).sort({ createdAt: -1 }),
      Post.find({ isActive: true }).sort({ createdAt: -1 })
    ]);
    res.json({ settings, services, coaching, gallery, faqs, reviews, posts });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Post Like Button
router.post('/posts/:id/like', async (req, res) => {
  try {
    const post = await Post.findByIdAndUpdate(req.params.id, { $inc: { likes: 1 } }, { new: true });
    if (!post) return res.status(404).json({ message: 'Post not found' });
    res.json({ likes: post.likes });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Inquiry / Support Submit + Phone Push Notification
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

    // Phone par turant notification bhejein (background me)
    sendPhoneNotification({
      title: `New TOPPER ${type || 'Inquiry'}: ${name}`,
      phone,
      message: `Name: ${name}\nPhone: ${phone}\nService: ${serviceInterested || 'General'}\nMsg: ${message || 'N/A'}`
    });

    res.status(201).json({ message: 'Aapki request mil gayi hai! Humari team turant call karegi.', inquiry: newInquiry });
  } catch (err) {
    res.status(500).json({ message: 'Submit karne me error aaya', error: err.message });
  }
});

module.exports = router;
