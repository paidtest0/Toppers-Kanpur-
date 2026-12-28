const mongoose = require('mongoose');

const adminUserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, default: 'Topper Admin' }
}, { timestamps: true });

module.exports = mongoose.model('AdminUser', adminUserSchema);
