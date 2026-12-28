let siteData = { settings: {}, services: [], coaching: [], gallery: [], faqs: [], reviews: [], posts: [], offers: [] };
let studentToken = localStorage.getItem('topper_student_token') || '';
let currentStudent = null;
let currentServiceCategory = 'All';
let currentGalleryList = [];
let currentLightboxIndex = 0;
let sdImages = [];
let sdImageIndex = 0;
let trackPollTimer = null;
let activeTrackQuery = '';
let deferredInstallPrompt = null;

// Restaurant & Test Series State
let restMenuItems = [];
let restCart = [];
let restActiveCat = 'All';
let availableTests = [];
let activeTest = null;
let testTimerInterval = null;

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
const esc = (str = '') => String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const cleanPhone = (num = '') => String(num).replace(/\D/g, '');

function fixImg(url = '') {
  const val = String(url || '').trim();
  if (!val) return FALLBACK_IMG;
  const driveMatch = val.match(/\/d\/([a-zA-Z0-9_-]+)/) || val.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (val.includes('drive.google.com') && driveMatch && driveMatch[1]) return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  if (val.includes('dropbox.com')) return val.replace('dl=0', 'raw=1');
  return val;
}

function renderVideoHtml(url = '') {
  const val = String(url || '').trim();
  if (!val) return '';
  if (val.includes('youtube.com/embed') || val.includes('drive.google.com')) return `<iframe src="${esc(val)}" class="w-full h-full border-0" allowfullscreen></iframe>`;
  return `<video src="${esc(val)}" controls playsinline class="w-full h-full object-cover"></video>`;
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); deferredInstallPrompt = e;
  document.getElementById('pwa-install-btn')?.classList.remove('hidden');
});
document.getElementById('pwa-install-btn')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null; document.getElementById('pwa-install-btn').classList.add('hidden');
});

document.getElementById('mobile-menu-btn').addEventListener('click', () => document.getElementById('mobile-menu').classList.toggle('hidden'));
document.getElementById('footer-year').textContent = new Date().getFullYear();

// ==================== MULTI-PAGE ROUTER ====================
window.routeNav = function (e, path) {
  if (e) e.preventDefault();
  document.getElementById('mobile-menu').classList.add('hidden');
  if (window.location.pathname !== path) window.history.pushState({}, '', path);
  handleRoute(path);
};
window.addEventListener('popstate', () => handleRoute(window.location.pathname));

function showView(viewId) {
  document.querySelectorAll('.page-view').forEach(v => v.classList.add('hidden'));
  document.getElementById(viewId)?.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (viewId !== 'view-track' && trackPollTimer) { clearInterval(trackPollTimer); trackPollTimer = null; }
}

function handleRoute(rawPath = '/') {
  const p = rawPath.toLowerCase().replace(/^\/+|\/+$/g, '');
  document.querySelectorAll('.nav-item').forEach(el => {
    const match = el.dataset.nav === '/' + p || (p === '' && el.dataset.nav === '/');
    el.classList.toggle('text-indigo-600', match);
  });

  if (!p) { showView('view-home'); return; }
  if (p === 'restaurant') { showView('view-restaurant'); loadRestaurantMenu(); return; }
  if (p === 'test-series') { showView('view-test-series'); loadTestSeries(); return; }

  const seoSlugAlias = {
    'boys-hostel-in-kanpur': 'boys-hostel',
    'girls-hostel-in-kanpur': 'girls-hostel',
    'library-in-kanpur': 'library',
    'mess-tiffin-in-kanpur': 'bhojnalaya'
  };
  const lookupSlug = seoSlugAlias[p] || p;

  const matchedService = (siteData.services || []).find(s =>
    (s.slug && s.slug.toLowerCase() === lookupSlug) ||
    s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').includes(lookupSlug)
  );
  if (matchedService) { openServiceDetailPage(matchedService); return; }

  const map = {
    services: 'view-services', hostel: 'view-services', hostels: 'view-services',
    coaching: 'view-coaching', 'neet-iit-coaching-kanpur': 'view-coaching', neet: 'view-coaching', iit: 'view-coaching',
    offers: 'view-offers', gallery: 'view-gallery', photos: 'view-gallery',
    updates: 'view-updates', feed: 'view-updates', track: 'view-track', chat: 'view-track',
    student: 'view-student', login: 'view-student', dashboard: 'view-student',
    profile: 'view-profile', about: 'view-profile', owner: 'view-profile',
    contact: 'view-contact', address: 'view-contact', faq: 'view-contact', support: 'view-contact', help: 'view-contact'
  };

  const viewId = map[p] || 'view-home';
  showView(viewId);

  if (p === 'support' || p === 'help') { const sel = document.getElementById('inq-type'); if (sel) sel.value = 'Support'; }
  if (viewId === 'view-track') { renderRecentTokens(); if (activeTrackQuery) searchToken(activeTrackQuery, true); }
  if (viewId === 'view-student') loadStudentPortal();
}

// ==================== INITIAL DATA LOAD ====================
async function loadWebsite() {
  const loaderTimer = setTimeout(() => {
    const msg = document.getElementById('loader-msg');
    if (msg) msg.textContent = 'Server wake up ho raha hai, bas 15-30 second wait karein...';
  }, 3500);

  try {
    const res = await fetch('/api/public/home');
    if (!res.ok) throw new Error('Network error');
    siteData = await res.json();
    renderSettings();
    renderServices();
    renderCoaching('All');
    renderOffers();
    renderAutoGallery();
    renderGallery('All');
    renderPosts();
    renderReviews();
    renderFAQs();
    populateInquiryServices();
    if (studentToken) await loadStudentPortal(true);
    handleRoute(window.location.pathname);
  } catch (err) {
    document.getElementById('loader-msg').innerHTML = 'Load karne me error. <button onclick="location.reload()" class="underline text-indigo-600 font-bold">Retry</button>';
    return;
  } finally { clearTimeout(loaderTimer); }
  document.getElementById('loader').classList.add('hidden');
}

