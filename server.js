require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');
const seedInitialData = require('./utils/seedData');
const Service = require('./models/Service');
const SiteSettings = require('./models/SiteSettings');

const app = express();

connectDB().then(() => {
  seedInitialData();
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

app.use('/api/public', require('./routes/publicRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

// PWA SVG Icon
app.get('/icon.svg', (req, res) => {
  res.type('image/svg+xml').send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="40" fill="#4338ca"/><text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="110">T</text></svg>`);
});

// Robots.txt for Google SEO
app.get('/robots.txt', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

// Dynamic Sitemap.xml for All Kanpur SEO Pages
app.get('/sitemap.xml', async (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const staticUrls = [
    '', '/services', '/boys-hostel', '/girls-hostel', '/library', '/restaurant', '/bhojnalaya',
    '/boys-hostel-in-kanpur', '/girls-hostel-in-kanpur', '/library-in-kanpur',
    '/mess-tiffin-in-kanpur', '/neet-iit-coaching-kanpur', '/coaching',
    '/offers', '/updates', '/gallery', '/track', '/student', '/profile', '/contact'
  ];
  let serviceSlugs = [];
  try {
    const services = await Service.find({ isActive: true }).select('slug');
    serviceSlugs = services.map(s => '/' + s.slug).filter(Boolean);
  } catch (e) {}

  const allUrls = [...new Set([...staticUrls, ...serviceSlugs])];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url><loc>${baseUrl}${u}</loc><changefreq>daily</changefreq><priority>${u === '' ? '1.0' : '0.8'}</priority></url>`).join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

app.get(['/admin', '/admin/*'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Dynamic Kanpur SEO Meta Injection
const SEO_MAP = {
  'boys-hostel': {
    title: 'Best Boys Hostel in Kakadeo & Kanpur | Topper Boys Hostel - AC Rooms, Wi-Fi, Veg Mess',
    desc: 'Topper Boys Hostel in Kakadeo Kanpur near NEET & IIT coaching. AC/Non-AC rooms, 24x7 Wi-Fi, CCTV security, RO water & pure veg ghar jaisa khana.',
    keywords: 'boys hostel in kanpur, boys hostel in kakadeo kanpur, topper boys hostel, best hostel near allen aakash kanpur, pg for boys in kanpur'
  },
  'girls-hostel': {
    title: 'Best Safe Girls Hostel in Kakadeo & Kanpur | Topper Girls Hostel - Lady Warden, CCTV',
    desc: '100% safe & secure Topper Girls Hostel in Kakadeo Kanpur. 24x7 lady warden, biometric entry, CCTV, pure veg mess & study-friendly environment.',
    keywords: 'girls hostel in kanpur, safe girls hostel in kakadeo kanpur, topper girls hostel, girls pg near coaching kakadeo kanpur'
  },
  'library': {
    title: 'Best AC Study Library in Kakadeo & Kanpur | Topper Library - Cabins, Wi-Fi, 24x7 Study',
    desc: 'Peaceful AC self-study library in Kakadeo Kanpur for NEET, IIT-JEE & UPSC aspirants. Personal desk, high-speed Wi-Fi, locker & morning/evening/night shifts.',
    keywords: 'best library in kanpur, ac library in kakadeo kanpur, study hall in kanpur, topper library kanpur, 24x7 library near kalyanpur rawatpur'
  },
  'bhojnalaya': {
    title: 'Best Student Mess, Tiffin & Bhojnalaya in Kanpur | Topper Pure Veg Ghar Jaisa Khana',
    desc: 'Topper Bhojnalaya & Restaurant in Kakadeo Kanpur. Pure veg hygienic ghar jaisa khana, monthly student mess plans, daily tiffin service & budget thali.',
    keywords: 'best mess in kakadeo kanpur, tiffin service in kanpur, bhojnalaya in kanpur, pure veg student mess kanpur, topper bhojnalaya'
  },
  'restaurant': {
    title: 'Topper Restaurant Kakadeo Kanpur | Hygienic & Student Budget Food',
    desc: 'Topper Restaurant in Kakadeo Kanpur serving hygienic North Indian, Chinese, combos & healthy meals at student-friendly prices.',
    keywords: 'best student restaurant kakadeo kanpur, topper restaurant kanpur, budget food near kakadeo'
  },
  'coaching': {
    title: 'Best NEET & IIT-JEE Coaching Admission Guide in Kanpur | Kakadeo Fee Discount & Hostel',
    desc: 'Complete Kanpur NEET & IIT-JEE coaching admission guide in Kakadeo, Kalyanpur & Swaroop Nagar. Get right batch counseling, scholarship info & hostel combo.',
    keywords: 'neet coaching in kanpur, iit jee coaching in kanpur, kakadeo coaching kanpur admission, best coaching center in kanpur'
  }
};

app.get('*', async (req, res) => {
  try {
    const htmlPath = path.join(__dirname, 'public', 'index.html');
    let html = fs.readFileSync(htmlPath, 'utf8');
    const cleanPath = req.path.toLowerCase().replace(/^\/+|\/+$/g, '');

    let seo = {
      title: 'TOPPER Kanpur | Best Boys & Girls Hostel, AC Library, Bhojnalaya & NEET/IIT Coaching Guide',
      desc: 'TOPPER Kanpur is Kakadeo & Kanpur’s #1 student hub for Boys Hostel, Girls Hostel, AC Study Library, Pure Veg Bhojnalaya Mess, Restaurant & NEET/IIT Coaching Admission Guide.',
      keywords: 'topper kanpur, hostel in kanpur, kakadeo kanpur hostel, girls hostel kanpur, ac library kanpur, mess tiffin kanpur, neet iit coaching kanpur, kalyanpur rawatpur swaroop nagar hostel'
    };

    if (cleanPath.includes('boys-hostel')) seo = SEO_MAP['boys-hostel'];
    else if (cleanPath.includes('girls-hostel')) seo = SEO_MAP['girls-hostel'];
    else if (cleanPath.includes('library')) seo = SEO_MAP['library'];
    else if (cleanPath.includes('bhojnalaya') || cleanPath.includes('mess-tiffin')) seo = SEO_MAP['bhojnalaya'];
    else if (cleanPath.includes('restaurant')) seo = SEO_MAP['restaurant'];
    else if (cleanPath.includes('coaching') || cleanPath.includes('neet') || cleanPath.includes('iit')) seo = SEO_MAP['coaching'];

    const settings = await SiteSettings.findOne().select('phone address brandName logoUrl');
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const fullUrl = `${baseUrl}${req.originalUrl}`;

    const schemaJson = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: settings?.brandName || 'TOPPER Kanpur',
      description: seo.desc,
      url: baseUrl,
      telephone: settings?.phone || '+919876543210',
      address: {
        '@type': 'PostalAddress',
        streetAddress: settings?.address || 'Kakadeo Coaching Mandi',
        addressLocality: 'Kanpur',
        addressRegion: 'UP',
        postalCode: '208025',
        addressCountry: 'IN'
      },
      areaServed: ['Kakadeo', 'Kanpur', 'Kalyanpur', 'Rawatpur', 'Swaroop Nagar', 'Gumti No. 5', 'Govind Nagar', 'Civil Lines', 'Barra', 'Kidwai Nagar']
    };

    const seoTags = `
  <meta name="description" content="${seo.desc.replace(/"/g, '&quot;')}" />
  <meta name="keywords" content="${seo.keywords.replace(/"/g, '&quot;')}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${fullUrl}" />
  <link rel="manifest" href="/manifest.json" />
  <meta name="theme-color" content="#4338ca" />
  <meta property="og:title" content="${seo.title.replace(/"/g, '&quot;')}" />
  <meta property="og:description" content="${seo.desc.replace(/"/g, '&quot;')}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${fullUrl}" />
  <script type="application/ld+json">${JSON.stringify(schemaJson)}</script>`;

    html = html.replace(/<title id="page-title">.*?<\/title>/, `<title id="page-title">${seo.title}</title>`);
    html = html.replace('</head>', `${seoTags}\n</head>`);
    res.send(html);
  } catch (err) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 TOPPER Server running on port ${PORT}`);
});
