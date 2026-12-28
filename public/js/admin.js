let token = localStorage.getItem('topper_admin_token') || '';
let adminData = { settings: {}, services: [], coaching: [], posts: [], gallery: [], reviews: [], faqs: [], inquiries: [] };
let lastKnownInquiryCount = null;
let pollInterval = null;

const esc = (str = '') => String(str)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-bold text-white max-w-xs ${isError ? 'bg-red-600' : 'bg-emerald-600'}`;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3500);
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch (e) {}
}

window.enableBrowserNotif = async function () {
  if (!('Notification' in window)) return showToast('Aapka browser notification support nahi karta', true);
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    playBeep();
    showToast('✅ Browser alerts ON ho gaye!');
  } else {
    showToast('Permission deny ki gayi', true);
  }
};

async function apiFetch(url, options = {}) {
  const headers = options.headers || {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (res.status === 401) {
    logout();
    throw new Error('Session expire ho gaya, fir se login karein');
  }
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// Login
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('login-btn');
  btn.disabled = true;
  btn.textContent = 'Logging in...';
  try {
    const data = await apiFetch('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('login-email').value.trim(),
        password: document.getElementById('login-password').value
      })
    });
    token = data.token;
    localStorage.setItem('topper_admin_token', token);
    initDashboard();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Login Karein';
  }
});

window.logout = function () {
  token = '';
  if (pollInterval) clearInterval(pollInterval);
  localStorage.removeItem('topper_admin_token');
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
};

window.switchTab = function (tabName) {
  document.querySelectorAll('.tab-section').forEach(el => el.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`).classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.dataset.tab === tabName) {
      btn.className = 'tab-btn px-3.5 py-2 rounded-lg whitespace-nowrap bg-white text-indigo-800';
    } else {
      btn.className = 'tab-btn px-3.5 py-2 rounded-lg whitespace-nowrap text-indigo-100 hover:bg-white/10';
    }
  });
};

async function initDashboard() {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('dashboard').classList.remove('hidden');
  await loadAllAdminData();

  if (pollInterval) clearInterval(pollInterval);
  pollInterval = setInterval(async () => {
    if (!token) return;
    try {
      const inquiries = await apiFetch('/api/admin/inquiries');
      if (lastKnownInquiryCount !== null && inquiries.length > lastKnownInquiryCount) {
        const newest = inquiries[0];
        playBeep();
        showToast(`🔔 Nayi Inquiry: ${newest.name} (${newest.serviceInterested})`);
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(`New TOPPER Inquiry: ${newest.name}`, { body: `${newest.serviceInterested} • ${newest.phone}` });
        }
      }
      adminData.inquiries = inquiries;
      lastKnownInquiryCount = inquiries.length;
      renderInquiries();
    } catch (e) {}
  }, 20000);
}

window.loadAllAdminData = async function () {
  try {
    const [settings, services, coaching, posts, gallery, reviews, faqs, inquiries] = await Promise.all([
      apiFetch('/api/admin/settings'),
      apiFetch('/api/admin/services'),
      apiFetch('/api/admin/coaching'),
      apiFetch('/api/admin/posts'),
      apiFetch('/api/admin/gallery'),
      apiFetch('/api/admin/reviews'),
      apiFetch('/api/admin/faqs'),
      apiFetch('/api/admin/inquiries')
    ]);
    adminData = { settings: settings || {}, services, coaching, posts, gallery, reviews, faqs, inquiries };
    lastKnownInquiryCount = inquiries.length;
    fillSettingsForm();
    renderInquiries();
    renderServicesAdmin();
    renderCoachingAdmin();
    renderPostsAdmin();
    renderGalleryAdmin();
    renderReviewsAdmin();
    renderFaqsAdmin();
  } catch (err) {
    showToast(err.message, true);
  }
};

// Image Upload Helpers
window.uploadImageToInput = async function (fileInput, targetInputId, previewId = null) {
  const file = fileInput.files[0];
  if (!file) return;
  showToast('Photo upload ho rahi hai...');
  const formData = new FormData();
  formData.append('image', file);
  try {
    const data = await apiFetch('/api/admin/upload', { method: 'POST', body: formData });
    document.getElementById(targetInputId).value = data.url;
    if (previewId) {
      const img = document.getElementById(previewId);
      img.src = data.url;
      img.classList.remove('hidden');
    }
    showToast('✅ Photo upload ho gayi!');
  } catch (err) {
    showToast('Upload error: ' + err.message, true);
  }
};

