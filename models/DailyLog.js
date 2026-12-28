const mongoose = require('mongoose');

const dailyLogSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
  studentCode: { type: String, default: '' },
  studentName: { type: String, required: true },
  phone: { type: String, default: '' },
  department: { type: String, enum: ['Hostel', 'Library', 'Mess'], required: true },
  logType: { type: String, enum: ['Attendance', 'Meal', 'Gatepass', 'PauseMess'], required: true },
  detail: { type: String, default: '' },
  status: { type: String, enum: ['Marked', 'Pending', 'Approved', 'Returned', 'Rejected'], default: 'Marked' },
  dateStr: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('DailyLog', dailyLogSchema);
