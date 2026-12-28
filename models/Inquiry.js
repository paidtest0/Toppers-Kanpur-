const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
  token: { type: String, unique: true, sparse: true },
  name: { type: String, required: true },
  phone: { type: String, required: true },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
  offerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer', default: null },
  serviceInterested: { type: String, default: 'General Inquiry' },
  type: { type: String, enum: ['Inquiry', 'Support', 'Seat Booking', 'Offer Booking'], default: 'Inquiry' },
  message: { type: String, default: '' },
  status: { type: String, enum: ['Pending', 'Under Review', 'Approved', 'Rejected', 'Resolved'], default: 'Pending' },
  seatDeducted: { type: Boolean, default: false },
  adminRemark: { type: String, default: '' },
  payment: {
    amount: { type: Number, default: 0 },
    utrNumber: { type: String, default: '' },
    screenshotUrl: { type: String, default: '' },
    paymentStatus: { type: String, enum: ['None', 'Pending', 'Verified', 'Failed'], default: 'None' }
  },
  messages: [{
    sender: { type: String, enum: ['user', 'admin'], required: true },
    text: { type: String, required: true },
    time: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Inquiry', inquirySchema);
