const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  studentName: { type: String, required: true },
  tag: { type: String, default: 'Student • TOPPERS Kanpur' },
  rating: { type: Number, min: 1, max: 5, default: 5 },
  comment: { type: String, required: true },
  photoUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Review', reviewSchema);
