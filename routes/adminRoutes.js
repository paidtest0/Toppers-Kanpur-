const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const { upload } = require('../config/cloudinary');
const { normalizeImageUrl, normalizeMapUrl, normalizeVideoUrl } = require('../utils/urlHelper');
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
const Offer = require('../models/Offer');
const Student = require('../models/Student');
const PushSubscription = require('../models/PushSubscription');

const makeSlug = (str = '') => str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// 1. Admin Login & Password
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await AdminUser.findOne({ email });
    if (!admin) return res.status(400).json({ message: 'Galat Email ya Password' });
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(400).json({ message: 'Galat Email ya Password' });
    const token = jwt.sign({ id: admin._id, email: admin.email, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, admin: { email: admin.email, name: admin.name } });
  } catch (err) { res.status(500).json({ message: err.message }); }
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
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// 2. Media Upload (Photo / Video)
router.post('/upload', auth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'File select nahi ki gayi' });
  res.json({ url: req.file.path });
});

// 3. Direct Phone Chrome Web Push Notification
router.get('/push/public-key', auth, async (req, res) => {
  const settings = await SiteSettings.findOne();
  res.json({ publicKey: settings?.vapidPublicKey || '' });
});

router.post('/push/subscribe', auth, async (req, res) => {
  try {
    const { subscription, deviceLabel } = req.body;
    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return res.status(400).json({ message: 'Invalid push subscription' });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      { endpoint: subscription.endpoint, keys: subscription.keys, deviceLabel: deviceLabel || 'Admin Phone' },
      { upsert: true, new: true }
    );
    res.json({ message: 'Phone Chrome Notification connect ho gaya!' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/test-notification', auth, async (req, res) => {
  const result = await sendPhoneNotification({
    title: 'Test Alert - TOPPER Kanpur',
    message: 'Badhai ho! Aapke phone par TOPPER ka notification system 100% kaam kar raha hai!'
  });
  if (!result.sent) return res.status(400).json({ message: result.error || 'Notification fail hua' });
  res.json({ message: `Notification bhej diya gaya (${result.channels.join(', ')})!` });
});

// 4. Students Management (Aadhaar, Parents, Room/Seat, Deposit, Fee & Due Date)
router.get('/students', auth, async (req, res) => {
  const list = await Student.find().select('-password').sort({ createdAt: -1 });
  res.json(list);
});

router.put('/students/:id', auth, async (req, res) => {
  try {
    const allowed = [
      'name', 'parentName', 'guardianPhone', 'aadhaarOrIdNo', 'docUrl', 'homeAddress',
      'isVerified', 'assignedFacility', 'roomOrSeatNo', 'lockerNo', 'shiftOrPlan', 'messPlan',
      'securityDeposit', 'monthlyFee', 'dueBalance', 'feeStatus', 'nextDueDate', 'validTill', 'adminNote'
    ];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
    if (updates.docUrl) updates.docUrl = normalizeImageUrl(updates.docUrl);
    const updated = await Student.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
    res.json(updated);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

router.delete('/students/:id', auth, async (req, res) => {
  await Student.findByIdAndDelete(req.params.id);
  res.json({ message: 'Student deleted' });
});

// 5. Site Settings (Logo, QR, Mess Menu, Owner Profile, Contact, Map, Notifications)
router.get('/settings', auth, async (req, res) => {
  res.json(await SiteSettings.findOne().select('-vapidPrivateKey'));
});

router.put('/settings', auth, async (req, res) => {
  try {
    let settings = await SiteSettings.findOne();
    if (!settings) settings = new SiteSettings();
    const body = { ...req.body };
    delete body.vapidPublicKey;
    delete body.vapidPrivateKey;
    if (body.logoUrl !== undefined) body.logoUrl = normalizeImageUrl(body.logoUrl);
    if (body.ownerPhotoUrl !== undefined) body.ownerPhotoUrl = normalizeImageUrl(body.ownerPhotoUrl);
    if (body.paymentQrUrl !== undefined) body.paymentQrUrl = normalizeImageUrl(body.paymentQrUrl);
    if (body.googleMapEmbedUrl !== undefined) body.googleMapEmbedUrl = normalizeMapUrl(body.googleMapEmbedUrl);
    if (body.aboutVideoUrl !== undefined) body.aboutVideoUrl = normalizeVideoUrl(body.aboutVideoUrl);
    Object.assign(settings, body);
    await settings.save();
    res.json({ message: 'Settings save ho gayi!', settings });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// 6. Services CRUD
router.get('/services', auth, async (req, res) => res.json(await Service.find().sort({ order: 1, createdAt: 1 })));
router.post('/services', auth, async (req, res) => {
  try {
    const body = { ...req.body };
    body.imageUrl = normalizeImageUrl(body.imageUrl);
    body.videoUrl = normalizeVideoUrl(body.videoUrl);
    body.galleryImages = (body.galleryImages || []).map(normalizeImageUrl).filter(Boolean);
    if (!body.slug) body.slug = makeSlug(body.name).replace(/^topper-/, '');
    res.status(201).json(await Service.create(body));
  } catch (err) { res.status(400).json({ message: err.message }); }
});
router.put('/services/:id', auth, async (req, res) => {
  try {
    const body = { ...req.body };
    if (body.imageUrl !== undefined) body.imageUrl = normalizeImageUrl(body.imageUrl);
    if (body.videoUrl !== undefined) body.videoUrl = normalizeVideoUrl(body.videoUrl);
    if (body.galleryImages !== undefined) body.galleryImages = body.galleryImages.map(normalizeImageUrl).filter(Boolean);
    if (!body.slug && body.name) body.slug = makeSlug(body.name).replace(/^topper-/, '');
    res.json(await Service.findByIdAndUpdate(req.params.id, body, { new: true }));
  } catch (err) { res.status(400).json({ message: err.message }); }
});
router.delete('/services/:id', auth, async (req, res) => {
  await Service.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 7. Offers CRUD
router.get('/offers', auth, async (req, res) => res.json(await Offer.find().sort({ createdAt: -1 })));
router.post('/offers', auth, async (req, res) => res.status(201).json(await Offer.create({ ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) })));
router.put('/offers/:id', auth, async (req, res) => res.json(await Offer.findByIdAndUpdate(req.params.id, { ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) }, { new: true })));
router.delete('/offers/:id', auth, async (req, res) => {
  await Offer.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 8. Coaching Guide CRUD
router.get('/coaching', auth, async (req, res) => res.json(await CoachingGuide.find().sort({ createdAt: -1 })));
router.post('/coaching', auth, async (req, res) => res.status(201).json(await CoachingGuide.create({ ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl), videoUrl: normalizeVideoUrl(req.body.videoUrl) })));
router.put('/coaching/:id', auth, async (req, res) => res.json(await CoachingGuide.findByIdAndUpdate(req.params.id, { ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl), videoUrl: normalizeVideoUrl(req.body.videoUrl) }, { new: true })));
router.delete('/coaching/:id', auth, async (req, res) => {
  await CoachingGuide.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 9. Gallery CRUD
router.get('/gallery', auth, async (req, res) => res.json(await Gallery.find().sort({ createdAt: -1 })));
router.post('/gallery', auth, async (req, res) => res.status(201).json(await Gallery.create({ ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) })));
router.delete('/gallery/:id', auth, async (req, res) => {
  await Gallery.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 10. FAQs CRUD
router.get('/faqs', auth, async (req, res) => res.json(await FAQ.find().sort({ order: 1 })));
router.post('/faqs', auth, async (req, res) => res.status(201).json(await FAQ.create(req.body)));
router.put('/faqs/:id', auth, async (req, res) => res.json(await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true })));
router.delete('/faqs/:id', auth, async (req, res) => {
  await FAQ.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 11. Reviews CRUD
router.get('/reviews', auth, async (req, res) => res.json(await Review.find().sort({ createdAt: -1 })));
router.post('/reviews', auth, async (req, res) => res.status(201).json(await Review.create({ ...req.body, photoUrl: normalizeImageUrl(req.body.photoUrl) })));
router.put('/reviews/:id', auth, async (req, res) => res.json(await Review.findByIdAndUpdate(req.params.id, { ...req.body, photoUrl: normalizeImageUrl(req.body.photoUrl) }, { new: true })));
router.delete('/reviews/:id', auth, async (req, res) => {
  await Review.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 12. Posts CRUD
router.get('/posts', auth, async (req, res) => res.json(await Post.find().sort({ createdAt: -1 })));
router.post('/posts', auth, async (req, res) => {
  const isVid = req.body.mediaType === 'video';
  res.status(201).json(await Post.create({ ...req.body, mediaUrl: isVid ? normalizeVideoUrl(req.body.mediaUrl) : normalizeImageUrl(req.body.mediaUrl) }));
});
router.put('/posts/:id', auth, async (req, res) => {
  const isVid = req.body.mediaType === 'video';
  res.json(await Post.findByIdAndUpdate(req.params.id, { ...req.body, mediaUrl: isVid ? normalizeVideoUrl(req.body.mediaUrl) : normalizeImageUrl(req.body.mediaUrl) }, { new: true }));
});
router.delete('/posts/:id', auth, async (req, res) => {
  await Post.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// 13. Inquiries, Seat Approval & Live Chat
router.get('/inquiries', auth, async (req, res) => res.json(await Inquiry.find().sort({ createdAt: -1 })));

router.put('/inquiries/:id', auth, async (req, res) => {
  try {
    const inq = await Inquiry.findById(req.params.id);
    if (!inq) return res.status(404).json({ message: 'Not found' });
    const { status, adminRemark, paymentStatus } = req.body;
    if (status) inq.status = status;
    if (adminRemark !== undefined) inq.adminRemark = adminRemark;
    if (paymentStatus && inq.payment) inq.payment.paymentStatus = paymentStatus;

    if (status === 'Approved' && !inq.seatDeducted) {
      if (inq.serviceId) await Service.findOneAndUpdate({ _id: inq.serviceId, availableSeats: { $gt: 0 } }, { $inc: { availableSeats: -1 } });
      if (inq.offerId) await Offer.findOneAndUpdate({ _id: inq.offerId, seatsLeft: { $gt: 0 } }, { $inc: { seatsLeft: -1 } });
      inq.seatDeducted = true;
      if (inq.payment && inq.payment.paymentStatus === 'Pending') inq.payment.paymentStatus = 'Verified';
    }
    await inq.save();
    res.json(inq);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

router.post('/inquiries/:id/chat', auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ message: 'Message khali hai' });
    const inq = await Inquiry.findById(req.params.id);
    if (!inq) return res.status(404).json({ message: 'Not found' });
    inq.messages.push({ sender: 'admin', text: text.trim() });
    await inq.save();
    res.json(inq);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.delete('/inquiries/:id', auth, async (req, res) => {
  await Inquiry.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