function renderSettings() {
  const s = siteData.settings || {};
  const waNum = cleanPhone(s.whatsapp || s.phone || '919876543210');
  const phoneStr = s.phone || '+91 9876543210';

  document.getElementById('nav-brand').textContent = s.brandName || 'TOPPER';
  document.getElementById('footer-brand').textContent = s.brandName || 'TOPPER';
  document.getElementById('nav-tagline').textContent = s.tagline || 'Kanpur Student Hub';

  if (s.noticeBanner) {
    document.getElementById('notice-track').textContent = `${s.noticeBanner}   •   ${s.noticeBanner}`;
    document.getElementById('notice-bar').classList.remove('hidden');
  } else document.getElementById('notice-bar').classList.add('hidden');

  if (s.logoUrl) {
    document.getElementById('nav-logo-box').innerHTML = `<img src="${esc(fixImg(s.logoUrl))}" onerror="this.style.display='none'" class="w-full h-full object-cover" />`;
    document.getElementById('nav-logo-box').classList.remove('bg-indigo-600');
  }

  document.getElementById('hero-title').textContent = s.heroTitle || 'Welcome to TOPPER Kanpur';
  document.getElementById('hero-subtitle').textContent = s.heroSubtitle || '';

  const dm = s.dailyMenu || {};
  document.getElementById('menu-breakfast').textContent = dm.breakfast || 'Aloo Paratha, Dahi, Chai';
  document.getElementById('menu-lunch').textContent = dm.lunch || 'Dal Tadka, Paneer, Rice, Roti';
  document.getElementById('menu-dinner').textContent = dm.dinner || 'Mix Veg, Dal Fry, Roti';

  const st = s.stats || {};
  document.getElementById('stat-students').textContent = st.studentsGuided || '1500+';
  document.getElementById('stat-facilities').textContent = st.facilitiesCount || '5+ Hubs';
  document.getElementById('stat-exp').textContent = st.yearsExperience || '5+ Years';
  document.getElementById('stat-support').textContent = st.supportLabel || '24x7 Help';

  document.getElementById('owner-name').textContent = s.ownerName || 'Founder - TOPPER';
  document.getElementById('owner-role').textContent = s.ownerRole || '';
  document.getElementById('owner-exp').textContent = s.ownerExperience || '';
  document.getElementById('owner-bio').textContent = s.ownerBio || '';
  if (s.ownerPhotoUrl) document.getElementById('owner-photo-box').innerHTML = `<img src="${esc(fixImg(s.ownerPhotoUrl))}" onerror="this.src='${FALLBACK_IMG}'" class="w-full h-full object-cover" />`;
  if (s.aboutVideoUrl) { document.getElementById('about-video-container').innerHTML = renderVideoHtml(s.aboutVideoUrl); document.getElementById('video-tour-box').classList.remove('hidden'); }

  document.getElementById('contact-address').textContent = s.address || 'Kakadeo, Kanpur';
  document.getElementById('contact-phone').textContent = `${phoneStr} (WhatsApp: +${waNum})`;
  document.getElementById('contact-email').textContent = s.email || '';
  document.getElementById('contact-hours').textContent = s.supportHours ? `Support Hours: ${s.supportHours}` : '';
  document.getElementById('google-map').src = s.googleMapEmbedUrl || 'https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed';

  const waUrl = `https://wa.me/${waNum}?text=${encodeURIComponent('Hello TOPPER Kanpur, mujhe jankari chahiye.')}`;
  ['nav-call-btn', 'owner-call-btn', 'float-call'].forEach(id => document.getElementById(id).href = `tel:${phoneStr.replace(/\s+/g, '')}`);
  ['owner-wa-btn', 'float-wa'].forEach(id => document.getElementById(id).href = waUrl);

  const socials = s.socialLinks || {};
  const socialMap = [
    { key: 'instagram', icon: 'fa-instagram', color: 'bg-pink-600' },
    { key: 'facebook', icon: 'fa-facebook-f', color: 'bg-blue-600' },
    { key: 'youtube', icon: 'fa-youtube', color: 'bg-red-600' },
    { key: 'telegram', icon: 'fa-telegram', color: 'bg-sky-500' }
  ];
  document.getElementById('social-links').innerHTML = socialMap.filter(i => socials[i.key]).map(i => `<a href="${esc(socials[i.key])}" target="_blank" class="w-10 h-10 rounded-xl ${i.color} text-white flex items-center justify-center"><i class="fa-brands ${i.icon} text-lg"></i></a>`).join('');
}

// ==================== STUDENT PORTAL (/student) ====================
window.toggleStudentAuth = function (mode) {
  const isLogin = mode === 'login';
  document.getElementById('stu-login-form').classList.toggle('hidden', !isLogin);
  document.getElementById('stu-register-form').classList.toggle('hidden', isLogin);
  document.getElementById('tab-stu-login').className = isLogin ? 'py-2 rounded-lg bg-white text-indigo-700 shadow' : 'py-2 rounded-lg text-slate-600';
  document.getElementById('tab-stu-reg').className = !isLogin ? 'py-2 rounded-lg bg-white text-indigo-700 shadow' : 'py-2 rounded-lg text-slate-600';
  document.getElementById('stu-auth-msg').classList.add('hidden');
};

function showStuAuthMsg(msg, isErr = true) {
  const el = document.getElementById('stu-auth-msg');
  el.textContent = msg;
  el.className = `text-center text-xs font-bold mt-3 p-2.5 rounded-xl ${isErr ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`;
  el.classList.remove('hidden');
}

document.getElementById('stu-login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('stu-login-btn'); btn.disabled = true; btn.textContent = 'Logging in...';
  try {
    const res = await fetch('/api/student/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: document.getElementById('stu-login-phone').value.trim(), password: document.getElementById('stu-login-pass').value })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    studentToken = data.token; localStorage.setItem('topper_student_token', studentToken);
    loadStudentPortal();
  } catch (err) { showStuAuthMsg(err.message); }
  finally { btn.disabled = false; btn.textContent = 'Login Karein'; }
});

document.getElementById('stu-register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('stu-reg-btn'); btn.disabled = true; btn.textContent = 'Creating...';
  try {
    const res = await fetch('/api/student/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('stu-reg-name').value.trim(),
        phone: document.getElementById('stu-reg-phone').value.trim(),
        course: document.getElementById('stu-reg-course').value,
        coachingName: document.getElementById('stu-reg-coaching').value.trim(),
        parentName: document.getElementById('stu-reg-parent').value.trim(),
        guardianPhone: document.getElementById('stu-reg-guardian').value.trim(),
        aadhaarOrIdNo: document.getElementById('stu-reg-aadhaar').value.trim(),
        homeAddress: document.getElementById('stu-reg-address').value.trim(),
        password: document.getElementById('stu-reg-pass').value
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    studentToken = data.token; localStorage.setItem('topper_student_token', studentToken);
    loadStudentPortal();
  } catch (err) { showStuAuthMsg(err.message); }
  finally { btn.disabled = false; btn.textContent = 'Create Student Account'; }
});

window.studentLogout = function () {
  studentToken = ''; currentStudent = null; localStorage.removeItem('topper_student_token');
  document.getElementById('stu-dashboard-box').classList.add('hidden');
  document.getElementById('stu-auth-box').classList.remove('hidden');
};