window.appendUploadedUrl = async function (fileInput, textareaId) {
  const file = fileInput.files[0];
  if (!file) return;
  showToast('Extra photo upload ho rahi hai...');
  const formData = new FormData();
  formData.append('image', file);
  try {
    const data = await apiFetch('/api/admin/upload', { method: 'POST', body: formData });
    const ta = document.getElementById(textareaId);
    ta.value = ta.value.trim() ? `${ta.value.trim()}\n${data.url}` : data.url;
    showToast('✅ Extra photo add ho gayi!');
  } catch (err) {
    showToast('Upload error: ' + err.message, true);
  }
};

window.testPhoneNotification = async function () {
  try {
    const res = await apiFetch('/api/admin/test-notification', { method: 'POST' });
    showToast('✅ ' + res.message);
  } catch (err) {
    showToast(err.message, true);
  }
};

// 1. INQUIRIES
function renderInquiries() {
  const pendingCount = adminData.inquiries.filter(i => i.status === 'Pending').length;
  const badge = document.getElementById('pending-badge');
  badge.textContent = pendingCount;
  badge.classList.toggle('hidden', pendingCount === 0);

  const box = document.getElementById('inquiries-list');
  if (!adminData.inquiries.length) {
    box.innerHTML = `<p class="text-slate-500 text-sm">Abhi koi inquiry nahi aayi hai.</p>`;
    return;
  }
  box.innerHTML = adminData.inquiries.map(inq => `
    <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
      <div class="flex justify-between items-start gap-2">
        <div>
          <h4 class="font-extrabold text-slate-900">${esc(inq.name)}</h4>
          <p class="text-xs font-bold text-indigo-600">${esc(inq.serviceInterested)} • ${esc(inq.type)}</p>
        </div>
        <select onchange="updateInquiryStatus('${inq._id}', this.value)" class="text-xs font-bold p-1.5 rounded-lg border bg-slate-50">
          <option value="Pending" ${inq.status === 'Pending' ? 'selected' : ''}>🟡 Pending</option>
          <option value="Contacted" ${inq.status === 'Contacted' ? 'selected' : ''}>🔵 Contacted</option>
          <option value="Resolved" ${inq.status === 'Resolved' ? 'selected' : ''}>🟢 Resolved</option>
        </select>
      </div>
      <p class="text-sm text-slate-600">${esc(inq.message || 'No message')}</p>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
        <span class="text-slate-400">${new Date(inq.createdAt).toLocaleString()}</span>
        <div class="flex gap-2">
          <a href="tel:${esc(inq.phone)}" class="bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-bold"><i class="fa-solid fa-phone mr-1"></i>Call</a>
          <a href="https://wa.me/91${esc(inq.phone.replace(/\D/g, '').slice(-10))}" target="_blank" class="bg-emerald-500 text-white px-3 py-1.5 rounded-lg font-bold"><i class="fa-brands fa-whatsapp mr-1"></i>WA</a>
          <button onclick="deleteItem('/api/admin/inquiries/${inq._id}')" class="bg-red-100 text-red-600 px-2.5 py-1.5 rounded-lg font-bold"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    </div>
  `).join('');
}

