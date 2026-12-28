const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: String, enum: ['Hostel', 'Library', 'Food', 'Service'], default: 'Service' },
  shortDesc: { type: String, required: true },
  fullDesc: { type: String, default: '' },
  priceText: { type: String, default: '' },
  timings: { type: String, default: '' },
  address: { type: String, default: '' },
  features: [{ type: String }],
  imageUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