async function loadStudentPortal(silentOnly = false) {
  if (!studentToken) {
    if (!silentOnly) { document.getElementById('stu-auth-box').classList.remove('hidden'); document.getElementById('stu-dashboard-box').classList.add('hidden'); }
    return;
  }
  try {
    const res = await fetch('/api/student/me', { headers: { Authorization: `Bearer ${studentToken}` } });
    if (res.status === 401 || res.status === 403) { studentLogout(); return; }
    const data = await res.json();
    currentStudent = data.student;
    if (silentOnly) return;

    document.getElementById('stu-auth-box').classList.add('hidden');
    document.getElementById('stu-dashboard-box').classList.remove('hidden');

    const s = currentStudent;
    const records = data.records || [];
    const totalPaid = records.reduce((sum, r) => sum + (Number(r.paidAmount) || 0), 0);

    document.getElementById('stu-dash-name').textContent = s.name;
    document.getElementById('stu-total-paid').textContent = `₹${totalPaid}`;
    document.getElementById('stu-total-due').textContent = `₹${s.dueBalance || 0}`;
    document.getElementById('stu-next-due').textContent = s.nextDueDate || s.validTill || 'Not Set';

    document.getElementById('id-name').textContent = s.name;
    document.getElementById('id-code').textContent = s.studentCode || 'TOPPER-ID';
    document.getElementById('id-course').textContent = `${s.course}${s.coachingName ? ` (${s.coachingName})` : ''}`;
    document.getElementById('id-facility').textContent = s.assignedFacility || 'Pending';
    document.getElementById('id-room-seat').textContent = `${s.roomOrSeatNo || 'Pending'}${s.lockerNo ? ` • Locker: ${s.lockerNo}` : ''}`;
    document.getElementById('id-shift-mess').textContent = `${s.shiftOrPlan || 'Standard'} • Mess: ${s.messPlan || 'None'}`;

    const badge = document.getElementById('id-verified-badge');
    badge.textContent = s.isVerified ? '✓ VERIFIED STUDENT' : '⏳ Pending Verification';
    badge.className = `text-xs font-extrabold px-3 py-1 rounded-full ${s.isVerified ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-slate-900'}`;

    const feeEl = document.getElementById('id-fee-status');
    feeEl.textContent = `${s.feeStatus}${s.monthlyFee ? ` (₹${s.monthlyFee}/mo)` : ''}`;
    feeEl.className = `font-extrabold ${s.feeStatus === 'Paid' ? 'text-emerald-300' : 'text-amber-300'}`;
    document.getElementById('id-valid-till').textContent = s.validTill ? `• Valid: ${s.validTill}` : '';

    if (s.photoUrl) document.getElementById('id-photo-box').innerHTML = `<img src="${esc(fixImg(s.photoUrl))}" class="w-full h-full object-cover" />`;
    else document.getElementById('id-photo-box').textContent = (s.name || 'S')[0].toUpperCase();

    const qrData = `TOPPER KANPUR | ${s.studentCode} | ${s.name} | ${s.phone} | ${s.roomOrSeatNo}`;
    document.getElementById('id-qr-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrData)}`;

    const noteEl = document.getElementById('id-admin-note');
    if (s.adminNote) { noteEl.textContent = '📌 Note: ' + s.adminNote; noteEl.classList.remove('hidden'); }
    else noteEl.classList.add('hidden');

    document.getElementById('stu-mess-status-text').textContent = s.messPaused ? '⏸️ PAUSED' : '🟢 ACTIVE';
    document.getElementById('stu-edit-name').value = s.name || '';
    document.getElementById('stu-edit-coaching').value = s.coachingName || '';
    document.getElementById('stu-edit-photo').value = s.photoUrl || '';
    document.getElementById('stu-edit-doc').value = s.docUrl || '';

    document.getElementById('stu-pay-fee-btn').onclick = () => {
      openBookingModal({
        type: 'Seat Booking',
        title: `${s.assignedFacility || 'TOPPER'} Fee/Bakaya (${s.roomOrSeatNo || s.studentCode})`,
        amount: (s.dueBalance > 0 ? s.dueBalance : s.monthlyFee) || siteData.settings?.defaultBookingAmount || 500
      });
    };

    document.getElementById('stu-records-list').innerHTML = records.length ? records.map(r => `
      <div class="p-3 rounded-xl border bg-slate-50 flex justify-between items-center text-xs">
        <div><p class="font-bold">${esc(r.department)} • ${esc(r.monthLabel)}</p><p class="text-slate-500">Total: ₹${r.totalFee} • Paid: ₹${r.paidAmount} (${esc(r.paymentMode)})</p></div>
        <span class="font-extrabold px-2.5 py-1 rounded-lg ${r.dueAmount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">${r.dueAmount > 0 ? `Due ₹${r.dueAmount}` : 'Paid ✓'}</span>
      </div>
    `).join('') : `<p class="text-xs text-slate-400">Abhi koi fee record nahi hai.</p>`;

    const logs = data.logs || [];
    document.getElementById('stu-logs-list').innerHTML = logs.length ? logs.map(l => `
      <div class="p-2.5 rounded-xl border bg-slate-50 flex justify-between items-center text-xs">
        <div><span class="font-bold text-indigo-700">${esc(l.logType)}</span> (${esc(l.department)})<p class="text-slate-500">${esc(l.detail)} • ${esc(l.dateStr)}</p></div>
        <span class="font-bold px-2 py-0.5 rounded bg-white border">${esc(l.status)}</span>
      </div>
    `).join('') : `<p class="text-xs text-slate-400">Koi attendance ya gatepass log nahi hai.</p>`;

    const tickets = data.tickets || [];
    document.getElementById('stu-tickets-list').innerHTML = tickets.length ? tickets.map(t => `
      <div class="p-3 rounded-xl border bg-slate-50 flex flex-wrap justify-between items-center gap-2 text-xs">
        <div><span class="bg-indigo-600 text-white font-bold px-2 py-0.5 rounded-full">${esc(t.token)}</span> <strong class="ml-1">${esc(t.serviceInterested)}</strong> <span class="text-slate-500">(${esc(t.status)})</span></div>
        <button onclick="openToken('${esc(t.token)}')" class="bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg">Live Chat →</button>
      </div>
    `).join('') : `<p class="text-xs text-slate-400">Koi booking/chat token nahi hai.</p>`;
  } catch (err) {}
}

window.toggleStudentMessPause = async () => {
  if (!studentToken) return;
  const res = await fetch('/api/student/toggle-mess-pause', { method: 'POST', headers: { Authorization: `Bearer ${studentToken}` } });
  if (res.ok) { alert('✅ Mess status updated!'); loadStudentPortal(); }
};

document.getElementById('stu-gatepass-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const detail = document.getElementById('stu-gp-detail').value.trim();
  const res = await fetch('/api/student/gatepass', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ detail })
  });
  if (res.ok) { alert('✅ Gatepass request bhej di gayi!'); e.target.reset(); loadStudentPortal(); }
});

window.uploadStudentFile = async (input, targetId) => {
  const file = input.files[0]; if (!file || !studentToken) return;
  const fd = new FormData(); fd.append('image', file);
  const res = await fetch('/api/student/upload-photo', { method: 'POST', headers: { Authorization: `Bearer ${studentToken}` }, body: fd });
  const data = await res.json();
  if (res.ok) { document.getElementById(targetId).value = data.url; alert('✅ Uploaded! Save Profile dabayein.'); }
};

document.getElementById('stu-profile-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch('/api/student/me', {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      name: document.getElementById('stu-edit-name').value.trim(),
      coachingName: document.getElementById('stu-edit-coaching').value.trim(),
      photoUrl: document.getElementById('stu-edit-photo').value.trim(),
      docUrl: document.getElementById('stu-edit-doc').value.trim()
    })
  });
  if (res.ok) { alert('✅ Profile Updated!'); loadStudentPortal(); }
});

// ==================== RESTAURANT MENU & ROOM/SEAT KOT ORDER ====================
async function loadRestaurantMenu() {
  try {
    const res = await fetch('/api/erp/menu');
    restMenuItems = await res.json();
    const cats = ['All', ...new Set(restMenuItems.map(i => i.category))];
    document.getElementById('rest-menu-filters').innerHTML = cats.map(c => `
      <button onclick="filterRestMenu('${esc(c)}')" class="px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${c === restActiveCat ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-700'}">${esc(c)}</button>
    `).join('');
    renderRestMenu();
    if (currentStudent) {
      document.getElementById('rest-cust-name').value = currentStudent.name || '';
      document.getElementById('rest-cust-phone').value = currentStudent.phone || '';
      document.getElementById('rest-location').value = currentStudent.roomOrSeatNo || '';
    }
  } catch (e) {}
}

window.filterRestMenu = (cat) => { restActiveCat = cat; loadRestaurantMenu(); };

function renderRestMenu() {
  const list = restActiveCat === 'All' ? restMenuItems : restMenuItems.filter(i => i.category === restActiveCat);
  document.getElementById('rest-menu-grid').innerHTML = list.length ? list.map(m => `
    <div class="bg-white p-4 rounded-2xl border shadow-sm flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        ${m.imageUrl ? `<img src="${esc(fixImg(m.imageUrl))}" class="w-16 h-16 rounded-xl object-cover shrink-0" />` : `<div class="w-14 h-14 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-xl shrink-0">🍽️</div>`}
        <div class="min-w-0">
          <p class="font-extrabold text-sm text-slate-900 truncate">${esc(m.name)}</p>
          <p class="text-[11px] text-slate-500">${esc(m.category)} • 🟢 Veg</p>
          <p class="text-sm font-extrabold text-emerald-700 mt-0.5">₹${m.price}</p>
        </div>
      </div>
      <button onclick="addToCart('${m._id}')" class="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shrink-0">+ Add</button>
    </div>
  `).join('') : `<p class="col-span-full text-slate-500 text-sm">Menu items admin se add karein.</p>`;
}

