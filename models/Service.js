const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, default: '' },
  badge: { type: String, default: '' },
  category: { type: String, enum: ['Hostel', 'Library', 'Food', 'Service'], default: 'Service' },
  shortDesc: { type: String, required: true },
  fullDesc: { type: String, default: '' },
  priceText: { type: String, default: '' },
  timings: { type: String, default: '' },
  address: { type: String, default: '' },
  features: [{ type: String }],
  imageUrl: { type: String, default: '' },
  galleryImages: [{ type: String }],
  videoUrl: { type: String, default: '' },

  // Live Seats & Online Booking
  totalSeats: { type: Number, default: 40 },
  availableSeats: { type: Number, default: 12 },
  bookingAmount: { type: Number, default: 500 },
  offerText: { type: String, default: '' },

  isActive: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