window.updateInquiryStatus = async function (id, status) {
  try {
    await apiFetch(`/api/admin/inquiries/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
    showToast('Status updated!');
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
};

// 2. SETTINGS
function fillSettingsForm() {
  const s = adminData.settings || {};
  const fields = ['brandName', 'tagline', 'noticeBanner', 'logoUrl', 'heroTitle', 'heroSubtitle', 'ownerName', 'ownerRole', 'ownerExperience', 'ownerPhotoUrl', 'ownerBio', 'aboutVideoUrl', 'phone', 'whatsapp', 'email', 'supportHours', 'address', 'googleMapEmbedUrl'];
  fields.forEach(f => {
    const el = document.getElementById(`set-${f}`);
    if (el) el.value = s[f] || '';
  });

  const st = s.stats || {};
  document.getElementById('set-stat-students').value = st.studentsGuided || '1500+';
  document.getElementById('set-stat-facilities').value = st.facilitiesCount || '5+ Hubs';
  document.getElementById('set-stat-exp').value = st.yearsExperience || '5+ Years';
  document.getElementById('set-stat-support').value = st.supportLabel || '24x7 Help';

  const soc = s.socialLinks || {};
  ['instagram', 'facebook', 'youtube', 'telegram'].forEach(k => {
    document.getElementById(`set-${k}`).value = soc[k] || '';
  });

  const notif = s.notifications || {};
  document.getElementById('set-enableNotifications').checked = notif.enableNotifications !== false;
  document.getElementById('set-ntfyTopic').value = notif.ntfyTopic || '';
  document.getElementById('set-telegramBotToken').value = notif.telegramBotToken || '';
  document.getElementById('set-telegramChatId').value = notif.telegramChatId || '';

  if (s.logoUrl) { document.getElementById('preview-logo').src = s.logoUrl; document.getElementById('preview-logo').classList.remove('hidden'); }
  if (s.ownerPhotoUrl) { document.getElementById('preview-owner').src = s.ownerPhotoUrl; document.getElementById('preview-owner').classList.remove('hidden'); }
}

document.getElementById('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    brandName: document.getElementById('set-brandName').value,
    tagline: document.getElementById('set-tagline').value,
    noticeBanner: document.getElementById('set-noticeBanner').value,
    logoUrl: document.getElementById('set-logoUrl').value,
    heroTitle: document.getElementById('set-heroTitle').value,
    heroSubtitle: document.getElementById('set-heroSubtitle').value,
    aboutVideoUrl: document.getElementById('set-aboutVideoUrl').value,
    stats: {
      studentsGuided: document.getElementById('set-stat-students').value,
      facilitiesCount: document.getElementById('set-stat-facilities').value,
      yearsExperience: document.getElementById('set-stat-exp').value,
      supportLabel: document.getElementById('set-stat-support').value
    },
    ownerName: document.getElementById('set-ownerName').value,
    ownerRole: document.getElementById('set-ownerRole').value,
    ownerExperience: document.getElementById('set-ownerExperience').value,
    ownerPhotoUrl: document.getElementById('set-ownerPhotoUrl').value,
    ownerBio: document.getElementById('set-ownerBio').value,
    phone: document.getElementById('set-phone').value,
    whatsapp: document.getElementById('set-whatsapp').value,
    email: document.getElementById('set-email').value,
    supportHours: document.getElementById('set-supportHours').value,
    address: document.getElementById('set-address').value,
    googleMapEmbedUrl: document.getElementById('set-googleMapEmbedUrl').value,
    socialLinks: {
      instagram: document.getElementById('set-instagram').value,
      facebook: document.getElementById('set-facebook').value,
      youtube: document.getElementById('set-youtube').value,
      telegram: document.getElementById('set-telegram').value
    },
    notifications: {
      enableNotifications: document.getElementById('set-enableNotifications').checked,
      ntfyTopic: document.getElementById('set-ntfyTopic').value.trim(),
      telegramBotToken: document.getElementById('set-telegramBotToken').value.trim(),
      telegramChatId: document.getElementById('set-telegramChatId').value.trim()
    }
  };
  try {
    await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
    showToast('✅ Settings save ho gayi!');
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 3. SERVICES
function renderServicesAdmin() {
  document.getElementById('services-admin-list').innerHTML = adminData.services.map(s => `
    <div class="bg-white p-4 rounded-2xl border border-slate-200 flex gap-3 items-start">
      <img src="${esc(s.imageUrl || '')}" onerror="this.style.display='none'" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200" />
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <h4 class="font-bold text-slate-900 truncate">${esc(s.name)}</h4>
          <span class="text-[10px] px-2 py-0.5 rounded-full ${s.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">${s.isActive ? 'Active' : 'Hidden'}</span>
        </div>
        <p class="text-xs text-indigo-600 font-semibold">${esc(s.category)} • /${esc(s.slug || '')} • ${esc(s.priceText)}</p>
        <div class="mt-2 flex gap-2">
          <button onclick="editService('${s._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button>
          <button onclick="deleteItem('/api/admin/services/${s._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button>
        </div>
      </div>
    </div>
  `).join('');
}

window.editService = function (id) {
  const s = adminData.services.find(item => item._id === id);
  if (!s) return;
  document.getElementById('svc-form-title').textContent = 'Edit Service: ' + s.name;
  document.getElementById('svc-id').value = s._id;
  document.getElementById('svc-name').value = s.name;
  document.getElementById('svc-slug').value = s.slug || '';
  document.getElementById('svc-badge').value = s.badge || '';
  document.getElementById('svc-category').value = s.category;
  document.getElementById('svc-priceText').value = s.priceText || '';
  document.getElementById('svc-timings').value = s.timings || '';
  document.getElementById('svc-address').value = s.address || '';
  document.getElementById('svc-order').value = s.order || 0;
  document.getElementById('svc-shortDesc').value = s.shortDesc || '';
  document.getElementById('svc-fullDesc').value = s.fullDesc || '';
  document.getElementById('svc-features').value = (s.features || []).join(', ');
  document.getElementById('svc-imageUrl').value = s.imageUrl || '';
  document.getElementById('svc-galleryImages').value = (s.galleryImages || []).join('\n');
  document.getElementById('svc-isActive').checked = s.isActive;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.resetServiceForm = function () {
  document.getElementById('service-form').reset();
  document.getElementById('svc-id').value = '';
  document.getElementById('svc-form-title').textContent = 'Add / Edit TOPPER Service';
};

document.getElementById('service-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('svc-id').value;
  const payload = {
    name: document.getElementById('svc-name').value,
    slug: document.getElementById('svc-slug').value.trim(),
    badge: document.getElementById('svc-badge').value.trim(),
    category: document.getElementById('svc-category').value,
    priceText: document.getElementById('svc-priceText').value,
    timings: document.getElementById('svc-timings').value,
    address: document.getElementById('svc-address').value,
    order: Number(document.getElementById('svc-order').value) || 0,
    shortDesc: document.getElementById('svc-shortDesc').value,
    fullDesc: document.getElementById('svc-fullDesc').value,
    features: document.getElementById('svc-features').value.split(',').map(f => f.trim()).filter(Boolean),
    imageUrl: document.getElementById('svc-imageUrl').value,
    galleryImages: document.getElementById('svc-galleryImages').value.split(/[\n,]+/).map(u => u.trim()).filter(Boolean),
    isActive: document.getElementById('svc-isActive').checked
  };
  try {
    await apiFetch(id ? `/api/admin/services/${id}` : '/api/admin/services', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    showToast('✅ Service saved!');
    resetServiceForm();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 4. COACHING
function renderCoachingAdmin() {
  document.getElementById('coaching-admin-list').innerHTML = adminData.coaching.map(c => `
    <div class="bg-white p-4 rounded-2xl border border-slate-200 space-y-1">
      <div class="flex justify-between">
        <h4 class="font-bold text-slate-900">${esc(c.instituteName)}</h4>
        <span class="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">${esc(c.examType)}</span>
      </div>
      <p class="text-xs text-slate-500">${esc(c.area)} • ${esc(c.feeRange)}</p>
      <div class="pt-2 flex gap-2">
        <button onclick="editCoaching('${c._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button>
        <button onclick="deleteItem('/api/admin/coaching/${c._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button>
      </div>
    </div>
  `).join('');
}

window.editCoaching = function (id) {
  const c = adminData.coaching.find(item => item._id === id);
  if (!c) return;
  document.getElementById('coach-id').value = c._id;
  document.getElementById('coach-name').value = c.instituteName;
  document.getElementById('coach-exam').value = c.examType;
  document.getElementById('coach-area').value = c.area;
  document.getElementById('coach-fee').value = c.feeRange || '';
  document.getElementById('coach-batch').value = c.batchInfo || '';
  document.getElementById('coach-guide').value = c.admissionGuide || '';
  document.getElementById('coach-offer').value = c.specialOffer || '';
  document.getElementById('coach-imageUrl').value = c.imageUrl || '';
  document.getElementById('coach-isActive').checked = c.isActive;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.resetCoachingForm = function () {
  document.getElementById('coaching-form').reset();
  document.getElementById('coach-id').value = '';
};

document.getElementById('coaching-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('coach-id').value;
  const payload = {
    instituteName: document.getElementById('coach-name').value,
    examType: document.getElementById('coach-exam').value,
    area: document.getElementById('coach-area').value,
    feeRange: document.getElementById('coach-fee').value,
    batchInfo: document.getElementById('coach-batch').value,
    admissionGuide: document.getElementById('coach-guide').value,
    specialOffer: document.getElementById('coach-offer').value,
    imageUrl: document.getElementById('coach-imageUrl').value,
    isActive: document.getElementById('coach-isActive').checked
  };
  try {
    await apiFetch(id ? `/api/admin/coaching/${id}` : '/api/admin/coaching', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    showToast('✅ Coaching guide saved!');
    resetCoachingForm();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 5. POSTS (SOCIAL FEED)
function renderPostsAdmin() {
  document.getElementById('posts-admin-list').innerHTML = adminData.posts.map(p => `
    <div class="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
      <div class="flex justify-between items-start">
        <h4 class="font-bold text-slate-900">${esc(p.title)}</h4>
        <span class="text-[10px] bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-bold">${esc(p.tag)}</span>
      </div>
      <p class="text-xs text-slate-600 line-clamp-2">${esc(p.content)}</p>
      <div class="flex justify-between items-center pt-1">
        <span class="text-xs text-rose-600 font-bold">❤️ ${p.likes || 0} Likes</span>
        <div class="flex gap-2">
          <button onclick="editPost('${p._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button>
          <button onclick="deleteItem('/api/admin/posts/${p._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button>
        </div>
      </div>
    </div>
  `).join('');
}

window.editPost = function (id) {
  const p = adminData.posts.find(item => item._id === id);
  if (!p) return;
  document.getElementById('post-id').value = p._id;
  document.getElementById('post-title').value = p.title;
  document.getElementById('post-tag').value = p.tag || 'Update';
  document.getElementById('post-content').value = p.content;
  document.getElementById('post-mediaUrl').value = p.mediaUrl || '';
  document.getElementById('post-isActive').checked = p.isActive;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.resetPostForm = function () {
  document.getElementById('post-form').reset();
  document.getElementById('post-id').value = '';
};

document.getElementById('post-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('post-id').value;
  const payload = {
    title: document.getElementById('post-title').value,
    tag: document.getElementById('post-tag').value,
    content: document.getElementById('post-content').value,
    mediaUrl: document.getElementById('post-mediaUrl').value,
    isActive: document.getElementById('post-isActive').checked
  };
  try {
    await apiFetch(id ? `/api/admin/posts/${id}` : '/api/admin/posts', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    showToast('✅ Update publish ho gaya!');
    resetPostForm();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 6. GALLERY
function renderGalleryAdmin() {
  document.getElementById('gallery-admin-list').innerHTML = adminData.gallery.map(g => `
    <div class="bg-white rounded-xl border overflow-hidden shadow-sm">
      <img src="${esc(g.imageUrl)}" onerror="this.style.display='none'" class="w-full h-32 object-cover bg-slate-100" />
      <div class="p-2 flex items-center justify-between gap-1">
        <div class="min-w-0">
          <p class="text-xs font-bold truncate">${esc(g.title)}</p>
          <p class="text-[10px] text-slate-500">${esc(g.category)}</p>
        </div>
        <button onclick="deleteItem('/api/admin/gallery/${g._id}')" class="text-red-600 text-xs px-2 py-1"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>
  `).join('');
}

document.getElementById('gallery-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/api/admin/gallery', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('gal-title').value,
        category: document.getElementById('gal-category').value,
        description: document.getElementById('gal-description').value,
        imageUrl: document.getElementById('gal-imageUrl').value
      })
    });
    showToast('✅ Photo Gallery me add ho gayi!');
    e.target.reset();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 7. REVIEWS
function renderReviewsAdmin() {
  document.getElementById('reviews-admin-list').innerHTML = adminData.reviews.map(r => `
    <div class="bg-white p-4 rounded-2xl border space-y-1">
      <div class="flex justify-between">
        <h4 class="font-bold text-sm">${esc(r.studentName)} <span class="text-amber-500">${'★'.repeat(r.rating || 5)}</span></h4>
        <span class="text-[10px] text-slate-500">${esc(r.tag)}</span>
      </div>
      <p class="text-xs text-slate-600">"${esc(r.comment)}"</p>
      <div class="pt-2 flex gap-2">
        <button onclick="editReview('${r._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button>
        <button onclick="deleteItem('/api/admin/reviews/${r._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button>
      </div>
    </div>
  `).join('');
}

window.editReview = function (id) {
  const r = adminData.reviews.find(item => item._id === id);
  if (!r) return;
  document.getElementById('rev-id').value = r._id;
  document.getElementById('rev-name').value = r.studentName;
  document.getElementById('rev-tag').value = r.tag || '';
  document.getElementById('rev-rating').value = r.rating || 5;
  document.getElementById('rev-comment').value = r.comment;
  document.getElementById('rev-photoUrl').value = r.photoUrl || '';
  document.getElementById('rev-isActive').checked = r.isActive;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.resetReviewForm = function () {
  document.getElementById('review-form').reset();
  document.getElementById('rev-id').value = '';
};

document.getElementById('review-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('rev-id').value;
  const payload = {
    studentName: document.getElementById('rev-name').value,
    tag: document.getElementById('rev-tag').value,
    rating: Number(document.getElementById('rev-rating').value) || 5,
    comment: document.getElementById('rev-comment').value,
    photoUrl: document.getElementById('rev-photoUrl').value,
    isActive: document.getElementById('rev-isActive').checked
  };
  try {
    await apiFetch(id ? `/api/admin/reviews/${id}` : '/api/admin/reviews', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    showToast('✅ Review saved!');
    resetReviewForm();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 8. FAQS
function renderFaqsAdmin() {
  document.getElementById('faqs-admin-list').innerHTML = adminData.faqs.map(f => `
    <div class="bg-white p-4 rounded-xl border flex justify-between items-start gap-3">
      <div>
        <h4 class="font-bold text-sm">${esc(f.question)}</h4>
        <p class="text-xs text-slate-600 mt-1">${esc(f.answer)}</p>
      </div>
      <div class="flex gap-1.5 shrink-0">
        <button onclick="editFaq('${f._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg font-bold">Edit</button>
        <button onclick="deleteItem('/api/admin/faqs/${f._id}')" class="text-xs bg-red-50 text-red-600 px-2.5 py-1 rounded-lg font-bold">Delete</button>
      </div>
    </div>
  `).join('');
}

window.editFaq = function (id) {
  const f = adminData.faqs.find(item => item._id === id);
  if (!f) return;
  document.getElementById('faq-id').value = f._id;
  document.getElementById('faq-question').value = f.question;
  document.getElementById('faq-answer').value = f.answer;
  document.getElementById('faq-order').value = f.order || 0;
};

window.resetFaqForm = function () {
  document.getElementById('faq-form').reset();
  document.getElementById('faq-id').value = '';
};

document.getElementById('faq-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('faq-id').value;
  try {
    await apiFetch(id ? `/api/admin/faqs/${id}` : '/api/admin/faqs', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({
        question: document.getElementById('faq-question').value,
        answer: document.getElementById('faq-answer').value,
        order: Number(document.getElementById('faq-order').value) || 0
      })
    });
    showToast('✅ FAQ saved!');
    resetFaqForm();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 9. SECURITY
document.getElementById('security-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({
        newEmail: document.getElementById('sec-email').value.trim(),
        newPassword: document.getElementById('sec-password').value
      })
    });
    showToast('✅ Login details updated!');
    e.target.reset();
  } catch (err) { showToast(err.message, true); }
});

window.deleteItem = async function (url) {
  if (!confirm('Delete karna chahte hain?')) return;
  try {
    await apiFetch(url, { method: 'DELETE' });
    showToast('Deleted!');
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
};

if (token) initDashboard();