window.addToCart = (id) => {
  const item = restMenuItems.find(x => x._id === id); if (!item) return;
  const ex = restCart.find(c => c._id === id);
  if (ex) ex.qty++; else restCart.push({ _id: item._id, name: item.name, price: item.price, qty: 1 });
  renderCart();
};
window.changeCartQty = (id, delta) => {
  const idx = restCart.findIndex(c => c._id === id); if (idx === -1) return;
  restCart[idx].qty += delta;
  if (restCart[idx].qty <= 0) restCart.splice(idx, 1);
  renderCart();
};
function renderCart() {
  const box = document.getElementById('rest-cart-items');
  if (!restCart.length) { box.innerHTML = 'Koi item select nahi kiya gaya hai.'; document.getElementById('rest-cart-total').textContent = '₹0'; return; }
  let total = 0;
  box.innerHTML = restCart.map(c => {
    total += c.price * c.qty;
    return `<div class="flex justify-between items-center bg-slate-50 p-2 rounded-xl text-xs">
      <span class="font-bold text-slate-800">${esc(c.name)} (₹${c.price})</span>
      <div class="flex items-center gap-2"><button type="button" onclick="changeCartQty('${c._id}', -1)" class="w-6 h-6 rounded bg-slate-200 font-bold">-</button><strong>${c.qty}</strong><button type="button" onclick="changeCartQty('${c._id}', 1)" class="w-6 h-6 rounded bg-indigo-600 text-white font-bold">+</button></div>
    </div>`;
  }).join('');
  document.getElementById('rest-cart-total').textContent = `₹${total}`;
}

document.getElementById('rest-order-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!restCart.length) return alert('Kam se kam 1 khana/chai item add karein!');
  const fb = document.getElementById('rest-order-feedback');
  try {
    const res = await fetch('/api/erp/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: document.getElementById('rest-cust-name').value.trim(),
        phone: document.getElementById('rest-cust-phone').value.trim(),
        orderType: document.getElementById('rest-order-type').value,
        locationDetail: document.getElementById('rest-location').value.trim(),
        paymentMode: document.getElementById('rest-pay-mode').value,
        items: restCart
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    restCart = []; renderCart();
    fb.className = 'text-xs font-bold text-center p-2.5 rounded-xl bg-emerald-100 text-emerald-800';
    fb.textContent = `✅ Order Confirm! Kitchen Token: ${data.orderNo}`;
    fb.classList.remove('hidden');
  } catch (err) {
    fb.className = 'text-xs font-bold text-center p-2.5 rounded-xl bg-red-100 text-red-700';
    fb.textContent = '❌ ' + err.message; fb.classList.remove('hidden');
  }
});

// ==================== ONLINE TEST SERIES (/test-series) ====================
async function loadTestSeries() {
  try {
    const res = await fetch('/api/erp/tests');
    availableTests = await res.json();
    document.getElementById('tests-list-box').classList.remove('hidden');
    document.getElementById('active-test-box').classList.add('hidden');
    document.getElementById('test-result-box').classList.add('hidden');

    document.getElementById('tests-list-box').innerHTML = availableTests.length ? availableTests.map(t => `
      <div class="bg-white p-6 rounded-3xl border shadow-sm space-y-3">
        <div class="flex justify-between items-center"><span class="bg-rose-100 text-rose-700 text-xs font-extrabold px-3 py-1 rounded-full">${esc(t.examType)}</span><span class="text-xs font-bold text-slate-500">⏱️ ${t.durationMinutes} Mins • ${t.questionCount} Qs</span></div>
        <h3 class="text-xl font-extrabold text-slate-900">${esc(t.title)}</h3>
        <p class="text-xs bg-amber-50 text-amber-900 border border-amber-200 p-2.5 rounded-xl font-bold">🎁 ${esc(t.scholarshipOffer)}</p>
        <button onclick="startTest('${t._id}')" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3 rounded-xl text-sm shadow">Start Online Test →</button>
      </div>
    `).join('') : `<p class="col-span-full text-center text-slate-500">Abhi koi test available nahi hai.</p>`;
  } catch (e) {}
}

window.startTest = (id) => {
  activeTest = availableTests.find(t => t._id === id); if (!activeTest) return;
  document.getElementById('tests-list-box').classList.add('hidden');
  document.getElementById('test-result-box').classList.add('hidden');
  document.getElementById('active-test-box').classList.remove('hidden');
  document.getElementById('test-active-title').textContent = activeTest.title;
  if (currentStudent) {
    document.getElementById('test-stu-name').value = currentStudent.name || '';
    document.getElementById('test-stu-phone').value = currentStudent.phone || '';
  }

  document.getElementById('test-questions-container').innerHTML = activeTest.questions.map((q, qi) => `
    <div class="p-4 rounded-2xl border bg-slate-50 space-y-2.5">
      <p class="font-bold text-sm text-slate-900">Q${qi + 1}. ${esc(q.q)}</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${q.options.map((opt, oi) => `
          <label class="flex items-center gap-2 p-2.5 rounded-xl border bg-white text-xs font-semibold cursor-pointer hover:border-indigo-500">
            <input type="radio" name="tq-${qi}" value="${oi}" class="w-4 h-4 text-indigo-600" />
            <span>${esc(opt)}</span>
          </label>
        `).join('')}
      </div>
    </div>
  `).join('');

  let secs = (activeTest.durationMinutes || 10) * 60;
  clearInterval(testTimerInterval);
  testTimerInterval = setInterval(() => {
    secs--;
    const m = String(Math.floor(secs / 60)).padStart(2, '0'), s = String(secs % 60).padStart(2, '0');
    document.getElementById('test-timer').textContent = `${m}:${s}`;
    if (secs <= 0) { clearInterval(testTimerInterval); submitActiveTest(); }
  }, 1000);
};

window.exitTestMode = () => { clearInterval(testTimerInterval); loadTestSeries(); };

document.getElementById('test-submit-btn').onclick = () => submitActiveTest();
async function submitActiveTest() {
  if (!activeTest) return;
  const studentName = document.getElementById('test-stu-name').value.trim();
  const phone = document.getElementById('test-stu-phone').value.trim();
  if (!studentName || !phone) return alert('Result & Rank ke liye apna Naam aur Mobile No. daalein!');
  clearInterval(testTimerInterval);

  const answers = activeTest.questions.map((_, qi) => {
    const checked = document.querySelector(`input[name="tq-${qi}"]:checked`);
    return checked ? Number(checked.value) : -1;
  });

  const res = await fetch(`/api/erp/tests/${activeTest._id}/submit`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ studentName, phone, answers })
  });
  const data = await res.json();
  document.getElementById('active-test-box').classList.add('hidden');
  document.getElementById('test-result-box').classList.remove('hidden');

  document.getElementById('test-score-summary').innerHTML = `
    <p class="text-xs uppercase font-bold text-amber-300">🎉 Test Submitted!</p>
    <h3 class="text-4xl font-extrabold mt-2">${data.score} / ${data.totalMarks}</h3>
    <p class="text-sm mt-1">All-Kanpur Rank: <strong class="text-amber-300">#${data.rank}</strong> (out of ${data.totalParticipants}) • Accuracy: <strong>${data.accuracy}%</strong></p>
    <p class="text-xs text-emerald-300 mt-2">✓ Correct: ${data.correctCount} • ✕ Wrong: ${data.wrongCount}</p>
  `;

  document.getElementById('test-leaderboard-box').innerHTML = (data.topRankers || []).map((r, i) => `
    <div class="flex justify-between items-center p-2.5 rounded-xl bg-slate-50 border text-xs font-bold">
      <span>#${i + 1} ${esc(r.studentName)}</span>
      <span class="text-indigo-700">${r.score}/${r.totalMarks} (${r.accuracy}%)</span>
    </div>
  `).join('');

  document.getElementById('test-review-list').innerHTML = (data.review || []).map((rv, i) => `
    <div class="p-3.5 rounded-xl border text-xs space-y-1 ${rv.picked === rv.correctIdx ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
      <p class="font-bold">Q${i + 1}. ${esc(rv.q)}</p>
      <p><strong>Correct Answer:</strong> ${esc(rv.options[rv.correctIdx])}</p>
      ${rv.explanation ? `<p class="text-slate-600">${esc(rv.explanation)}</p>` : ''}
    </div>
  `).join('');
}

