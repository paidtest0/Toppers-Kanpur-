const mongoose = require('mongoose');

const mockTestSchema = new mongoose.Schema({
  title: { type: String, required: true },
  examType: { type: String, enum: ['NEET', 'IIT-JEE', 'Foundation'], default: 'NEET' },
  durationMinutes: { type: Number, default: 15 },
  scholarshipOffer: { type: String, default: 'Top Scorers ko TOPPER Hostel & Coaching me Special Discount!' },
  questions: [{
    q: { type: String, required: true },
    options: [{ type: String }],
    correctIdx: { type: Number, default: 0 },
    explanation: { type: String, default: '' }
  }],
  submissions: [{
    studentName: String,
    phone: String,
    score: Number,
    totalMarks: Number,
    correctCount: Number,
    wrongCount: Number,
    accuracy: Number,
    submittedAt: { type: Date, default: Date.now }
  }],
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('MockTest', mockTestSchema);
