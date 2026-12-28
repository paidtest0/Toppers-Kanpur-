let token = localStorage.getItem('topper_admin_token') || '';
let adminData = { settings: {}, services: [], coaching: [], gallery: [], faqs: [], inquiries: [] };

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
    throw new Error('Session expire ho gaya, kripya fir se login karein');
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

function logout() {
  token = '';
  localStorage.removeItem('topper_admin_token');
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-section').forEach(el => el.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`).classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.dataset.tab === tabName) {
      btn.className = 'tab-btn px-3.5 py-2 rounded-lg whitespace-nowrap bg-white text-indigo-800';
    } else {
      btn.className = 'tab-btn px-3.5 py-2 rounded-lg whitespace-nowrap text-indigo-100 hover:bg-white/10';
    }
  });
}

async function initDashboard() {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('dashboard').classList.remove('hidden');
  await loadAllAdminData();
}

async function loadAllAdminData() {
  try {
    const [settings, services, coaching, gallery, faqs, inquiries] = await Promise.all([
      apiFetch('/api/admin/settings'),
      apiFetch('/api/admin/services'),
      apiFetch('/api/admin/coaching'),
      apiFetch('/api/admin/gallery'),
      apiFetch('/api/admin/faqs'),
      apiFetch('/api/admin/inquiries')
    ]);
    adminData = { settings: settings || {}, services, coaching, gallery, faqs, inquiries };
    fillSettingsForm();
    renderInquiries();
    renderServicesAdmin();
    renderCoachingAdmin();
    renderGalleryAdmin();
    renderFaqsAdmin();
  } catch (err) {
    showToast(err.message, true);
  }
}

// Image Upload Helper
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