// ==================== SERVICES, OFFERS, COACHING, GALLERY, POSTS, BOOKING, CHAT ====================
function serviceCardHtml(s) {
  const seats = s.availableSeats ?? 0;
  const slugPath = '/' + (s.slug || s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  return `
    <div class="bg-white rounded-2xl border shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col">
      <div class="relative h-48 bg-slate-200 cursor-pointer" onclick="routeNav(event, '${esc(slugPath)}')">
        <img src="${esc(fixImg(s.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" class="w-full h-full object-cover" />
        <span class="absolute top-3 left-3 bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full">${esc(s.category)}</span>
        <span class="absolute top-3 right-3 text-[11px] font-extrabold px-2.5 py-1 rounded-full ${seats > 0 ? 'bg-emerald-500 text-white' : 'bg-rose-600 text-white'}">${seats > 0 ? `🟢 ${seats} Seats Left` : '🔴 Full'}</span>
        ${s.priceText ? `<span class="absolute bottom-3 right-3 bg-slate-900/85 text-amber-300 text-xs font-bold px-3 py-1 rounded-lg">${esc(s.priceText)}</span>` : ''}
      </div>
      <div class="p-5 flex-1 flex flex-col">
        <h3 class="text-xl font-extrabold text-slate-900 cursor-pointer hover:text-indigo-600" onclick="routeNav(event, '${esc(slugPath)}')">${esc(s.name)}</h3>
        <p class="text-slate-600 text-sm mt-2 line-clamp-2">${esc(s.shortDesc)}</p>
        ${s.offerText ? `<p class="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg mt-2">🎁 ${esc(s.offerText)}</p>` : ''}
        <div class="mt-auto pt-4 flex gap-2">
          <button onclick="routeNav(event, '${esc(slugPath)}')" class="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 rounded-xl text-xs">Details</button>
          <button onclick="openBookingForService('${s._id}')" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs">Book Seat</button>
        </div>
      </div>
    </div>
  `;
}

function renderServices() {
  const q = (document.getElementById('service-search')?.value || '').toLowerCase().trim();
  const list = (siteData.services || []).filter(s => (currentServiceCategory === 'All' || s.category === currentServiceCategory) && (!q || s.name.toLowerCase().includes(q) || (s.shortDesc || '').toLowerCase().includes(q)));
  document.getElementById('services-grid').innerHTML = list.length ? list.map(serviceCardHtml).join('') : `<p class="col-span-full text-center text-slate-500 py-8">Koi service nahi mili.</p>`;
}
document.getElementById('service-search')?.addEventListener('input', renderServices);
document.querySelectorAll('.service-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentServiceCategory = btn.dataset.cat;
    document.querySelectorAll('.service-filter-btn').forEach(b => b.className = 'service-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap bg-white text-slate-700 border');
    btn.className = 'service-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap bg-indigo-600 text-white shadow';
    renderServices();
  });
});

function setSdImage(idx) {
  if (!sdImages.length) return;
  sdImageIndex = (idx + sdImages.length) % sdImages.length;
  document.getElementById('sd-img').src = fixImg(sdImages[sdImageIndex]);
}

function openServiceDetailPage(s) {
  showView('view-service-detail');
  const waNum = cleanPhone(siteData.settings?.whatsapp || siteData.settings?.phone || '919876543210');
  sdImages = [...new Set([s.imageUrl, ...(s.galleryImages || [])].filter(Boolean))];
  if (!sdImages.length) sdImages = [FALLBACK_IMG];
  setSdImage(0);
  const multi = sdImages.length > 1;
  document.getElementById('sd-prev-img').classList.toggle('hidden', !multi);
  document.getElementById('sd-next-img').classList.toggle('hidden', !multi);
  const thumbs = document.getElementById('sd-thumbs');
  if (multi) { thumbs.innerHTML = sdImages.map((img, i) => `<img src="${esc(fixImg(img))}" onclick="setSdImage(${i})" class="w-16 h-12 rounded-lg object-cover cursor-pointer border-2 border-white shrink-0" />`).join(''); thumbs.classList.remove('hidden'); }
  else thumbs.classList.add('hidden');

  document.getElementById('sd-cat').textContent = s.category;
  const badgeEl = document.getElementById('sd-badge');
  if (s.badge) { badgeEl.textContent = s.badge; badgeEl.classList.remove('hidden'); } else badgeEl.classList.add('hidden');
  const seats = s.availableSeats ?? 0;
  const seatsEl = document.getElementById('sd-seats-badge');
  seatsEl.textContent = seats > 0 ? `🟢 ${seats} / ${s.totalSeats || seats} Seats Available` : '🔴 Currently Full';
  seatsEl.className = `text-xs font-extrabold px-3 py-1.5 rounded-full ${seats > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`;

  document.getElementById('sd-title').textContent = s.name;
  document.getElementById('sd-price').textContent = s.priceText || '';
  const offerEl = document.getElementById('sd-offer');
  if (s.offerText) { offerEl.textContent = '🎁 ' + s.offerText; offerEl.classList.remove('hidden'); } else offerEl.classList.add('hidden');
  document.getElementById('sd-desc').textContent = s.fullDesc || s.shortDesc;
  document.getElementById('sd-meta').innerHTML = `<div><strong>📍 Address:</strong> ${esc(s.address || 'Kakadeo, Kanpur')}</div><div><strong>⏰ Timings:</strong> ${esc(s.timings || 'Open Daily')}</div><div><strong>💳 Booking Advance:</strong> ₹${s.bookingAmount || 500}</div>`;
  document.getElementById('sd-features').innerHTML = (s.features || []).map(f => `<span class="text-xs bg-indigo-50 text-indigo-700 font-bold px-3 py-1.5 rounded-xl">✓ ${esc(f)}</span>`).join('');
  const vidBox = document.getElementById('sd-video-box');
  if (s.videoUrl) { vidBox.innerHTML = renderVideoHtml(s.videoUrl); vidBox.classList.remove('hidden'); } else { vidBox.innerHTML = ''; vidBox.classList.add('hidden'); }

  document.getElementById('sd-book-btn').onclick = () => openBookingForService(s._id);
  document.getElementById('sd-inq-btn').onclick = () => inquireFor(s.name);
  document.getElementById('sd-wa-btn').href = `https://wa.me/${waNum}?text=${encodeURIComponent(`Hello TOPPER, mujhe ${s.name} ki seat book karni hai.`)}`;
  document.getElementById('sd-share-btn').onclick = () => shareText(`${s.name} - ${s.priceText || ''}`);
}
window.setSdImage = setSdImage;
document.getElementById('sd-prev-img').onclick = () => setSdImage(sdImageIndex - 1);
document.getElementById('sd-next-img').onclick = () => setSdImage(sdImageIndex + 1);

function renderOffers() {
  const list = siteData.offers || [];
  document.getElementById('offers-grid').innerHTML = list.length ? list.map(o => `
    <div class="bg-white rounded-2xl border-2 border-amber-200 shadow-sm overflow-hidden flex flex-col sm:flex-row">
      <img src="${esc(fixImg(o.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" class="sm:w-2/5 h-44 sm:h-auto object-cover" />
      <div class="p-5 flex-1 flex flex-col">
        <div class="flex justify-between items-center"><span class="bg-rose-100 text-rose-700 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">${esc(o.badge)}</span><span class="text-xs font-extrabold text-emerald-700">🟢 ${o.seatsLeft} Left</span></div>
        <h3 class="text-lg font-extrabold mt-2">${esc(o.title)}</h3>
        <p class="text-xs text-slate-600 mt-1 flex-1">${esc(o.subtitle)}</p>
        <div class="mt-3 flex items-center justify-between">
          <div>${o.originalPrice ? `<span class="text-xs line-through text-slate-400 mr-1">${esc(o.originalPrice)}</span>` : ''}<span class="text-lg font-extrabold text-emerald-700">₹${o.offerPrice}</span></div>
          <button onclick="openBookingForOffer('${o._id}')" class="bg-amber-400 text-slate-900 font-extrabold px-4 py-2 rounded-xl text-xs">Book Offer Seat</button>
        </div>
      </div>
    </div>
  `).join('') : `<p class="col-span-full text-center text-slate-500">Abhi koi offer nahi hai.</p>`;
}

