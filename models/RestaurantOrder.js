const mongoose = require('mongoose');

const restaurantOrderSchema = new mongoose.Schema({
  orderNo: { type: String, required: true },
  customerName: { type: String, required: true },
  phone: { type: String, required: true },
  orderType: { type: String, enum: ['Room Delivery', 'Library Seat', 'Table Dine-In', 'Parcel'], default: 'Room Delivery' },
  locationDetail: { type: String, default: '' },
  items: [{
    name: { type: String, required: true },
    qty: { type: Number, default: 1 },
    price: { type: Number, required: true }
  }],
  totalAmount: { type: Number, required: true },
  paymentMode: { type: String, enum: ['Cash', 'UPI', 'Monthly Khata'], default: 'Cash' },
  paymentStatus: { type: String, enum: ['Paid', 'Unpaid'], default: 'Unpaid' },
  status: { type: String, enum: ['Preparing', 'Ready', 'Delivered', 'Cancelled'], default: 'Preparing' }
}, { timestamps: true });

module.exports = mongoose.model('RestaurantOrder', restaurantOrderSchema);
