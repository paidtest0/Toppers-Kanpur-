const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const { upload } = require('../config/cloudinary');

const AdminUser = require('../models/AdminUser');
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const Gallery = require('../models/Gallery');
const FAQ = require('../models/FAQ');
const Inquiry = require('../models/Inquiry');

// 1. Admin Login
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

// 2. Change Admin Email/Password
router.post('/change-password', auth, async (req, res) => {
  try {
    const { newEmail, newPassword } = req.body;
    const admin = await AdminUser.findById(req.admin.id);
    if (!admin) return res.status(404).json({ message: 'Admin not found' });

    if (newEmail) admin.email = newEmail;
    if (newPassword && newPassword.length >= 6) {
      admin.password = await bcrypt.hash(newPassword, 10);
    }
    await admin.save();
    res.json({ message: 'Login details update ho gayi!' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. Image Upload (Cloudinary)
router.post('/upload', auth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Koi image select nahi ki gayi' });
  res.json({ url: req.file.path });
});

// 4. Site Settings (Logo, Owner Profile, Contact, Map, Social)
router.get('/settings', auth, async (req, res) => {
  const settings = await SiteSettings.findOne();
  res.json(settings);
});

router.put('/settings', auth, async (req, res) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) settings = new SiteSettings();
    Object.assign(settings, req.body);
    await settings.save();
    res.json({ message: 'Settings save ho gayi!', settings });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. Services CRUD (Hostel, Library, Restaurant, Bhojnalaya, etc.)
router.get('/services', auth, async (req, res) => {
  const services = await Service.find().sort({ order: 1, createdAt: 1 });
  res.json(services);
});

router.post('/services', auth, async (req, res) => {
  try {
    const service = await Service.create(req.body);
    res.status(201).json(service);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/services/:id', auth, async (req, res) => {
  try {
    const updated = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/services/:id', auth, async (req, res) => {
  await Service.findByIdAndDelete(req.params.id);
  res.json({ message: 'Service delete ho gayi' });
});

// 6. Kanpur NEET/IIT Coaching Guide CRUD
router.get('/coaching', auth, async (req, res) => {
  const list = await CoachingGuide.find().sort({ createdAt: -1 });
  res.json(list);
});

router.post('/coaching', auth, async (req, res) => {
  try {
    const item = await CoachingGuide.create(req.body);
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/coaching/:id', auth, async (req, res) => {
  try {
    const updated = await CoachingGuide.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/coaching/:id', auth, async (req, res) => {
  await CoachingGuide.findByIdAndDelete(req.params.id);
  res.json({ message: 'Coaching item delete ho gaya' });
});

// 7. Gallery CRUD
router.get('/gallery', auth, async (req, res) => {
  const items = await Gallery.find().sort({ createdAt: -1 });
  res.json(items);
});

router.post('/gallery', auth, async (req, res) => {
  try {
    const item = await Gallery.create(req.body);
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/gallery/:id', auth, async (req, res) => {
  await Gallery.findByIdAndDelete(req.params.id);
  res.json({ message: 'Photo delete ho gayi' });
});

// 8. FAQ CRUD
router.get('/faqs', auth, async (req, res) => {
  const faqs = await FAQ.find().sort({ order: 1 });
  res.json(faqs);
});

router.post('/faqs', auth, async (req, res) => {
  try {
    const faq = await FAQ.create(req.body);
    res.status(201).json(faq);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/faqs/:id', auth, async (req, res) => {
  try {
    const updated = await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/faqs/:id', auth, async (req, res) => {
  await FAQ.findByIdAndDelete(req.params.id);
  res.json({ message: 'FAQ delete ho gaya' });
});

// 9. Inquiries & Support Requests Manager
router.get('/inquiries', auth, async (req, res) => {
  const list = await Inquiry.find().sort({ createdAt: -1 });
  res.json(list);
});

router.put('/inquiries/:id', auth, async (req, res) => {
  const updated = await Inquiry.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  res.json(updated);
});

router.delete('/inquiries/:id', auth, async (req, res) => {
  await Inquiry.findByIdAndDelete(req.params.id);
  res.json({ message: 'Inquiry delete ho gayi' });
});

module.exports = router;