function renderCoaching(examType) {
  const list = (siteData.coaching || []).filter(c => examType === 'All' || c.examType === examType);
  document.getElementById('coaching-grid').innerHTML = list.length ? list.map(c => `
    <div class="bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col">
      ${c.videoUrl ? `<div class="aspect-video bg-black">${renderVideoHtml(c.videoUrl)}</div>` : `<img src="${esc(fixImg(c.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" class="w-full h-48 object-cover" />`}
      <div class="p-5 flex-1 flex flex-col">
        <div class="flex justify-between text-xs"><span class="font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">${esc(c.examType)}</span><span class="text-slate-500">${esc(c.area)}</span></div>
        <h3 class="text-xl font-extrabold mt-2">${esc(c.instituteName)}</h3>
        ${c.feeRange ? `<p class="text-xs font-bold text-emerald-700 mt-1">Fee: ${esc(c.feeRange)}</p>` : ''}
        <p class="text-sm text-slate-600 mt-2 flex-1">${esc(c.admissionGuide)}</p>
        ${c.specialOffer ? `<p class="mt-2 text-xs bg-emerald-50 text-emerald-800 border px-3 py-1.5 rounded-lg font-bold">🎁 ${esc(c.specialOffer)}</p>` : ''}
        <div class="mt-4 flex gap-2">
          <button onclick="inquireFor('${esc(c.instituteName)}')" class="flex-1 bg-indigo-600 text-white font-bold py-2.5 rounded-xl text-xs">Free Counseling</button>
          <button onclick="openBookingGeneric('${esc(c.instituteName)} Seat', ${c.bookingAmount || 500})" class="flex-1 bg-emerald-600 text-white font-bold py-2.5 rounded-xl text-xs">Book Seat</button>
        </div>
      </div>
    </div>
  `).join('') : `<p class="col-span-full text-center text-slate-500 py-8">Koi coaching nahi mili.</p>`;
}
document.querySelectorAll('.coaching-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.coaching-filter-btn').forEach(b => b.className = 'coaching-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-white text-slate-700 border');
    btn.className = 'coaching-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-indigo-600 text-white shadow';
    renderCoaching(btn.dataset.exam);
  });
});

function renderAutoGallery() {
  const items = siteData.gallery || [];
  if (!items.length) {
    const empty = `<p class="text-xs text-slate-500 px-4">Gallery photos add karne par yahan auto-slide hongi!</p>`;
    document.getElementById('home-gallery-marquee').innerHTML = empty;
    document.getElementById('gallery-auto-strip').innerHTML = empty;
    return;
  }
  const html = [...items, ...items].map(img => `
    <div onclick="openLightboxByUrl('${esc(img.imageUrl)}', '${esc(img.title)}')" class="w-60 sm:w-64 shrink-0 bg-white rounded-2xl border shadow-sm overflow-hidden cursor-pointer">
      <div class="aspect-[4/3] bg-slate-200"><img src="${esc(fixImg(img.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" class="w-full h-full object-cover" /></div>
      <div class="p-3 bg-white"><p class="text-xs sm:text-sm font-extrabold text-slate-900 truncate">${esc(img.title)}</p><p class="text-[11px] text-indigo-600 font-semibold">${esc(img.category)}</p></div>
    </div>
  `).join('');
  document.getElementById('home-gallery-marquee').innerHTML = html;
  document.getElementById('gallery-auto-strip').innerHTML = html;
}

window.renderGallery = function (activeCat) {
  const items = siteData.gallery || [];
  const cats = ['All', ...new Set(items.map(i => i.category).filter(Boolean))];
  document.getElementById('gallery-filters').innerHTML = cats.map(c => `<button onclick="renderGallery('${esc(c)}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold ${c === activeCat ? 'bg-indigo-600 text-white shadow' : 'bg-white text-slate-700 border'}">${esc(c)}</button>`).join('');
  currentGalleryList = activeCat === 'All' ? items : items.filter(i => i.category === activeCat);
  document.getElementById('gallery-grid').innerHTML = currentGalleryList.length ? currentGalleryList.map((img, idx) => `
    <div onclick="openLightbox(${idx})" class="bg-white rounded-2xl border shadow-sm overflow-hidden cursor-pointer">
      <div class="aspect-[4/3] bg-slate-200"><img src="${esc(fixImg(img.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" class="w-full h-full object-cover" /></div>
      <div class="p-3"><p class="text-sm font-extrabold truncate">${esc(img.title)}</p><p class="text-xs text-indigo-600 font-semibold">${esc(img.category)}</p></div>
    </div>
  `).join('') : `<p class="col-span-full text-center text-slate-500 py-6 text-sm">Koi photo nahi hai.</p>`;
};

window.openLightboxByUrl = (url, title) => {
  currentGalleryList = siteData.gallery || [];
  const idx = currentGalleryList.findIndex(g => g.imageUrl === url && g.title === title);
  openLightbox(idx >= 0 ? idx : 0);
};
window.openLightbox = (idx) => {
  if (!currentGalleryList.length) return;
  currentLightboxIndex = (idx + currentGalleryList.length) % currentGalleryList.length;
  const item = currentGalleryList[currentLightboxIndex];
  document.getElementById('lightbox-img').src = fixImg(item.imageUrl);
  document.getElementById('lightbox-title').textContent = item.title || '';
  document.getElementById('lightbox-desc').textContent = item.description || '';
  document.getElementById('lightbox-counter').textContent = `${currentLightboxIndex + 1} / ${currentGalleryList.length}`;
  document.getElementById('lightbox-modal').classList.remove('hidden');
};
document.getElementById('lightbox-prev').onclick = () => openLightbox(currentLightboxIndex - 1);
document.getElementById('lightbox-next').onclick = () => openLightbox(currentLightboxIndex + 1);
document.getElementById('close-lightbox').onclick = () => document.getElementById('lightbox-modal').classList.add('hidden');

