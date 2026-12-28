const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  studentCode: { type: String, unique: true },
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true },
  email: { type: String, default: '' },
  password: { type: String, required: true },
  photoUrl: { type: String, default: '' },
  course: { type: String, default: 'NEET' },
  coachingName: { type: String, default: '' },

  // Parents, Aadhaar & Address Record
  parentName: { type: String, default: '' },
  guardianPhone: { type: String, default: '' },
  aadhaarOrIdNo: { type: String, default: '' },
  docUrl: { type: String, default: '' },
  homeAddress: { type: String, default: '' },

  // Hostel / Library / Mess Allocation
  isVerified: { type: Boolean, default: false },
  assignedFacility: { type: String, default: 'Not Assigned Yet' },
  roomOrSeatNo: { type: String, default: 'Pending Allocation' },
  lockerNo: { type: String, default: '' },
  shiftOrPlan: { type: String, default: '' },
  messPlan: { type: String, default: 'None' },
  messPaused: { type: Boolean, default: false },

  // Monthly Auto-Billing & Bakaya Record
  securityDeposit: { type: Number, default: 0 },
  monthlyFee: { type: Number, default: 0 },
  dueBalance: { type: Number, default: 0 },
  feeStatus: { type: String, enum: ['Paid', 'Due', 'Pending'], default: 'Pending' },
  nextDueDate: { type: String, default: '' }, // YYYY-MM-DD
  validTill: { type: String, default: '' },
  attendanceStreak: { type: Number, default: 0 },
  adminNote: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
