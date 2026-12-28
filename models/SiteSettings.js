const mongoose = require('mongoose');

const siteSettingsSchema = new mongoose.Schema({
  brandName: { type: String, default: 'TOPPER' },
  tagline: { type: String, default: "Kanpur's No.1 Student Hub – Hostel, Library, Mess & NEET/IIT Admission Guide" },
  logoUrl: { type: String, default: '' },
  noticeBanner: { type: String, default: '🔥 Kanpur NEET & IIT-JEE 2026-27 Admission Guide + Boys/Girls Hostel & AC Library Seat Booking Open!' },
  heroTitle: { type: String, default: 'Welcome to TOPPER Kanpur' },
  heroSubtitle: { type: String, default: 'Boys & Girls Hostel, AC Library, Bhojnalaya, Restaurant aur Kakadeo Kanpur NEET/IIT Coaching Admission Guide – Sab Ek Jagah!' },
  aboutVideoUrl: { type: String, default: '' },

  // Daily Mess / Bhojnalaya Live Menu
  dailyMenu: {
    breakfast: { type: String, default: 'Aloo Paratha, Dahi, Chai / Poha' },
    lunch: { type: String, default: 'Dal Tadka, Paneer Sabzi, Jeera Rice, 4 Roti, Salad' },
    dinner: { type: String, default: 'Mix Veg, Dal Fry, Tawa Roti, Sweet / Kheer (Sunday)' }
  },

  // UPI QR Payment
  upiId: { type: String, default: 'topperkanpur@upi' },
  paymentQrUrl: { type: String, default: '' },
  defaultBookingAmount: { type: Number, default: 500 },

  stats: {
    studentsGuided: { type: String, default: '1500+' },
    facilitiesCount: { type: String, default: '5+ Hubs' },
    yearsExperience: { type: String, default: '5+ Years' },
    supportLabel: { type: String, default: '24x7 Help' }
  },

  ownerName: { type: String, default: 'Founder - TOPPER' },
  ownerRole: { type: String, default: 'Director & Kanpur NEET/IIT Admission Guide' },
  ownerPhotoUrl: { type: String, default: '' },
  ownerBio: { type: String, default: 'Kanpur me bahar se aane wale NEET aur IIT-JEE students ko best coaching admission, safe hostel, peaceful library aur ghar jaisa khana dilwane me humari team 24x7 help karti hai.' },
  ownerExperience: { type: String, default: '5+ Years Experience in Kanpur Education Hub' },

  phone: { type: String, default: '+91 9876543210' },
  whatsapp: { type: String, default: '919876543210' },
  email: { type: String, default: 'contact@topperkanpur.com' },
  address: { type: String, default: 'Kakadeo Coaching Mandi, Kanpur, Uttar Pradesh - 208025' },
  googleMapEmbedUrl: { type: String, default: 'https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed' },
  supportHours: { type: String, default: 'Mon - Sun: 7:00 AM - 10:00 PM' },

  socialLinks: {
    instagram: { type: String, default: '' },
    facebook: { type: String, default: '' },
    youtube: { type: String, default: '' },
    telegram: { type: String, default: '' }
  },

  notifications: {
    enableNotifications: { type: Boolean, default: true },
    ntfyTopic: { type: String, default: '' },
    telegramBotToken: { type: String, default: '' },
    telegramChatId: { type: String, default: '' }
  },

  // Auto-generated Web Push Keys (Aapko kuch set nahi karna)
  vapidPublicKey: { type: String, default: '' },
  vapidPrivateKey: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