function renderPosts() {
  const list = siteData.posts || [];
  document.getElementById('posts-grid').innerHTML = list.length ? list.map(p => `
    <article class="bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col">
      ${p.mediaUrl ? (p.mediaType === 'video' ? `<div class="aspect-video bg-black">${renderVideoHtml(p.mediaUrl)}</div>` : `<img src="${esc(fixImg(p.mediaUrl))}" onerror="this.style.display='none'" class="w-full h-48 object-cover" />`) : ''}
      <div class="p-5 flex-1 flex flex-col">
        <div class="flex justify-between text-xs mb-2"><span class="bg-rose-100 text-rose-700 font-bold px-2.5 py-0.5 rounded-full">${esc(p.tag)}</span><span class="text-slate-400">${new Date(p.createdAt).toLocaleDateString()}</span></div>
        <h3 class="font-extrabold text-slate-900">${esc(p.title)}</h3>
        <p class="text-sm text-slate-600 mt-2 flex-1">${esc(p.content)}</p>
        <div class="mt-4 pt-3 border-t flex justify-between items-center">
          <button onclick="likePost('${p._id}', this)" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg"><i class="fa-solid fa-heart mr-1"></i> <span class="like-count">${p.likes || 0}</span> Likes</button>
          <button onclick="shareText('${esc(p.title)}')" class="text-xs font-bold text-slate-600"><i class="fa-solid fa-share-nodes mr-1"></i> Share</button>
        </div>
      </div>
    </article>
  `).join('') : `<p class="col-span-full text-center text-slate-500">Koi update nahi hai.</p>`;
}
window.likePost = async (id, btn) => {
  const liked = JSON.parse(localStorage.getItem('topper_liked_posts') || '[]'); if (liked.includes(id)) return;
  const res = await fetch(`/api/public/posts/${id}/like`, { method: 'POST' });
  const data = await res.json();
  if (res.ok) { btn.querySelector('.like-count').textContent = data.likes; liked.push(id); localStorage.setItem('topper_liked_posts', JSON.stringify(liked)); }
};
window.shareText = (text) => {
  if (navigator.share) navigator.share({ title: 'TOPPER Kanpur', text, url: window.location.href }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + window.location.href)}`, '_blank');
};

function renderReviews() {
  document.getElementById('home-reviews-grid').innerHTML = (siteData.reviews || []).map(r => `
    <div class="bg-white p-5 rounded-2xl border shadow-sm">
      <div class="text-amber-400 text-sm mb-2">${'★'.repeat(r.rating || 5)}</div>
      <p class="text-slate-700 text-sm italic">"${esc(r.comment)}"</p>
      <div class="flex items-center gap-3 mt-4 pt-3 border-t">
        <div class="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center overflow-hidden">${r.photoUrl ? `<img src="${esc(fixImg(r.photoUrl))}" class="w-full h-full object-cover" />` : esc((r.studentName || 'S')[0])}</div>
        <div><p class="font-bold text-xs">${esc(r.studentName)}</p><p class="text-[10px] text-slate-500">${esc(r.tag)}</p></div>
      </div>
    </div>
  `).join('');
}

function renderFAQs() {
  document.getElementById('faq-list').innerHTML = (siteData.faqs || []).map((f, idx) => `
    <div class="bg-white rounded-2xl border overflow-hidden">
      <button onclick="toggleFAQ(${idx})" class="w-full text-left p-4 font-bold flex justify-between items-center text-sm"><span>${esc(f.question)}</span><i id="faq-icon-${idx}" class="fa-solid fa-chevron-down text-indigo-600"></i></button>
      <div id="faq-ans-${idx}" class="hidden px-4 pb-4 text-sm text-slate-600 border-t pt-3">${esc(f.answer)}</div>
    </div>
  `).join('');
}
window.toggleFAQ = (idx) => { document.getElementById(`faq-ans-${idx}`).classList.toggle('hidden'); document.getElementById(`faq-icon-${idx}`).classList.toggle('rotate-180'); };

function populateInquiryServices() {
  const opts = ['General Inquiry', ...(siteData.services || []).map(s => s.name), ...(siteData.coaching || []).map(c => `${c.instituteName} (${c.examType})`), 'Support / Help'];
  document.getElementById('inq-service').innerHTML = opts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
}
window.inquireFor = (name) => {
  routeNav(null, '/contact');
  const sel = document.getElementById('inq-service');
  if (![...sel.options].some(o => o.value === name)) { const opt = document.createElement('option'); opt.value = name; opt.textContent = name; sel.appendChild(opt); }
  sel.value = name;
};

// UPI QR Booking
function openBookingModal({ serviceId = '', offerId = '', type = 'Seat Booking', title, amount }) {
  const s = siteData.settings || {};
  const upiId = s.upiId || 'topperkanpur@upi';
  const amt = Number(amount) || Number(s.defaultBookingAmount) || 500;
  document.getElementById('book-service-id').value = serviceId;
  document.getElementById('book-offer-id').value = offerId;
  document.getElementById('book-type').value = type;
  document.getElementById('book-service-name').textContent = title;
  document.getElementById('book-amount-badge').textContent = `Amount: ₹${amt}`;
  const qrImg = document.getElementById('book-qr-img');
  if (s.paymentQrUrl) { qrImg.src = fixImg(s.paymentQrUrl); qrImg.classList.remove('hidden'); } else qrImg.classList.add('hidden');
  document.getElementById('book-upi-id').textContent = upiId;
  document.getElementById('book-upi-link').href = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(s.brandName || 'TOPPER')}&am=${amt}&cu=INR&tn=${encodeURIComponent(title)}`;
  document.getElementById('booking-form').classList.remove('hidden');
  document.getElementById('booking-success-box').classList.add('hidden');
  document.getElementById('booking-form').reset();
  if (currentStudent) { document.getElementById('book-name').value = currentStudent.name || ''; document.getElementById('book-phone').value = currentStudent.phone || ''; }
  document.getElementById('book-screenshot-url').value = '';
  document.getElementById('book-screenshot-status').textContent = '';
  document.getElementById('booking-modal').dataset.amount = amt;
  document.getElementById('booking-modal').classList.remove('hidden');
}
window.openBookingForService = (id) => { const s = (siteData.services || []).find(x => x._id === id); if (s) openBookingModal({ serviceId: s._id, type: 'Seat Booking', title: s.name, amount: s.bookingAmount }); };
window.openBookingForOffer = (id) => { const o = (siteData.offers || []).find(x => x._id === id); if (o) openBookingModal({ offerId: o._id, type: 'Offer Booking', title: o.title, amount: o.offerPrice }); };
window.openBookingGeneric = (title, amt) => openBookingModal({ type: 'Seat Booking', title, amount: amt });
document.getElementById('close-booking-modal').onclick = () => document.getElementById('booking-modal').classList.add('hidden');
window.copyUpi = () => { navigator.clipboard?.writeText(document.getElementById('book-upi-id').textContent); alert('UPI ID copied!'); };

window.uploadBookingProof = async (input) => {
  const file = input.files[0]; if (!file) return;
  const st = document.getElementById('book-screenshot-status'); st.textContent = 'Uploading...';
  const fd = new FormData(); fd.append('image', file);
  try {
    const res = await fetch('/api/public/upload-proof', { method: 'POST', body: fd });
    const data = await res.json(); if (!res.ok) throw new Error(data.message);
    document.getElementById('book-screenshot-url').value = data.url; st.textContent = '✅ Uploaded!';
  } catch (err) { st.textContent = '❌ ' + err.message; }
};

function saveMyToken(tok) {
  const arr = JSON.parse(localStorage.getItem('topper_my_tokens') || '[]').filter(t => t !== tok);
  arr.unshift(tok); localStorage.setItem('topper_my_tokens', JSON.stringify(arr.slice(0, 5)));
}

document.getElementById('booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('book-submit-btn'); btn.disabled = true; btn.textContent = 'Submitting...';
  try {
    const res = await fetch('/api/public/inquiry', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('book-name').value.trim(), phone: document.getElementById('book-phone').value.trim(),
        serviceId: document.getElementById('book-service-id').value || null, offerId: document.getElementById('book-offer-id').value || null,
        serviceInterested: document.getElementById('book-service-name').textContent, type: document.getElementById('book-type').value,
        message: document.getElementById('book-msg').value.trim(),
        payment: { amount: Number(document.getElementById('booking-modal').dataset.amount) || 500, utrNumber: document.getElementById('book-utr').value.trim(), screenshotUrl: document.getElementById('book-screenshot-url').value }
      })
    });
    const data = await res.json(); if (!res.ok) throw new Error(data.message);
    saveMyToken(data.token);
    document.getElementById('booking-form').classList.add('hidden');
    document.getElementById('booked-token-display').textContent = data.token;
    document.getElementById('booking-success-box').classList.remove('hidden');
    document.getElementById('go-track-booked-btn').onclick = () => {
      document.getElementById('booking-modal').classList.add('hidden');
      activeTrackQuery = data.token; routeNav(null, '/track'); searchToken(data.token);
    };
  } catch (err) { alert(err.message); } finally { btn.disabled = false; btn.textContent = 'Confirm Booking & Get Token'; }
});

