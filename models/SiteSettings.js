const mongoose = require('mongoose');

const siteSettingsSchema = new mongoose.Schema({
  brandName: { type: String, default: 'TOPPER' },
  tagline: { type: String, default: "Kanpur's No.1 Student Hub – Hostel, Library, Food & NEET/IIT Admission Guide" },
  logoUrl: { type: String, default: '' },
  heroTitle: { type: String, default: 'Welcome to TOPPER Kanpur' },
  heroSubtitle: { type: String, default: 'Boys & Girls Hostel, AC Library, Bhojnalaya, Restaurant aur Kakadeo Kanpur NEET/IIT Coaching Admission Guide – Sab Ek Jagah!' },

  // Owner / Aapki Khud Ki Profile
  ownerName: { type: String, default: 'Founder - TOPPER' },
  ownerRole: { type: String, default: 'Director & Kanpur NEET/IIT Admission Guide' },
  ownerPhotoUrl: { type: String, default: '' },
  ownerBio: { type: String, default: 'Kanpur me bahar se aane wale NEET aur IIT-JEE students ko best coaching admission, safe hostel, peaceful library aur ghar jaisa khana dilwane me humari team 24x7 help karti hai.' },
  ownerExperience: { type: String, default: '5+ Years Experience in Kanpur Education Hub' },

  // Proper Contact & Address
  phone: { type: String, default: '+91 9876543210' },
  whatsapp: { type: String, default: '919876543210' },
  email: { type: String, default: 'contact@topperkanpur.com' },
  address: { type: String, default: 'Kakadeo Coaching Mandi, Kanpur, Uttar Pradesh - 208025' },
  googleMapEmbedUrl: { type: String, default: 'https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed' },
  supportHours: { type: String, default: 'Mon - Sun: 7:00 AM - 10:00 PM' },

  // Social Media Links
  socialLinks: {
    instagram: { type: String, default: '' },
    facebook: { type: String, default: '' },
    youtube: { type: String, default: '' },
    telegram: { type: String, default: '' }
  }
}, { timestamps: true });

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
