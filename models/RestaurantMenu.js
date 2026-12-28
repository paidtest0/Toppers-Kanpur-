const mongoose = require('mongoose');

const restaurantMenuSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { type: String, enum: ['Thali', 'Snacks', 'Beverages', 'Chinese', 'Fast Food'], default: 'Thali' },
  price: { type: Number, required: true },
  isVeg: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true },
  imageUrl: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('RestaurantMenu', restaurantMenuSchema);
