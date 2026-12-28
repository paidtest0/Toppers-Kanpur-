const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const { upload } = require('../config/cloudinary');
const { normalizeImageUrl, normalizeMapUrl, normalizeYoutubeUrl } = require('../utils/urlHelper');
const { sendPhoneNotification } = require('../utils/notifier');

const AdminUser = require('../models/AdminUser');
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const Gallery = require('../models/Gallery');
const FAQ = require('../models/FAQ');
const Inquiry = require('../models/Inquiry');
const Review = require('../models/Review');
const Post = require('../models/Post');

const makeSlug = (str = '') => str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await AdminUser.findOne({ email });
    if (!admin) return res.status(400).json({ message: 'Galat Email ya Password' });
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(400).json({ message: 'Galat Email ya Password' });

    const token = jwt.sign({ id: admin._id, email: admin.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, admin: { email: admin.email, name: admin.name } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/change-password', auth, async (req, res) => {
  try {
    const { newEmail, newPassword } = req.body;
    const admin = await AdminUser.findById(req.admin.id);
    if (!admin) return res.status(404).json({ message: 'Admin not found' });
    if (newEmail) admin.email = newEmail;
    if (newPassword && newPassword.length >= 6) admin.password = await bcrypt.hash(newPassword, 10);
    await admin.save();
    res.json({ message: 'Login details update ho gayi!' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Upload Image
router.post('/upload', auth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Koi image select nahi ki gayi' });
  res.json({ url: req.file.path });
});

// Test Phone Notification Button
router.post('/test-notification', auth, async (req, res) => {
  await sendPhoneNotification({
    title: 'Test Notification - TOPPER Kanpur',
    message: 'Badhai ho! Aapke phone par TOPPER Website ka notification system 100% kaam kar raha hai!'
  });
  res.json({ message: 'Test notification aapke phone par bhej diya gaya hai! Check karein.' });
});

// Settings
router.get('/settings', auth, async (req, res) => {
  res.json(await SiteSettings.findOne());
});

router.put('/settings', auth, async (req, res) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) settings = new SiteSettings();
    const body = { ...req.body };
    if (body.logoUrl !== undefined) body.logoUrl = normalizeImageUrl(body.logoUrl);
    if (body.ownerPhotoUrl !== undefined) body.ownerPhotoUrl = normalizeImageUrl(body.ownerPhotoUrl);
    if (body.googleMapEmbedUrl !== undefined) body.googleMapEmbedUrl = normalizeMapUrl(body.googleMapEmbedUrl);
    if (body.aboutVideoUrl !== undefined) body.aboutVideoUrl = normalizeYoutubeUrl(body.aboutVideoUrl);
    Object.assign(settings, body);
    await settings.save();
    res.json({ message: 'Settings save ho gayi!', settings });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Services CRUD
router.get('/services', auth, async (req, res) => {
  res.json(await Service.find().sort({ order: 1, createdAt: 1 }));
});

router.post('/services', auth, async (req, res) => {
  try {
    const body = { ...req.body };
    body.imageUrl = normalizeImageUrl(body.imageUrl);
    body.galleryImages = (body.galleryImages || []).map(normalizeImageUrl).filter(Boolean);
    if (!body.slug) body.slug = makeSlug(body.name).replace(/^topper-/, '');
    res.status(201).json(await Service.create(body));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/services/:id', auth, async (req, res) => {
  try {
    const body = { ...req.body };
    if (body.imageUrl !== undefined) body.imageUrl = normalizeImageUrl(body.imageUrl);
    if (body.galleryImages !== undefined) body.galleryImages = body.galleryImages.map(normalizeImageUrl).filter(Boolean);
    if (!body.slug && body.name) body.slug = makeSlug(body.name).replace(/^topper-/, '');
    res.json(await Service.findByIdAndUpdate(req.params.id, body, { new: true }));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/services/:id', auth, async (req, res) => {
  await Service.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// Coaching CRUD
router.get('/coaching', auth, async (req, res) => res.json(await CoachingGuide.find().sort({ createdAt: -1 })));
router.post('/coaching', auth, async (req, res) => {
  const body = { ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) };
  res.status(201).json(await CoachingGuide.create(body));
});
router.put('/coaching/:id', auth, async (req, res) => {
  const body = { ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) };
  res.json(await CoachingGuide.findByIdAndUpdate(req.params.id, body, { new: true }));
});
router.delete('/coaching/:id', auth, async (req, res) => {
  await CoachingGuide.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// Gallery CRUD
router.get('/gallery', auth, async (req, res) => res.json(await Gallery.find().sort({ createdAt: -1 })));
router.post('/gallery', auth, async (req, res) => {
  const body = { ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) };
  res.status(201).json(await Gallery.create(body));
});
router.delete('/gallery/:id', auth, async (req, res) => {
  await Gallery.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// FAQs CRUD
router.get('/faqs', auth, async (req, res) => res.json(await FAQ.find().sort({ order: 1 })));
router.post('/faqs', auth, async (req, res) => res.status(201).json(await FAQ.create(req.body)));
router.put('/faqs/:id', auth, async (req, res) => res.json(await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true })));
router.delete('/faqs/:id', auth, async (req, res) => {
  await FAQ.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// Reviews CRUD
router.get('/reviews', auth, async (req, res) => res.json(await Review.find().sort({ createdAt: -1 })));
router.post('/reviews', auth, async (req, res) => {
  const body = { ...req.body, photoUrl: normalizeImageUrl(req.body.photoUrl) };
  res.status(201).json(await Review.create(body));
});
router.put('/reviews/:id', auth, async (req, res) => {
  const body = { ...req.body, photoUrl: normalizeImageUrl(req.body.photoUrl) };
  res.json(await Review.findByIdAndUpdate(req.params.id, body, { new: true }));
});
router.delete('/reviews/:id', auth, async (req, res) => {
  await Review.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// Posts (Social Updates Feed) CRUD
router.get('/posts', auth, async (req, res) => res.json(await Post.find().sort({ createdAt: -1 })));
router.post('/posts', auth, async (req, res) => {
  const body = { ...req.body, mediaUrl: normalizeImageUrl(req.body.mediaUrl) };
  res.status(201).json(await Post.create(body));
});
router.put('/posts/:id', auth, async (req, res) => {
  const body = { ...req.body, mediaUrl: normalizeImageUrl(req.body.mediaUrl) };
  res.json(await Post.findByIdAndUpdate(req.params.id, body, { new: true }));
});
router.delete('/posts/:id', auth, async (req, res) => {
  await Post.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// Inquiries CRUD
router.get('/inquiries', auth, async (req, res) => res.json(await Inquiry.find().sort({ createdAt: -1 })));
router.put('/inquiries/:id', auth, async (req, res) => res.json(await Inquiry.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true })));
router.delete('/inquiries/:id', auth, async (req, res) => {
  await Inquiry.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
