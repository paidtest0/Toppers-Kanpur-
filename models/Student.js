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
  guardianPhone: { type: String, default: '' },

  // Admin Control: Verification, Room/Seat & Fee
  isVerified: { type: Boolean, default: false },
  assignedFacility: { type: String, default: 'Not Assigned Yet' },
  roomOrSeatNo: { type: String, default: 'Pending Allocation' },
  shiftOrPlan: { type: String, default: '' },
  messPlan: { type: String, default: 'None' },
  monthlyFee: { type: Number, default: 0 },
  feeStatus: { type: String, enum: ['Paid', 'Due', 'Pending'], default: 'Pending' },
  validTill: { type: String, default: '' },
  adminNote: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
