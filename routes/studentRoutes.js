const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const studentAuth = require('../middleware/studentAuth');
const { upload } = require('../config/cloudinary');
const Student = require('../models/Student');
const Inquiry = require('../models/Inquiry');
const RecordEntry = require('../models/RecordEntry');
const DailyLog = require('../models/DailyLog');
const RestaurantOrder = require('../models/RestaurantOrder');
const { sendPhoneNotification } = require('../utils/notifier');

const clean10 = (p = '') => String(p).replace(/\D/g, '').slice(-10);
const todayStr = () => new Date().toISOString().slice(0, 10);

router.post('/register', async (req, res) => {
  try {
    const { name, phone, email, password, course, coachingName, parentName, guardianPhone, aadhaarOrIdNo, homeAddress } = req.body;
    const phone10 = clean10(phone);
    if (!name || phone10.length !== 10 || !password || password.length < 6) {
      return res.status(400).json({ message: 'Sahi Naam, 10-digit Mobile No. aur kam se kam 6-char Password daalein' });
    }
    if (await Student.findOne({ phone: phone10 })) {
      return res.status(400).json({ message: 'Ye mobile number pehle se registered hai! Login karein.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const studentCode = 'STU-' + Math.floor(1000 + Math.random() * 9000);

    const student = await Student.create({
      studentCode, name: name.trim(), phone: phone10, email: (email || '').trim(),
      password: hashedPassword, course: course || 'NEET', coachingName: coachingName || '',
      parentName: parentName || '', guardianPhone: clean10(guardianPhone),
      aadhaarOrIdNo: aadhaarOrIdNo || '', homeAddress: homeAddress || ''
    });

    sendPhoneNotification({
      title: `New Student Signup: ${student.name}`,
      phone: phone10,
      message: `ID: ${studentCode} | Phone: ${phone10} | Course: ${student.course}`
    });

    const token = jwt.sign({ id: student._id, phone: student.phone, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '30d' });
    const safeStudent = student.toObject(); delete safeStudent.password;
    res.status(201).json({ token, student: safeStudent });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    const phone10 = clean10(phone);
    const student = await Student.findOne({ $or: [{ phone: phone10 }, { email: String(phone || '').trim() }] });
    if (!student) return res.status(400).json({ message: 'Account nahi mila! Signup karein.' });
    const isMatch = await bcrypt.compare(password, student.password);
    if (!isMatch) return res.status(400).json({ message: 'Galat Password' });

    const token = jwt.sign({ id: student._id, phone: student.phone, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '30d' });
    const safeStudent = student.toObject(); delete safeStudent.password;
    res.json({ token, student: safeStudent });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.get('/me', studentAuth, async (req, res) => {
  try {
    const student = await Student.findById(req.student.id).select('-password');
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const [tickets, records, logs, orders] = await Promise.all([
      Inquiry.find({ phone: { $regex: student.phone + '$' } }).sort({ createdAt: -1 }),
      RecordEntry.find({ $or: [{ studentId: student._id }, { phone: student.phone }] }).sort({ createdAt: -1 }),
      DailyLog.find({ $or: [{ studentId: student._id }, { phone: student.phone }] }).sort({ createdAt: -1 }).limit(30),
      RestaurantOrder.find({ phone: student.phone }).sort({ createdAt: -1 }).limit(15)
    ]);
    res.json({ student, tickets, records, logs, orders });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/me', studentAuth, async (req, res) => {
  try {
    const { name, email, photoUrl, course, coachingName, parentName, guardianPhone, aadhaarOrIdNo, docUrl, homeAddress } = req.body;
    const student = await Student.findById(req.student.id);
    if (!student) return res.status(404).json({ message: 'Not found' });
    if (name) student.name = name.trim();
    if (email !== undefined) student.email = email.trim();
    if (photoUrl !== undefined) student.photoUrl = photoUrl.trim();
    if (course !== undefined) student.course = course;
    if (coachingName !== undefined) student.coachingName = coachingName;
    if (parentName !== undefined) student.parentName = parentName;
    if (guardianPhone !== undefined) student.guardianPhone = clean10(guardianPhone);
    if (aadhaarOrIdNo !== undefined) student.aadhaarOrIdNo = aadhaarOrIdNo;
    if (docUrl !== undefined) student.docUrl = docUrl;
    if (homeAddress !== undefined) student.homeAddress = homeAddress;
    await student.save();

    const safeStudent = student.toObject(); delete safeStudent.password;
    res.json({ student: safeStudent });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/upload-photo', studentAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Photo select nahi ki gayi' });
  res.json({ url: req.file.path });
});

// Gatepass / Leave Request
router.post('/gatepass', studentAuth, async (req, res) => {
  try {
    const { detail } = req.body;
    if (!detail) return res.status(400).json({ message: 'Leave reason & dates likhein' });
    const student = await Student.findById(req.student.id);
    const log = await DailyLog.create({
      studentId: student._id, studentCode: student.studentCode, studentName: student.name, phone: student.phone,
      department: 'Hostel', logType: 'Gatepass', detail, status: 'Pending', dateStr: todayStr()
    });
    sendPhoneNotification({
      title: `Gatepass Request: ${student.name}`,
      phone: student.phone,
      message: `${student.name} (${student.roomOrSeatNo}): ${detail}`
    });
    res.status(201).json(log);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Pause / Resume Mess
router.post('/toggle-mess-pause', studentAuth, async (req, res) => {
  try {
    const student = await Student.findById(req.student.id);
    student.messPaused = !student.messPaused;
    await student.save();
    await DailyLog.create({
      studentId: student._id, studentCode: student.studentCode, studentName: student.name, phone: student.phone,
      department: 'Mess', logType: 'PauseMess',
      detail: student.messPaused ? 'Mess Paused by Student' : 'Mess Resumed by Student',
      status: 'Marked', dateStr: todayStr()
    });
    sendPhoneNotification({
      title: `Mess ${student.messPaused ? 'Paused' : 'Resumed'}: ${student.name}`,
      phone: student.phone,
      message: `${student.name} (${student.phone}) ne Mess ${student.messPaused ? 'Pause' : 'Resume'} kiya.`
    });
    res.json({ messPaused: student.messPaused });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
