const bcrypt = require('bcryptjs');
const AdminUser = require('../models/AdminUser');
const SiteSettings = require('../models/SiteSettings');
const Service = require('../models/Service');
const CoachingGuide = require('../models/CoachingGuide');
const FAQ = require('../models/FAQ');

async function seedInitialData() {
  try {
    // 1. Default Admin
    const adminExists = await AdminUser.findOne();
    if (!adminExists) {
      const email = process.env.ADMIN_EMAIL || 'admin@topperkanpur.com';
      const password = process.env.ADMIN_PASSWORD || 'Topper@12345';
      const hashedPassword = await bcrypt.hash(password, 10);
      await AdminUser.create({ email, password: hashedPassword, name: 'Topper Owner' });
      console.log('✅ Default Admin Created:', email);
    }

    // 2. Default Site Settings
    const settingsExists = await SiteSettings.findOne();
    if (!settingsExists) {
      await SiteSettings.create({});
      console.log('✅ Default Site Settings Created');
    }

    // 3. Default TOPPER Services
    const serviceCount = await Service.countDocuments();
    if (serviceCount === 0) {
      await Service.insertMany([
        {
          name: 'Topper Boys Hostel',
          category: 'Hostel',
          shortDesc: 'Kanpur me boys ke liye safe, clean aur study-friendly hostel.',
          fullDesc: 'Coaching ke bilkul paas AC aur Non-AC rooms, high-speed Wi-Fi, 24x7 power backup, RO water aur CCTV security ke saath.',
          priceText: '₹6,000 / month se shuru',
          timings: '24x7 Open (Entry Rules Applicable)',
          address: 'Kakadeo, Kanpur',
          features: ['AC & Non-AC Rooms', 'High-Speed Wi-Fi', '3 Times Fresh Food', '24x7 CCTV & Warden', 'Power Backup & RO Water'],
          imageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
          order: 1
        },
        {
          name: 'Topper Girls Hostel',
          category: 'Hostel',
          shortDesc: 'Girls students ke liye 100% safe, secure aur comfortable hostel.',
          fullDesc: 'Lady warden, biometric/CCTV security, ghar jaisa shudh shakahari khana aur coaching se walking distance par.',
          priceText: '₹6,500 / month se shuru',
          timings: '24x7 Lady Warden Available',
          address: 'Kakadeo, Kanpur',
          features: ['24x7 Lady Warden', 'Biometric & CCTV Security', 'Healthy Veg Mess', 'Attached Washroom Option', 'Calm Study Environment'],
          imageUrl: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
          order: 2
        },
        {
          name: 'Topper Library',
          category: 'Library',
          shortDesc: 'Shant mahol me padhai ke liye AC Digital & Self-Study Library.',
          fullDesc: 'NEET aur IIT aspirants ke liye separate comfortable cabins, charging sockets, high-speed Wi-Fi aur silent zone.',
          priceText: '₹700 / shift se shuru',
          timings: '6:00 AM - 11:00 PM (Full Day & Night Slots)',
          address: 'Kakadeo, Kanpur',
          features: ['Full AC Hall', 'Personal Desk & Light', 'Fast Wi-Fi', 'Locker Facility', 'Daily Newspapers & Magazines'],
          imageUrl: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80',
          order: 3
        },
        {
          name: 'Topper Restaurant',
          category: 'Food',
          shortDesc: 'Students & family ke liye tasty, hygienic aur pocket-friendly restaurant.',
          fullDesc: 'North Indian, South Indian, Chinese, shakes aur snacks — bilkul saaf-suthra kitchen aur student budget rates.',
          priceText: 'Combos ₹80 se shuru',
          timings: '9:00 AM - 11:00 PM',
          address: 'Kakadeo, Kanpur',
          features: ['100% Hygienic Kitchen', 'Student Special Combos', 'Dine-in & Takeaway', 'Fast Service', 'Birthday/Celebration Space'],
          imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
          order: 4
        },
        {
          name: 'Topper Bhojnalaya',
          category: 'Food',
          shortDesc: 'Bilkul ghar jaisa shudh shakahari khana aur monthly tiffin mess.',
          fullDesc: 'Kam tel-masala wala swadisht aur paushtik bhojan. Daily thali aur monthly mess plans dono available hain.',
          priceText: '₹2,500 / month se shuru',
          timings: 'Breakfast, Lunch & Dinner',
          address: 'Kakadeo, Kanpur',
          features: ['Pure Veg Ghar Jaisa Khana', 'Monthly Mess & Tiffin', 'Daily Changing Menu', 'Sunday Special Feast', 'RO Water'],
          imageUrl: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80',
          order: 5
        }
      ]);
      console.log('✅ Default TOPPER Services Created');
    }

    // 4. Default Kanpur NEET/IIT Coaching Guide
    const coachingCount = await CoachingGuide.countDocuments();
    if (coachingCount === 0) {
      await CoachingGuide.insertMany([
        {
          instituteName: 'Kanpur Top NEET Coaching Guidance',
          examType: 'NEET',
          area: 'Kakadeo, Kanpur',
          feeRange: '₹45,000 - ₹1,25,000 (Scholarship Available)',
          batchInfo: 'Dropper, 11th, 12th & Target Batches',
          admissionGuide: 'Hum aapko aapke budget aur level ke hisab se Kanpur ki best NEET coaching select karne, fee discount aur hostel combo dilwane me poori help karte hain.',
          specialOffer: 'Direct TOPPER Guide ke through admission par Free Counseling + Hostel Discount!',
          imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80'
        },
        {
          instituteName: 'Kanpur Top IIT-JEE Coaching Guidance',
          examType: 'IIT-JEE',
          area: 'Kakadeo, Kanpur',
          feeRange: '₹50,000 - ₹1,35,000 (Merit Discount)',
          batchInfo: 'JEE Main + Advanced Regular & Ranker Batch',
          admissionGuide: 'Faculty review, test series quality, aur coaching timing ke hisab se best IIT coaching me direct admission support.',
          specialOffer: 'Topper Library + Hostel ke saath Special Combo Guidance!',
          imageUrl: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&q=80'
        }
      ]);
      console.log('✅ Default Coaching Guides Created');
    }

    // 5. Default FAQs
    const faqCount = await FAQ.countDocuments();
    if (faqCount === 0) {
      await FAQ.insertMany([
        {
          question: 'Topper Boys & Girls Hostel me admission ke liye kya documents chahiye?',
          answer: 'Student ka Aadhaar Card, 2 passport size photo, aur coaching admission slip/ID card chahiye hota hai.',
          order: 1
        },
        {
          question: 'Kya Kanpur NEET/IIT coaching admission me fee discount milta hai?',
          answer: 'Ji haan! TOPPER Admission Guide ke through jaane par aapko right coaching selection, scholarship test guidance aur maximum possible fee discount dilwaya jata hai.',
          order: 2
        },
        {
          question: 'Kya Topper Bhojnalaya me sirf tiffin ya monthly mess facility milti hai?',
          answer: 'Ji haan, aap single thali bhi kha sakte hain aur hostel ke alawa bahar rehne wale students monthly mess ya tiffin plan bhi le sakte hain.',
          order: 3
        }
      ]);
      console.log('✅ Default FAQs Created');
    }
  } catch (err) {
    console.error('Seed Error:', err.message);
  }
}

module.exports = seedInitialData;
