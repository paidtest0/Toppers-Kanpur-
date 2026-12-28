const bcrypt = require('bcryptjs');
const webpush = require('web-push');
const AdminUser = require('../models/AdminUser');
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const FAQ = require('../models/FAQ');
const Review = require('../models/Review');
const Post = require('../models/Post');
const Offer = require('../models/Offer');
const Inquiry = require('../models/Inquiry');
const RestaurantMenu = require('../models/RestaurantMenu');
const MockTest = require('../models/MockTest');

const makeSlug = (str = '') => str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function seedInitialData() {
  try {
    if (!(await AdminUser.findOne())) {
      const email = process.env.ADMIN_EMAIL || 'admin@topperkanpur.com';
      const password = process.env.ADMIN_PASSWORD || 'Topper@12345';
      await AdminUser.create({ email, password: await bcrypt.hash(password, 10), name: 'Topper Owner' });
    }

    let settings = await SiteSettings.findOne();
    if (!settings) settings = await SiteSettings.create({});
    if (!settings.vapidPublicKey || !settings.vapidPrivateKey) {
      const keys = webpush.generateVAPIDKeys();
      settings.vapidPublicKey = keys.publicKey;
      settings.vapidPrivateKey = keys.privateKey;
      await settings.save();
    }

    if ((await Service.countDocuments()) === 0) {
      await Service.insertMany([
        {
          name: 'Topper Boys Hostel', slug: 'boys-hostel', badge: 'Best Rated', category: 'Hostel',
          shortDesc: 'Kakadeo Kanpur me boys ke liye safe, AC/Non-AC aur study-friendly hostel.',
          fullDesc: 'Coaching ke bilkul paas AC aur Non-AC rooms, high-speed Wi-Fi, 24x7 power backup, RO water aur CCTV security ke saath.',
          priceText: '₹6,000 / month se shuru', timings: '24x7 Open', address: 'Kakadeo, Kanpur',
          features: ['AC & Non-AC Rooms', 'High-Speed Wi-Fi', '3 Times Fresh Food', '24x7 CCTV & Warden', 'Power Backup & RO Water'],
          imageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
          totalSeats: 60, availableSeats: 11, bookingAmount: 500, offerText: 'First Month ₹500 OFF on Online Booking!', order: 1
        },
        {
          name: 'Topper Girls Hostel', slug: 'girls-hostel', badge: '100% Safe', category: 'Hostel',
          shortDesc: 'Kanpur me girls students ke liye 100% safe, secure aur comfortable hostel.',
          fullDesc: 'Lady warden, biometric/CCTV security, ghar jaisa shudh shakahari khana aur coaching se walking distance par.',
          priceText: '₹6,500 / month se shuru', timings: '24x7 Lady Warden', address: 'Kakadeo, Kanpur',
          features: ['24x7 Lady Warden', 'Biometric & CCTV', 'Healthy Veg Mess', 'Attached Washroom', 'Calm Study Zone'],
          imageUrl: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
          totalSeats: 50, availableSeats: 8, bookingAmount: 500, offerText: 'Free Library Trial with Girls Hostel Seat!', order: 2
        },
        {
          name: 'Topper Library', slug: 'library', badge: 'Silent AC Hall', category: 'Library',
          shortDesc: 'Shant mahol me padhai ke liye AC Digital & Self-Study Library in Kanpur.',
          fullDesc: 'NEET aur IIT aspirants ke liye separate comfortable cabins, charging sockets, high-speed Wi-Fi aur silent zone.',
          priceText: '₹700 / shift se shuru', timings: '6:00 AM - 11:00 PM', address: 'Kakadeo, Kanpur',
          features: ['Full AC Hall', 'Personal Desk & Light', 'Fast Wi-Fi', 'Locker Facility', 'Daily Newspapers'],
          imageUrl: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80',
          totalSeats: 100, availableSeats: 15, bookingAmount: 300, offerText: '3 Months Plan par 15 Days Extra Free!', order: 3
        },
        {
          name: 'Topper Restaurant', slug: 'restaurant', badge: 'Room & Seat Delivery', category: 'Food',
          shortDesc: 'Kanpur students & family ke liye tasty, hygienic aur pocket-friendly restaurant.',
          fullDesc: 'North Indian, South Indian, Chinese, shakes aur snacks — Hostel room aur Library seat par seedha order karein.',
          priceText: 'Combos ₹80 se shuru', timings: '9:00 AM - 11:00 PM', address: 'Kakadeo, Kanpur',
          features: ['100% Hygienic Kitchen', 'Student Special Combos', 'Room & Library Delivery', 'Fast Service'],
          imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
          totalSeats: 40, availableSeats: 20, bookingAmount: 100, order: 4
        },
        {
          name: 'Topper Bhojnalaya', slug: 'bhojnalaya', badge: 'Ghar Jaisa Khana', category: 'Food',
          shortDesc: 'Kanpur me ghar jaisa shudh shakahari khana aur monthly tiffin mess.',
          fullDesc: 'Kam tel-masala wala swadisht aur paushtik bhojan. Daily thali aur monthly mess plans dono available hain.',
          priceText: '₹2,500 / month se shuru', timings: 'Breakfast, Lunch & Dinner', address: 'Kakadeo, Kanpur',
          features: ['Pure Veg Khana', 'Monthly Mess & Tiffin', 'Pause Meal Facility', 'Sunday Special Feast'],
          imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80',
          totalSeats: 80, availableSeats: 25, bookingAmount: 500, order: 5
        }
      ]);
    } else {
      const existing = await Service.find({ $or: [{ slug: '' }, { slug: { $exists: false } }] });
      for (const s of existing) { s.slug = makeSlug(s.name).replace(/^topper-/, ''); await s.save(); }
    }

    if ((await RestaurantMenu.countDocuments()) === 0) {
      await RestaurantMenu.insertMany([
        { name: 'Student Special Veg Thali', category: 'Thali', price: 90, isVeg: true },
        { name: 'Paneer Butter Masala + 4 Roti', category: 'Thali', price: 140, isVeg: true },
        { name: 'Masala Maggi', category: 'Snacks', price: 40, isVeg: true },
        { name: 'Veg Chowmein / Fried Rice', category: 'Chinese', price: 80, isVeg: true },
        { name: 'Special Kulhad Chai', category: 'Beverages', price: 15, isVeg: true },
        { name: 'Cold Coffee with Ice Cream', category: 'Beverages', price: 65, isVeg: true }
      ]);
    }

    if ((await MockTest.countDocuments()) === 0) {
      await MockTest.create({
        title: 'Kanpur NEET Mini Scholarship Test - 01',
        examType: 'NEET',
        durationMinutes: 10,
        scholarshipOffer: '80%+ Score par Topper Hostel & Coaching Admission me ₹1,000 Special Discount!',
        questions: [
          { q: 'Which organelle is known as the powerhouse of the cell?', options: ['Ribosome', 'Mitochondria', 'Golgi Body', 'Lysosome'], correctIdx: 1, explanation: 'Mitochondria produces ATP, the energy currency of the cell.' },
          { q: 'Normal pH of human blood is approximately:', options: ['6.4', '7.0', '7.4', '8.2'], correctIdx: 2, explanation: 'Human blood is slightly alkaline with pH 7.35 - 7.45.' },
          { q: 'SI unit of Electric Charge is:', options: ['Ampere', 'Volt', 'Coulomb', 'Ohm'], correctIdx: 2, explanation: 'Coulomb (C) is the SI unit of electric charge.' },
          { q: 'Which vitamin is essential for blood clotting?', options: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K'], correctIdx: 3, explanation: 'Vitamin K helps synthesize clotting factors in the liver.' },
          { q: 'Chemical formula of Baking Soda is:', options: ['Na2CO3', 'NaHCO3', 'NaOH', 'CaCO3'], correctIdx: 1, explanation: 'Sodium bicarbonate (NaHCO3) is known as baking soda.' }
        ]
      });
    }

    if ((await Offer.countDocuments()) === 0) {
      await Offer.insertMany([{
        title: 'NEET/IIT Coaching + Hostel Combo Offer',
        subtitle: 'Coaching Admission Guidance + Topper Boys/Girls Hostel + Free 1 Month Library Access',
        badge: '🔥 Hot Offer', serviceName: 'Topper Hostel + Coaching Combo',
        originalPrice: '₹1,500 Booking', offerPrice: 500, seatsLeft: 10, validTill: 'Limited Seats Only',
        imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80'
      }]);
    }

    if ((await CoachingGuide.countDocuments()) === 0) {
      await CoachingGuide.insertMany([
        {
          instituteName: 'Kanpur Top NEET Coaching Guidance', examType: 'NEET', area: 'Kakadeo, Kanpur',
          feeRange: '₹45,000 - ₹1,25,000', batchInfo: 'Dropper, 11th, 12th & Target Batches',
          admissionGuide: 'Kanpur ki best NEET coaching select karne, fee discount aur hostel combo dilwane me complete help.',
          specialOffer: 'Direct TOPPER Guide ke through Free Counseling + Hostel Discount!',
          imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80'
        },
        {
          instituteName: 'Kanpur Top IIT-JEE Coaching Guidance', examType: 'IIT-JEE', area: 'Kakadeo, Kanpur',
          feeRange: '₹50,000 - ₹1,35,000', batchInfo: 'JEE Main + Advanced Regular & Ranker Batch',
          admissionGuide: 'Faculty review, test series quality aur best IIT coaching me direct admission support.',
          specialOffer: 'Topper Library + Hostel ke saath Special Combo Guidance!',
          imageUrl: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&q=80'
        }
      ]);
    }

    if ((await FAQ.countDocuments()) === 0) {
      await FAQ.insertMany([
        { question: 'Student apni jama fees aur bakaya (due) kaise check karein?', answer: 'Website par Student Login (/student) par apna mobile number aur password daalkar login karein — wahan poori fee history aur bakaya dikhega.', order: 1 },
        { question: 'Kya Kanpur NEET/IIT coaching admission me fee discount milta hai?', answer: 'Ji haan! TOPPER Admission Guide ya Online Test Series me achhe marks laane par special discount milta hai.', order: 2 }
      ]);
    }

    if ((await Review.countDocuments()) === 0) {
      await Review.insertMany([
        { studentName: 'Aman Tiwari', tag: 'NEET Aspirant • Topper Boys Hostel', rating: 5, comment: 'Kakadeo me sabse clean hostel aur shant library yahi mili. Student portal se sab easily track ho jata hai!' },
        { studentName: 'Priya Singh', tag: 'IIT-JEE Student • Topper Girls Hostel', rating: 5, comment: 'Girls hostel bahut safe hai aur daily mess ka khana bilkul ghar jaisa hai.' }
      ]);
    }

    if ((await Post.countDocuments()) === 0) {
      await Post.insertMany([{
        title: 'NEET & IIT 2026-27 New Batches + Hostel Seat Booking Open!',
        content: 'Kakadeo Kanpur aane wale sabhi students ke liye Topper Boys/Girls Hostel aur AC Library me seats open hain. Test Series dekar scholarship paayein!',
        tag: 'Admission Update',
        mediaUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80',
        mediaType: 'image', likes: 32
      }]);
    }

    const oldInquiries = await Inquiry.find({ $or: [{ token: null }, { token: { $exists: false } }] });
    for (const inq of oldInquiries) { inq.token = 'TOP-' + Math.floor(1000 + Math.random() * 9000); await inq.save(); }
  } catch (err) { console.error('Seed Error:', err.message); }
}

module.exports = seedInitialData;
