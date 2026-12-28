const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const auth = require('../middleware/auth');
const Student = require('../models/Student');
const RecordEntry = require('../models/RecordEntry');
const DailyLog = require('../models/DailyLog');
const RestaurantMenu = require('../models/RestaurantMenu');
const RestaurantOrder = require('../models/RestaurantOrder');
const Expense = require('../models/Expense');
const MockTest = require('../models/MockTest');
const { sendPhoneNotification } = require('../utils/notifier');
const { normalizeImageUrl } = require('../utils/urlHelper');

const clean10 = (p = '') => String(p).replace(/\D/g, '').slice(-10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const currentMonthLabel = () => new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });

async function syncStudentBalance(studentId) {
  if (!studentId) return;
  const records = await RecordEntry.find({ studentId });
  const totalDue = records.reduce((sum, r) => sum + (Number(r.dueAmount) || 0), 0);
  await Student.findByIdAndUpdate(studentId, {
    dueBalance: totalDue,
    feeStatus: totalDue > 0 ? 'Due' : (records.length ? 'Paid' : 'Pending')
  });
}

// ==================== PUBLIC / STUDENT ENDPOINTS ====================
router.get('/menu', async (req, res) => {
  res.json(await RestaurantMenu.find({ isAvailable: true }).sort({ category: 1, name: 1 }));
});