// 1. INQUIRIES
function renderInquiries() {
  const box = document.getElementById('inquiries-list');
  if (!adminData.inquiries.length) {
    box.innerHTML = `<p class="text-slate-500 text-sm">Abhi koi inquiry nahi aayi hai.</p>`;
    return;
  }
  box.innerHTML = adminData.inquiries.map(inq => `
    <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
      <div class="flex justify-between items-start">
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
  } catch (err) {
    showToast(err.message, true);
  }
};

// 2. SETTINGS
function fillSettingsForm() {
  const s = adminData.settings;
  const fields = ['brandName', 'tagline', 'logoUrl', 'heroTitle', 'heroSubtitle', 'ownerName', 'ownerRole', 'ownerExperience', 'ownerPhotoUrl', 'ownerBio', 'phone', 'whatsapp', 'email', 'supportHours', 'address', 'googleMapEmbedUrl'];
  fields.forEach(f => {
    const el = document.getElementById(`set-${f}`);
    if (el) el.value = s[f] || '';
  });
  const soc = s.socialLinks || {};
  ['instagram', 'facebook', 'youtube', 'telegram'].forEach(k => {
    document.getElementById(`set-${k}`).value = soc[k] || '';
  });
  if (s.logoUrl) { document.getElementById('preview-logo').src = s.logoUrl; document.getElementById('preview-logo').classList.remove('hidden'); }
  if (s.ownerPhotoUrl) { document.getElementById('preview-owner').src = s.ownerPhotoUrl; document.getElementById('preview-owner').classList.remove('hidden'); }
}

document.getElementById('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    brandName: document.getElementById('set-brandName').value,
    tagline: document.getElementById('set-tagline').value,
    logoUrl: document.getElementById('set-logoUrl').value,
    heroTitle: document.getElementById('set-heroTitle').value,
    heroSubtitle: document.getElementById('set-heroSubtitle').value,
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
    }
  };
  try {
    await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
    showToast('✅ Settings save ho gayi!');
    loadAllAdminData();
  } catch (err) {
    showToast(err.message, true);
  }
});

// 3. SERVICES
function renderServicesAdmin() {
  document.getElementById('services-admin-list').innerHTML = adminData.services.map(s => `
    <div class="bg-white p-4 rounded-2xl border border-slate-200 flex gap-3 items-start">
      <img src="${esc(s.imageUrl || 'https://via.placeholder.com/80')}" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200" />
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <h4 class="font-bold text-slate-900 truncate">${esc(s.name)}</h4>
          <span class="text-[10px] px-2 py-0.5 rounded-full ${s.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">${s.isActive ? 'Active' : 'Hidden'}</span>
        </div>
        <p class="text-xs text-indigo-600 font-semibold">${esc(s.category)} • ${esc(s.priceText)}</p>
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
  document.getElementById('svc-category').value = s.category;
  document.getElementById('svc-priceText').value = s.priceText || '';
  document.getElementById('svc-timings').value = s.timings || '';
  document.getElementById('svc-address').value = s.address || '';
  document.getElementById('svc-order').value = s.order || 0;
  document.getElementById('svc-shortDesc').value = s.shortDesc || '';
  document.getElementById('svc-fullDesc').value = s.fullDesc || '';
  document.getElementById('svc-features').value = (s.features || []).join(', ');
  document.getElementById('svc-imageUrl').value = s.imageUrl || '';
  document.getElementById('svc-isActive').checked = s.isActive;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.resetServiceForm = function () {
  document.getElementById('service-form').reset();
  document.getElementById('svc-id').value = '';
  document.getElementById('svc-form-title').textContent = 'Add New TOPPER Service';
};

document.getElementById('service-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('svc-id').value;
  const payload = {
    name: document.getElementById('svc-name').value,
    category: document.getElementById('svc-category').value,
    priceText: document.getElementById('svc-priceText').value,
    timings: document.getElementById('svc-timings').value,
    address: document.getElementById('svc-address').value,
    order: Number(document.getElementById('svc-order').value) || 0,
    shortDesc: document.getElementById('svc-shortDesc').value,
    fullDesc: document.getElementById('svc-fullDesc').value,
    features: document.getElementById('svc-features').value.split(',').map(f => f.trim()).filter(Boolean),
    imageUrl: document.getElementById('svc-imageUrl').value,
    isActive: document.getElementById('svc-isActive').checked
  };
  try {
    await apiFetch(id ? `/api/admin/services/${id}` : '/api/admin/services', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    showToast('✅ Service saved!');
    resetServiceForm();
    loadAllAdminData();
  } catch (err) {
    showToast(err.message, true);
  }
});

// 4. COACHING GUIDE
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
    await apiFetch(id ? `/api/admin/coaching/${id}` : '/api/admin/coaching', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    showToast('✅ Coaching guide saved!');
    resetCoachingForm();
    loadAllAdminData();
  } catch (err) {
    showToast(err.message, true);
  }
});

// 5. GALLERY
function renderGalleryAdmin() {
  document.getElementById('gallery-admin-list').innerHTML = adminData.gallery.map(g => `
    <div class="bg-white rounded-xl border overflow-hidden shadow-sm">
      <img src="${esc(g.imageUrl)}" class="w-full h-32 object-cover" />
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
        imageUrl: document.getElementById('gal-imageUrl').value
      })
    });
    showToast('✅ Photo Gallery me add ho gayi!');
    e.target.reset();
    loadAllAdminData();
  } catch (err) {
    showToast(err.message, true);
  }
});

// 6. FAQs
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
  } catch (err) {
    showToast(err.message, true);
  }
});

// 7. SECURITY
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
    showToast('✅ Login details updated! Agli baar naye password se login karein.');
    e.target.reset();
  } catch (err) {
    showToast(err.message, true);
  }
});

// Generic Delete
window.deleteItem = async function (url) {
  if (!confirm('Kya aap sach me delete karna chahte hain?')) return;
  try {
    await apiFetch(url, { method: 'DELETE' });
    showToast('Deleted!');
    loadAllAdminData();
  } catch (err) {
    showToast(err.message, true);
  }
};

// Auto-login if token exists
if (token) initDashboard();