document.getElementById('inquiry-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('inq-submit-btn'), fb = document.getElementById('inq-feedback');
  btn.disabled = true; btn.textContent = 'Sending...';
  try {
    const res = await fetch('/api/public/inquiry', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('inq-name').value.trim(), phone: document.getElementById('inq-phone').value.trim(),
        type: document.getElementById('inq-type').value, serviceInterested: document.getElementById('inq-service').value,
        message: document.getElementById('inq-message').value.trim()
      })
    });
    const data = await res.json(); if (!res.ok) throw new Error(data.message);
    saveMyToken(data.token);
    fb.className = 'p-4 rounded-xl text-sm font-bold text-center bg-emerald-100 text-emerald-900 space-y-2';
    fb.innerHTML = `<p>✅ Request Submit! Token: <strong>${esc(data.token)}</strong></p><button type="button" onclick="openToken('${esc(data.token)}')" class="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-xs">Track & Live Chat →</button>`;
    fb.classList.remove('hidden'); e.target.reset();
  } catch (err) { fb.className = 'p-3 rounded-xl text-sm font-bold text-center bg-red-100 text-red-700'; fb.textContent = '❌ ' + err.message; fb.classList.remove('hidden'); }
  finally { btn.disabled = false; btn.textContent = 'Submit Karein'; }
});

// Track Token & Live Chat
window.quickTrackFromHome = () => { const val = document.getElementById('home-track-input').value.trim(); if (!val) return alert('Token ya Phone daalein'); activeTrackQuery = val; routeNav(null, '/track'); searchToken(val); };
window.openToken = (tok) => { activeTrackQuery = tok; routeNav(null, '/track'); searchToken(tok); };
function renderRecentTokens() {
  const arr = JSON.parse(localStorage.getItem('topper_my_tokens') || '[]');
  const bar = document.getElementById('recent-tokens-bar');
  if (!arr.length) { bar.classList.add('hidden'); return; }
  bar.innerHTML = `<span class="font-bold text-slate-500">Recent:</span> ` + arr.map(t => `<button onclick="searchToken('${esc(t)}')" class="bg-indigo-50 text-indigo-700 font-bold px-2.5 py-1 rounded-lg border">${esc(t)}</button>`).join('');
  bar.classList.remove('hidden');
}

window.searchToken = async function (overrideQuery = null, silent = false) {
  const q = (overrideQuery || document.getElementById('track-input').value).trim(); if (!q) return;
  activeTrackQuery = q; document.getElementById('track-input').value = q;
  try {
    const res = await fetch(`/api/public/track/${encodeURIComponent(q)}`);
    const data = await res.json(); const tickets = data.tickets || [];
    const container = document.getElementById('track-results');
    if (!tickets.length) { if (!silent) container.innerHTML = `<div class="bg-white p-6 rounded-2xl border text-center text-slate-500 text-sm">Koi Token nahi mila.</div>`; return; }

    if (!silent) {
      container.innerHTML = tickets.map(t => ticketCardHtml(t)).join('');
      tickets.forEach(t => { const box = document.getElementById(`chat-msgs-${t.token}`); if (box) box.scrollTop = box.scrollHeight; });
    } else {
      tickets.forEach(t => {
        const chatBox = document.getElementById(`chat-msgs-${t.token}`), statusBox = document.getElementById(`status-box-${t.token}`);
        if (chatBox && chatBox.dataset.count != (t.messages || []).length) { chatBox.innerHTML = chatMessagesHtml(t.messages || []); chatBox.dataset.count = (t.messages || []).length; chatBox.scrollTop = chatBox.scrollHeight; }
        if (statusBox) statusBox.innerHTML = statusStepperHtml(t);
      });
    }
    if (trackPollTimer) clearInterval(trackPollTimer);
    trackPollTimer = setInterval(() => { if (!document.getElementById('view-track').classList.contains('hidden') && activeTrackQuery) searchToken(activeTrackQuery, true); }, 5000);
  } catch (e) {}
};

function statusStepperHtml(t) {
  const s = t.status, step2 = ['Under Review', 'Approved', 'Resolved', 'Rejected'].includes(s), step3 = ['Approved', 'Resolved'].includes(s), rejected = s === 'Rejected';
  return `
    <div class="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
      <div class="p-2 rounded-xl bg-emerald-100 text-emerald-800">✓ 1. Submitted</div>
      <div class="p-2 rounded-xl ${step2 ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-400'}">${step2 ? '✓' : '○'} 2. Review</div>
      <div class="p-2 rounded-xl ${rejected ? 'bg-rose-100 text-rose-800' : step3 ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}">${rejected ? '✕ Rejected' : step3 ? `✓ ${esc(s)}` : '○ 3. Approval'}</div>
    </div>
    ${t.adminRemark ? `<div class="mt-2 bg-amber-50 border border-amber-200 text-amber-900 text-xs p-2.5 rounded-xl font-semibold"><strong>Admin Note:</strong> ${esc(t.adminRemark)}</div>` : ''}
    ${t.payment && t.payment.paymentStatus !== 'None' ? `<div class="mt-2 text-xs font-bold text-slate-700">💳 Paid: ₹${t.payment.amount} (UTR: ${esc(t.payment.utrNumber)}) — <span class="${t.payment.paymentStatus === 'Verified' ? 'text-emerald-600' : 'text-amber-600'}">${esc(t.payment.paymentStatus)}</span></div>` : ''}
  `;
}

function chatMessagesHtml(msgs) {
  if (!msgs.length) return `<p class="text-center text-xs text-slate-400 py-4">Message likhkar chat shuru karein...</p>`;
  return msgs.map(m => `<div class="flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}"><div class="max-w-[80%] px-3.5 py-2 rounded-2xl text-xs sm:text-sm ${m.sender === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white border text-slate-800 rounded-bl-none'}"><p class="font-bold text-[10px] opacity-75 mb-0.5">${m.sender === 'user' ? 'You' : 'TOPPER Admin'}</p><p>${esc(m.text)}</p></div></div>`).join('');
}

function ticketCardHtml(t) {
  return `
    <div class="bg-white rounded-3xl border shadow-md overflow-hidden">
      <div class="p-5 border-b bg-slate-50 flex flex-wrap justify-between items-center gap-2"><div><span class="bg-indigo-600 text-white text-xs font-extrabold px-3 py-1 rounded-full">${esc(t.token)}</span><h4 class="font-extrabold mt-2">${esc(t.serviceInterested)} (${esc(t.type)})</h4><p class="text-xs text-slate-500">${esc(t.name)} • ${esc(t.phone)}</p></div><span class="text-xs text-slate-400">${new Date(t.createdAt).toLocaleString()}</span></div>
      <div id="status-box-${esc(t.token)}" class="p-5 border-b">${statusStepperHtml(t)}</div>
      <div class="p-4 bg-slate-100"><p class="text-xs font-extrabold text-slate-700 mb-2"><i class="fa-solid fa-comments text-emerald-600 mr-1"></i> Live Chat</p><div id="chat-msgs-${esc(t.token)}" data-count="${(t.messages || []).length}" class="h-56 overflow-y-auto space-y-2 p-2 bg-slate-50 rounded-2xl border mb-3">${chatMessagesHtml(t.messages || [])}</div><form onsubmit="sendChatMsg(event, '${esc(t.token)}')" class="flex gap-2"><input type="text" id="chat-input-${esc(t.token)}" required placeholder="Message likhein..." class="flex-1 px-4 py-2.5 rounded-xl border text-sm bg-white outline-none" /><button type="submit" class="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm">Send</button></form></div>
    </div>
  `;
}

window.sendChatMsg = async (e, tok) => {
  e.preventDefault(); const input = document.getElementById(`chat-input-${tok}`), text = input.value.trim(); if (!text) return; input.value = '';
  const res = await fetch(`/api/public/tickets/${encodeURIComponent(tok)}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  const data = await res.json();
  if (res.ok) { const box = document.getElementById(`chat-msgs-${tok}`); box.innerHTML = chatMessagesHtml(data.messages); box.dataset.count = data.messages.length; box.scrollTop = box.scrollHeight; }
};

loadWebsite();
