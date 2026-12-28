const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  serviceInterested: { type: String, default: 'General Inquiry' },
  type: { type: String, enum: ['Inquiry', 'Support'], default: 'Inquiry' },
  message: { type: String, default: '' },
  status: { type: String, enum: ['Pending', 'Contacted', 'Resolved'], default: 'Pending' }
}, { timestamps: true });

module.exports = mongoose.model('Inquiry', inquirySchema);
