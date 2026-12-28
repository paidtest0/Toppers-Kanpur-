const mongoose = require('mongoose');

const pushSubSchema = new mongoose.Schema({
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true }
  },
  deviceLabel: { type: String, default: 'Admin Phone' }
}, { timestamps: true });

module.exports = mongoose.model('PushSubscription', pushSubSchema);
