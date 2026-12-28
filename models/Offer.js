const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  badge: { type: String, default: 'Limited Offer' },
  serviceName: { type: String, default: 'Topper Student Combo' },
  originalPrice: { type: String, default: '' },
  offerPrice: { type: Number, default: 500 },
  seatsLeft: { type: Number, default: 10 },
  validTill: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Offer', offerSchema);