router.post('/orders', async (req, res) => {
  try {
    const { customerName, phone, orderType, locationDetail, items, paymentMode } = req.body;
    if (!customerName || !phone || !items?.length) {
      return res.status(400).json({ message: 'Naam, Phone aur kam se kam 1 item select karein' });
    }
    const totalAmount = items.reduce((s, it) => s + (Number(it.price) * (Number(it.qty) || 1)), 0);
    const orderNo = 'KOT-' + Math.floor(100 + Math.random() * 900);
    const order = await RestaurantOrder.create({
      orderNo, customerName, phone: clean10(phone),
      orderType: orderType || 'Room Delivery',
      locationDetail: locationDetail || '',
      items, totalAmount, paymentMode: paymentMode || 'Cash'
    });

    sendPhoneNotification({
      title: `Restaurant ${orderNo} (${orderType})`,
      phone,
      message: `${customerName} (${locationDetail || orderType})\nItems: ${items.map(i => `${i.name} x${i.qty}`).join(', ')}\nTotal: ₹${totalAmount}`
    });
    res.status(201).json(order);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Public Online Test Series
router.get('/tests', async (req, res) => {
  const tests = await MockTest.find({ isActive: true }).sort({ createdAt: -1 });
  const safe = tests.map(t => ({
    _id: t._id,
    title: t.title,
    examType: t.examType,
    durationMinutes: t.durationMinutes,
    scholarshipOffer: t.scholarshipOffer,
    questionCount: t.questions.length,
    questions: t.questions.map(q => ({ q: q.q, options: q.options })),
    topRankers: [...t.submissions].sort((a, b) => b.score - a.score).slice(0, 10)
  }));
  res.json(safe);
});

router.post('/tests/:id/submit', async (req, res) => {
  try {
    const { studentName, phone, answers } = req.body;
    const test = await MockTest.findById(req.params.id);
    if (!test) return res.status(404).json({ message: 'Test not found' });

    let correctCount = 0, wrongCount = 0;
    const review = test.questions.map((q, idx) => {
      const picked = answers?.[idx];
      const isCorrect = picked === q.correctIdx;
      if (picked !== undefined && picked !== null && picked !== -1) {
        if (isCorrect) correctCount++; else wrongCount++;
      }
      return { q: q.q, options: q.options, picked, correctIdx: q.correctIdx, explanation: q.explanation };
    });

    const score = (correctCount * 4) - wrongCount;
    const totalMarks = test.questions.length * 4;
    const attempted = correctCount + wrongCount;
    const accuracy = attempted ? Math.round((correctCount / attempted) * 100) : 0;

    test.submissions.push({ studentName: studentName || 'Student', phone: clean10(phone), score, totalMarks, correctCount, wrongCount, accuracy });
    await test.save();

    const sorted = [...test.submissions].sort((a, b) => b.score - a.score);
    const rank = sorted.findIndex(s => s.phone === clean10(phone) && s.score === score) + 1;

    sendPhoneNotification({
      title: `Test Result: ${studentName} (${score}/${totalMarks})`,
      phone,
      message: `${test.title}\nScore: ${score}/${totalMarks} | Rank: #${rank} | Accuracy: ${accuracy}%`
    });

    res.json({ score, totalMarks, correctCount, wrongCount, accuracy, rank, totalParticipants: sorted.length, review, topRankers: sorted.slice(0, 10) });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// ==================== ADMIN ERP REGISTER ENDPOINTS ====================
router.get('/summary', auth, async (req, res) => {
  try {
    const today = todayStr();
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

    const [students, records, orders, expenses, logs] = await Promise.all([
      Student.find().select('-password'),
      RecordEntry.find({ createdAt: { $gte: monthStart } }),
      RestaurantOrder.find({ createdAt: { $gte: monthStart } }),
      Expense.find({ dateStr: { $gte: today.slice(0, 7) + '-01' } }),
      DailyLog.find({ dateStr: today })
    ]);

    const todayCollection = records.filter(r => r.createdAt >= todayStart).reduce((s, r) => s + (r.paidAmount || 0), 0)
      + orders.filter(o => o.createdAt >= todayStart && o.status !== 'Cancelled').reduce((s, o) => s + (o.totalAmount || 0), 0);

    const monthCollection = records.reduce((s, r) => s + (r.paidAmount || 0), 0)
      + orders.filter(o => o.status !== 'Cancelled').reduce((s, o) => s + (o.totalAmount || 0), 0);

    const totalBakaya = students.reduce((s, st) => s + (st.dueBalance || 0), 0);
    const monthExpense = expenses.reduce((s, e) => s + (e.paidAmount || e.amount || 0), 0);

    res.json({
      totalStudents: students.length,
      dueStudentsCount: students.filter(s => (s.dueBalance || 0) > 0 || (s.nextDueDate && s.nextDueDate <= today)).length,
      todayCollection,
      monthCollection,
      totalBakaya,
      monthExpense,
      netProfit: monthCollection - monthExpense,
      todayMeals: logs.filter(l => l.logType === 'Meal').length,
      todayAttendance: logs.filter(l => l.logType === 'Attendance').length,
      pendingGatepasses: await DailyLog.countDocuments({ logType: 'Gatepass', status: 'Pending' }),
      activeOrders: orders.filter(o => ['Preparing', 'Ready'].includes(o.status)).length
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// 0.5-Second Direct Phone / Aadhaar / Name Lookup
router.get('/lookup/:query', auth, async (req, res) => {
  try {
    const q = String(req.params.query || '').trim();
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const students = await Student.find({
      $or: [{ phone: regex }, { name: regex }, { aadhaarOrIdNo: regex }, { studentCode: regex }, { guardianPhone: regex }]
    }).select('-password').limit(10);

    const results = await Promise.all(students.map(async (st) => {
      const [records, logs] = await Promise.all([
        RecordEntry.find({ $or: [{ studentId: st._id }, { phone: st.phone }] }).sort({ createdAt: -1 }),
        DailyLog.find({ $or: [{ studentId: st._id }, { phone: st.phone }] }).sort({ createdAt: -1 }).limit(15)
      ]);
      return { student: st, records, logs };
    }));
    res.json(results);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Counter Quick-Register Student (With Aadhaar, Parents, Fee & Deposit)
router.post('/counter-student', auth, async (req, res) => {
  try {
    const {
      name, phone, parentName, guardianPhone, aadhaarOrIdNo, docUrl, homeAddress,
      course, department, assignedFacility, roomOrSeatNo, lockerNo, shiftOrPlan, messPlan,
      securityDeposit, monthlyFee, paidNow, paymentMode, nextDueDate
    } = req.body;

    const phone10 = clean10(phone);
    if (!name || phone10.length !== 10) return res.status(400).json({ message: 'Student Naam aur 10-digit Mobile zaroori hai' });

    let student = await Student.findOne({ phone: phone10 });
    if (student) return res.status(400).json({ message: 'Ye mobile number pehle se registered hai! Lookup me check karein.' });

    const defaultPass = phone10.slice(-6);
    const hashedPassword = await bcrypt.hash(defaultPass, 10);
    const studentCode = 'STU-' + Math.floor(1000 + Math.random() * 9000);

    const mFee = Number(monthlyFee) || 0;
    const paid = Number(paidNow) || 0;
    const due = Math.max(0, mFee - paid);
    const nextDate = nextDueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

    student = await Student.create({
      studentCode, name: name.trim(), phone: phone10, password: hashedPassword,
      parentName: parentName || '', guardianPhone: clean10(guardianPhone),
      aadhaarOrIdNo: aadhaarOrIdNo || '', docUrl: normalizeImageUrl(docUrl),
      homeAddress: homeAddress || '', course: course || 'NEET',
      isVerified: true, assignedFacility: assignedFacility || 'Topper Boys Hostel',
      roomOrSeatNo: roomOrSeatNo || '', lockerNo: lockerNo || '',
      shiftOrPlan: shiftOrPlan || '', messPlan: messPlan || 'None',
      securityDeposit: Number(securityDeposit) || 0,
      monthlyFee: mFee, dueBalance: due, feeStatus: due > 0 ? 'Due' : 'Paid',
      nextDueDate: nextDate, validTill: nextDate
    });

    if (mFee > 0 || paid > 0) {
      await RecordEntry.create({
        studentId: student._id, studentName: student.name, phone: phone10,
        department: department || 'Hostel', roomOrSeat: roomOrSeatNo || '',
        monthLabel: currentMonthLabel(), totalFee: mFee, paidAmount: paid, dueAmount: due,
        paymentMode: paymentMode || 'Cash', status: due === 0 ? 'Paid' : (paid > 0 ? 'Partial' : 'Due'),
        note: `Admission Entry (Deposit: ₹${Number(securityDeposit) || 0})`
      });
    }

    res.status(201).json({ message: `Student Registered! Default Login Password: ${defaultPass}`, student });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Auto Monthly Bill Generator
router.post('/generate-monthly-bills', auth, async (req, res) => {
  try {
    const today = todayStr();
    const month = currentMonthLabel();
    const forceAll = Boolean(req.body?.forceAll);

    const students = await Student.find({ isVerified: true, monthlyFee: { $gt: 0 } });
    let createdCount = 0;

    for (const st of students) {
      const isDue = forceAll || !st.nextDueDate || st.nextDueDate <= today;
      if (!isDue) continue;

      const alreadyBilled = await RecordEntry.findOne({ studentId: st._id, monthLabel: month });
      if (alreadyBilled) continue;

      let dept = 'Hostel';
      const fac = (st.assignedFacility || '').toLowerCase();
      if (fac.includes('library')) dept = 'Library';
      else if (fac.includes('mess') || fac.includes('bhojnalaya')) dept = 'Mess';

      await RecordEntry.create({
        studentId: st._id, studentName: st.name, phone: st.phone, department: dept,
        roomOrSeat: st.roomOrSeatNo || '', monthLabel: month,
        totalFee: st.monthlyFee, paidAmount: 0, dueAmount: st.monthlyFee,
        status: 'Due', note: `Auto Monthly Bill (${month})`
      });

      const nextD = new Date(); nextD.setMonth(nextD.getMonth() + 1);
      st.nextDueDate = nextD.toISOString().slice(0, 10);
      await st.save();
      await syncStudentBalance(st._id);
      createdCount++;
    }

    res.json({ message: `${createdCount} students ke liye ${month} ka Monthly Bill generate ho gaya!` });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Fee & Bakaya Register CRUD
router.get('/records', auth, async (req, res) => {
  const { department, status, search } = req.query;
  const filter = {};
  if (department && department !== 'All') filter.department = department;
  if (status && status !== 'All') filter.status = status;
  if (search) {
    const r = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ studentName: r }, { phone: r }, { roomOrSeat: r }];
  }
  res.json(await RecordEntry.find(filter).sort({ createdAt: -1 }).limit(200));
});

router.post('/records', auth, async (req, res) => {
  try {
    const { phone, studentName, department, roomOrSeat, monthLabel, totalFee, paidAmount, paymentMode, note } = req.body;
    const phone10 = clean10(phone);
    const st = await Student.findOne({ phone: phone10 });
    const tot = Number(totalFee) || 0;
    const paid = Number(paidAmount) || 0;
    const due = Math.max(0, tot - paid);

    const rec = await RecordEntry.create({
      studentId: st?._id || null, studentName: studentName || st?.name || 'Student', phone: phone10,
      department: department || 'Hostel', roomOrSeat: roomOrSeat || st?.roomOrSeatNo || '',
      monthLabel: monthLabel || currentMonthLabel(), totalFee: tot, paidAmount: paid, dueAmount: due,
      paymentMode: paymentMode || 'Cash', status: due === 0 ? 'Paid' : (paid > 0 ? 'Partial' : 'Due'), note: note || ''
    });
    if (st) await syncStudentBalance(st._id);
    res.status(201).json(rec);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

router.put('/records/:id', auth, async (req, res) => {
  try {
    const rec = await RecordEntry.findById(req.params.id);
    if (!rec) return res.status(404).json({ message: 'Record not found' });
    const addPayment = Number(req.body.addPayment) || 0;
    if (addPayment > 0) {
      rec.paidAmount += addPayment;
      rec.dueAmount = Math.max(0, rec.totalFee - rec.paidAmount);
      rec.status = rec.dueAmount === 0 ? 'Paid' : 'Partial';
      if (req.body.paymentMode) rec.paymentMode = req.body.paymentMode;
      if (req.body.note) rec.note = req.body.note;
    }
    await rec.save();
    if (rec.studentId) await syncStudentBalance(rec.studentId);
    res.json(rec);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

router.delete('/records/:id', auth, async (req, res) => {
  const rec = await RecordEntry.findByIdAndDelete(req.params.id);
  if (rec?.studentId) await syncStudentBalance(rec.studentId);
  res.json({ message: 'Deleted' });
});

// QR Scan & Daily Logs (Attendance, Meal, Gatepass)
router.get('/logs', auth, async (req, res) => {
  const { dateStr, department, logType } = req.query;
  const filter = {};
  if (dateStr) filter.dateStr = dateStr;
  if (department && department !== 'All') filter.department = department;
  if (logType && logType !== 'All') filter.logType = logType;
  res.json(await DailyLog.find(filter).sort({ createdAt: -1 }).limit(200));
});

router.post('/logs/scan', auth, async (req, res) => {
  try {
    const { query, department, logType, detail } = req.body;
    const raw = String(query || '').trim();
    const stuMatch = raw.match(/STU-\d+/i);
    const phoneDigits = raw.replace(/\D/g, '').slice(-10);

    const student = await Student.findOne({
      $or: [
        ...(stuMatch ? [{ studentCode: stuMatch[0].toUpperCase() }] : []),
        ...(phoneDigits.length >= 10 ? [{ phone: phoneDigits }] : []),
        { studentCode: raw.toUpperCase() }
      ]
    }).select('-password');

    if (!student) return res.status(404).json({ message: 'Student nahi mila! Sahi QR ya Phone/STU-ID daalein.' });

    const log = await DailyLog.create({
      studentId: student._id, studentCode: student.studentCode, studentName: student.name, phone: student.phone,
      department: department || 'Mess', logType: logType || 'Meal',
      detail: detail || (logType === 'Meal' ? 'Meal Marked' : 'Present'),
      status: 'Marked', dateStr: todayStr()
    });

    if (logType === 'Attendance') {
      await Student.findByIdAndUpdate(student._id, { $inc: { attendanceStreak: 1 } });
    }
    res.status(201).json({ message: `${student.name} (${student.studentCode}) - ${logType} Marked!`, student, log });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/logs/:id', auth, async (req, res) => {
  res.json(await DailyLog.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }));
});
router.delete('/logs/:id', auth, async (req, res) => {
  await DailyLog.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' });
});

// Restaurant Menu & KOT Admin
router.get('/menu/all', auth, async (req, res) => res.json(await RestaurantMenu.find().sort({ category: 1 })));
router.post('/menu', auth, async (req, res) => res.status(201).json(await RestaurantMenu.create({ ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) })));
router.put('/menu/:id', auth, async (req, res) => res.json(await RestaurantMenu.findByIdAndUpdate(req.params.id, { ...req.body, imageUrl: normalizeImageUrl(req.body.imageUrl) }, { new: true })));
router.delete('/menu/:id', auth, async (req, res) => { await RestaurantMenu.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); });

router.get('/orders', auth, async (req, res) => res.json(await RestaurantOrder.find().sort({ createdAt: -1 }).limit(150)));
router.put('/orders/:id', auth, async (req, res) => res.json(await RestaurantOrder.findByIdAndUpdate(req.params.id, req.body, { new: true })));
router.delete('/orders/:id', auth, async (req, res) => { await RestaurantOrder.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); });

// Expenses, Rashan, Staff & Vendor Khata
router.get('/expenses', auth, async (req, res) => res.json(await Expense.find().sort({ dateStr: -1, createdAt: -1 }).limit(200)));
router.post('/expenses', auth, async (req, res) => {
  const amt = Number(req.body.amount) || 0;
  const paid = req.body.paidAmount !== undefined ? Number(req.body.paidAmount) : amt;
  res.status(201).json(await Expense.create({ ...req.body, amount: amt, paidAmount: paid, dueAmount: Math.max(0, amt - paid), dateStr: req.body.dateStr || todayStr() }));
});
router.delete('/expenses/:id', auth, async (req, res) => { await Expense.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); });

// Mock Tests Admin
router.get('/tests/admin', auth, async (req, res) => res.json(await MockTest.find().sort({ createdAt: -1 })));
router.post('/tests/admin', auth, async (req, res) => res.status(201).json(await MockTest.create(req.body)));
router.delete('/tests/admin/:id', auth, async (req, res) => { await MockTest.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); });

// Excel / CSV Export
router.get('/export/:type', auth, async (req, res) => {
  const csvEsc = (v = '') => `"${String(v ?? '').replace(/"/g, '""')}"`;
  let headers = [], rows = [];
  const t = req.params.type;

  if (t === 'students') {
    headers = ['Code', 'Name', 'Phone', 'Parent Name', 'Parent Phone', 'Aadhaar', 'Facility', 'Room/Seat', 'Monthly Fee', 'Bakaya', 'Status', 'Next Due'];
    const data = await Student.find().sort({ createdAt: -1 });
    rows = data.map(s => [s.studentCode, s.name, s.phone, s.parentName, s.guardianPhone, s.aadhaarOrIdNo, s.assignedFacility, s.roomOrSeatNo, s.monthlyFee, s.dueBalance, s.feeStatus, s.nextDueDate]);
  } else if (t === 'records') {
    headers = ['Date', 'Student', 'Phone', 'Dept', 'Room/Seat', 'Month', 'Total Fee', 'Paid', 'Bakaya', 'Mode', 'Status', 'Note'];
    const data = await RecordEntry.find().sort({ createdAt: -1 });
    rows = data.map(r => [r.createdAt.toISOString().slice(0, 10), r.studentName, r.phone, r.department, r.roomOrSeat, r.monthLabel, r.totalFee, r.paidAmount, r.dueAmount, r.paymentMode, r.status, r.note]);
  } else if (t === 'orders') {
    headers = ['Order No', 'Date', 'Customer', 'Phone', 'Type', 'Location', 'Amount', 'Pay Mode', 'Pay Status', 'Status'];
    const data = await RestaurantOrder.find().sort({ createdAt: -1 });
    rows = data.map(o => [o.orderNo, o.createdAt.toISOString().slice(0, 10), o.customerName, o.phone, o.orderType, o.locationDetail, o.totalAmount, o.paymentMode, o.paymentStatus, o.status]);
  } else if (t === 'expenses') {
    headers = ['Date', 'Title', 'Category', 'Department', 'Vendor/Staff', 'Total', 'Paid', 'Bakaya', 'Note'];
    const data = await Expense.find().sort({ dateStr: -1 });
    rows = data.map(e => [e.dateStr, e.title, e.category, e.department, e.vendorOrStaffName, e.amount, e.paidAmount, e.dueAmount, e.note]);
  } else {
    return res.status(400).json({ message: 'Invalid export type' });
  }

  const csv = [headers.map(csvEsc).join(','), ...rows.map(r => r.map(csvEsc).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=topper-${t}-${todayStr()}.csv`);
  res.send(csv);
});

module.exports = router;
