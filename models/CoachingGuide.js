const mongoose = require('mongoose');

const coachingGuideSchema = new mongoose.Schema({
  instituteName: { type: String, required: true },
  examType: { type: String, enum: ['NEET', 'IIT-JEE', 'Foundation', 'All Exams'], default: 'NEET' },
  area: { type: String, default: 'Kakadeo, Kanpur' },
  feeRange: { type: String, default: '' },
  batchInfo: { type: String, default: '' },
  admissionGuide: { type: String, default: '' },
  specialOffer: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  videoUrl: { type: String, default: '' },
  seatsAvailable: { type: Number, default: 20 },
  bookingAmount: { type: Number, default: 500 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('CoachingGuide', coachingGuideSchema);
