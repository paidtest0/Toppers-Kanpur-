const mongoose = require('mongoose');

const recordEntrySchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
  studentName: { type: String, required: true },
  phone: { type: String, required: true },
  department: { type: String, enum: ['Hostel', 'Library', 'Mess', 'Restaurant', 'Coaching'], required: true },
  roomOrSeat: { type: String, default: '' },
  monthLabel: { type: String, default: '' },
  totalFee: { type: Number, required: true, default: 0 },
  paidAmount: { type: Number, required: true, default: 0 },
  dueAmount: { type: Number, default: 0 },
  paymentMode: { type: String, enum: ['Cash', 'UPI', 'Online'], default: 'Cash' },
  status: { type: String, enum: ['Paid', 'Partial', 'Due'], default: 'Paid' },
  note: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('RecordEntry', recordEntrySchema);
