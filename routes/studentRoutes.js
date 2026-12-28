const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const studentAuth = require('../middleware/studentAuth');
const { upload } = require('../config/cloudinary');
const Student = require('../models/Student');
const Inquiry = require('../models/Inquiry');
const { sendPhoneNotification } = require('../utils/notifier');

const clean10 = (p = '') => String(p).replace(/\D/g, '').slice(-10);

// Register Student
router.post('/register', async (req, res) => {
  try {
    const { name, phone, email, password, course, coachingName, guardianPhone } = req.body;
    const phone10 = clean10(phone);
    if (!name || phone10.length !== 10 || !password || password.length < 6) {
      return res.status(400).json({ message: 'Sahi Naam, 10-digit Mobile No. aur kam se kam 6-char Password daalein' });
    }

    if (await Student.findOne({ phone: phone10 })) {
      return res.status(400).json({ message: 'Ye mobile number pehle se registered hai! Kripya Login karein.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const studentCode = 'STU-' + Math.floor(1000 + Math.random() * 9000);

    const student = await Student.create({
      studentCode,
      name: name.trim(),
      phone: phone10,
      email: (email || '').trim(),
      password: hashedPassword,
      course: course || 'NEET',
      coachingName: coachingName || '',
      guardianPhone: clean10(guardianPhone)
    });

    sendPhoneNotification({
      title: `New Student Signup: ${student.name}`,
      phone: phone10,
      message: `Student ID: ${studentCode}\nName: ${student.name}\nPhone: ${phone10}\nCourse: ${student.course}`
    });

    const token = jwt.sign({ id: student._id, phone: student.phone, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '30d' });
    const safeStudent = student.toObject();
    delete safeStudent.password;

    res.status(201).json({ token, student: safeStudent });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Login Student
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    const phone10 = clean10(phone);
    const student = await Student.findOne({ $or: [{ phone: phone10 }, { email: String(phone || '').trim() }] });
    if (!student) return res.status(400).json({ message: 'Account nahi mila! Pehle Signup karein.' });

    const isMatch = await bcrypt.compare(password, student.password);
    if (!isMatch) return res.status(400).json({ message: 'Galat Password' });

    const token = jwt.sign({ id: student._id, phone: student.phone, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '30d' });
    const safeStudent = student.toObject();
    delete safeStudent.password;
    res.json({ token, student: safeStudent });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get Student Dashboard (Profile + Bookings/Tokens)
router.get('/me', studentAuth, async (req, res) => {
  try {
    const student = await Student.findById(req.student.id).select('-password');
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const tickets = await Inquiry.find({ phone: { $regex: student.phone + '$' } }).sort({ createdAt: -1 });
    res.json({ student, tickets });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update Student Profile
router.put('/me', studentAuth, async (req, res) => {
  try {
    const { name, email, photoUrl, course, coachingName, guardianPhone } = req.body;
    const student = await Student.findById(req.student.id);
    if (!student) return res.status(404).json({ message: 'Not found' });
    if (name) student.name = name.trim();
    if (email !== undefined) student.email = email.trim();
    if (photoUrl !== undefined) student.photoUrl = photoUrl.trim();
    if (course !== undefined) student.course = course;
    if (coachingName !== undefined) student.coachingName = coachingName;
    if (guardianPhone !== undefined) student.guardianPhone = clean10(guardianPhone);
    await student.save();

    const safeStudent = student.toObject();
    delete safeStudent.password;
    res.json({ student: safeStudent });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Upload Student Photo
router.post('/upload-photo', studentAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Photo select nahi ki gayi' });
  res.json({ url: req.file.path });
});

module.exports = router;
