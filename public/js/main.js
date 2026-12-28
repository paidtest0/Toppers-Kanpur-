let siteData = {
  settings: {},
  services: [],
  coaching: [],
  gallery: [],
  faqs: []
};

const esc = (str = '') => String(str)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const cleanPhone = (num = '') => String(num).replace(/\D/g, '');

// Mobile Menu Toggle
document.getElementById('mobile-menu-btn').addEventListener('click', () => {
  document.getElementById('mobile-menu').classList.toggle('hidden');
});
document.querySelectorAll('.mobile-link').forEach(link => {
  link.addEventListener('click', () => document.getElementById('mobile-menu').classList.add('hidden'));
});

document.getElementById('footer-year').textContent = new Date().getFullYear();

// Load Home Data
async function loadWebsite() {
  const loaderTimer = setTimeout(() => {
    const msg = document.getElementById('loader-msg');
    if (msg) msg.textContent = 'Free server start ho raha hai, bas 15-30 second wait karein...';
  }, 3500);

  try {
    const res = await fetch('/api/public/home');
    if (!res.ok) throw new Error('Network error');
    siteData = await res.json();
    renderSettings();
    renderServices('All');
    renderCoaching('All');
    renderGallery('All');
    renderFAQs();
    populateInquiryServices();
  } catch (err) {
    console.error(err);
    document.getElementById('loader-msg').innerHTML = 'Load karne me dikkat aayi. <button onclick="location.reload()" class="underline text-indigo-600 font-bold">Retry Karein</button>';
    return;
  } finally {
    clearTimeout(loaderTimer);
  }
  document.getElementById('loader').classList.add('hidden');
}

function renderSettings() {
  const s = siteData.settings || {};
  const waNum = cleanPhone(s.whatsapp || s.phone || '919876543210');
  const phoneStr = s.phone || '+91 9876543210';

  document.getElementById('page-title').textContent = `${s.brandName || 'TOPPER'} - Kanpur Student Hub`;
  document.getElementById('nav-brand').textContent = s.brandName || 'TOPPER';
  document.getElementById('footer-brand').textContent = s.brandName || 'TOPPER';
  document.getElementById('nav-tagline').textContent = s.tagline || 'Kanpur Student Hub';

  if (s.logoUrl) {
    document.getElementById('nav-logo-box').innerHTML = `<img src="${esc(s.logoUrl)}" alt="Logo" class="w-full h-full object-cover rounded-xl" />`;
    document.getElementById('nav-logo-box').classList.remove('bg-indigo-600');
  }

  document.getElementById('hero-title').textContent = s.heroTitle || 'Welcome to TOPPER Kanpur';
  document.getElementById('hero-subtitle').textContent = s.heroSubtitle || '';

  // Owner Profile
  document.getElementById('owner-name').textContent = s.ownerName || 'Founder - TOPPER';
  document.getElementById('owner-role').textContent = s.ownerRole || '';
  document.getElementById('owner-exp').textContent = s.ownerExperience || '';
  document.getElementById('owner-bio').textContent = s.ownerBio || '';
  if (s.ownerPhotoUrl) {
    document.getElementById('owner-photo-box').innerHTML = `<img src="${esc(s.ownerPhotoUrl)}" alt="Owner" class="w-full h-full object-cover" />`;
  }

  // Contact & Links
  document.getElementById('contact-address').textContent = s.address || 'Kakadeo, Kanpur';
  document.getElementById('contact-phone').textContent = `${phoneStr} (WhatsApp: +${waNum})`;
  document.getElementById('contact-email').textContent = s.email || '';
  document.getElementById('contact-hours').textContent = s.supportHours ? `Support Hours: ${s.supportHours}` : '';
  document.getElementById('google-map').src = s.googleMapEmbedUrl || 'https://www.google.com/maps?q=Kakadeo+Kanpur&output=embed';

  const waUrl = `https://wa.me/${waNum}?text=${encodeURIComponent('Hello TOPPER Kanpur, mujhe jankari chahiye.')}`;
  ['nav-call-btn', 'owner-call-btn', 'float-call'].forEach(id => {
    document.getElementById(id).href = `tel:${phoneStr.replace(/\s+/g, '')}`;
  });
  ['owner-wa-btn', 'float-wa'].forEach(id => {
    document.getElementById(id).href = waUrl;
  });

  // Social Links
  const socials = s.socialLinks || {};
  const socialMap = [
    { key: 'instagram', icon: 'fa-instagram', color: 'bg-pink-600' },
    { key: 'facebook', icon: 'fa-facebook-f', color: 'bg-blue-600' },
    { key: 'youtube', icon: 'fa-youtube', color: 'bg-red-600' },
    { key: 'telegram', icon: 'fa-telegram', color: 'bg-sky-500' }
  ];
  document.getElementById('social-links').innerHTML = socialMap
    .filter(item => socials[item.key])
    .map(item => `
      <a href="${esc(socials[item.key])}" target="_blank" class="w-10 h-10 rounded-xl ${item.color} text-white flex items-center justify-center hover:opacity-90 transition">
        <i class="fa-brands ${item.icon} text-lg"></i>
      </a>
    `).join('');
}

function renderServices(category) {
  const grid = document.getElementById('services-grid');
  const list = (siteData.services || []).filter(s => category === 'All' || s.category === category);

  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-8">Is category me abhi koi service add nahi hai.</p>`;
    return;
  }

  grid.innerHTML = list.map(s => `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col">
      <div class="relative h-48 bg-slate-200">
        <img src="${esc(s.imageUrl || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80')}" alt="${esc(s.name)}" class="w-full h-full object-cover" />
        <span class="absolute top-3 left-3 bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow">${esc(s.category)}</span>
        ${s.priceText ? `<span class="absolute bottom-3 right-3 bg-slate-900/85 text-amber-300 text-xs font-bold px-3 py-1 rounded-lg">${esc(s.priceText)}</span>` : ''}
      </div>
      <div class="p-5 flex-1 flex flex-col">
        <h3 class="text-xl font-extrabold text-slate-900">${esc(s.name)}</h3>
        <p class="text-slate-600 text-sm mt-2 line-clamp-2">${esc(s.shortDesc)}</p>
        ${s.address ? `<p class="text-xs text-slate-500 mt-3"><i class="fa-solid fa-location-dot text-indigo-500 mr-1"></i> ${esc(s.address)}</p>` : ''}
        <div class="mt-3 flex flex-wrap gap-1.5">
          ${(s.features || []).slice(0, 3).map(f => `<span class="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium">${esc(f)}</span>`).join('')}
        </div>
        <div class="mt-auto pt-4 flex gap-2">
          <button onclick="openServiceModal('${s._id}')" class="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2 rounded-xl text-xs transition">Details Dekhein</button>
          <button onclick="inquireFor('${esc(s.name)}')" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-xs transition">Book / Inquiry</button>
        </div>
      </div>
    </div>
  `).join('');
}

document.querySelectorAll('.service-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.service-filter-btn').forEach(b => {
      b.classList.remove('bg-indigo-600', 'text-white', 'shadow');
      b.classList.add('bg-white', 'text-slate-700', 'border', 'border-slate-200');
    });
    btn.classList.add('bg-indigo-600', 'text-white', 'shadow');
    btn.classList.remove('bg-white', 'text-slate-700', 'border', 'border-slate-200');
    renderServices(btn.dataset.cat);
  });
});

function renderCoaching(examType) {
  const grid = document.getElementById('coaching-grid');
  const list = (siteData.coaching || []).filter(c => examType === 'All' || c.examType === examType);

  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-8">Abhi koi coaching guide available nahi hai.</p>`;
    return;
  }

  grid.innerHTML = list.map(c => `
    <div class="bg-white rounded-2xl border border-indigo-100 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col sm:flex-row">
      <div class="sm:w-2/5 h-48 sm:h-auto bg-slate-200 shrink-0">
        <img src="${esc(c.imageUrl || 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80')}" alt="${esc(c.instituteName)}" class="w-full h-full object-cover" />
      </div>
      <div class="p-5 flex-1 flex flex-col">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">${esc(c.examType)}</span>
          <span class="text-xs text-slate-500"><i class="fa-solid fa-location-dot mr-1"></i>${esc(c.area)}</span>
        </div>
        <h3 class="text-lg font-extrabold text-slate-900 mt-2">${esc(c.instituteName)}</h3>
        ${c.feeRange ? `<p class="text-xs font-bold text-emerald-700 mt-1">Fee: ${esc(c.feeRange)}</p>` : ''}
        ${c.batchInfo ? `<p class="text-xs text-slate-500 mt-0.5">Batches: ${esc(c.batchInfo)}</p>` : ''}
        <p class="text-sm text-slate-600 mt-2 line-clamp-3">${esc(c.admissionGuide)}</p>
        ${c.specialOffer ? `<p class="mt-2 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1.5 rounded-lg font-semibold">🎁 ${esc(c.specialOffer)}</p>` : ''}
        <button onclick="inquireFor('${esc(c.instituteName)} (${esc(c.examType)})')" class="mt-auto pt-3 w-full">
          <span class="block w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-xs transition mt-3">Free Admission Guidance Lein</span>
        </button>
      </div>
    </div>
  `).join('');
}

document.querySelectorAll('.coaching-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.coaching-filter-btn').forEach(b => {
      b.classList.remove('bg-indigo-600', 'text-white', 'shadow');
      b.classList.add('bg-white', 'text-slate-700', 'border', 'border-slate-200');
    });
    btn.classList.add('bg-indigo-600', 'text-white', 'shadow');
    btn.classList.remove('bg-white', 'text-slate-700', 'border', 'border-slate-200');
    renderCoaching(btn.dataset.exam);
  });
});

function renderGallery(activeCat) {
  const items = siteData.gallery || [];
  const categories = ['All', ...new Set(items.map(i => i.category).filter(Boolean))];

  document.getElementById('gallery-filters').innerHTML = categories.map(cat => `
    <button onclick="renderGallery('${esc(cat)}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold transition ${cat === activeCat ? 'bg-indigo-600 text-white shadow' : 'bg-white text-slate-700 border border-slate-200'}">
      ${esc(cat)}
    </button>
  `).join('');

  const filtered = activeCat === 'All' ? items : items.filter(i => i.category === activeCat);
  const grid = document.getElementById('gallery-grid');

  if (!filtered.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-6 text-sm">Gallery me abhi photos upload nahi hui hain. Admin Panel se photos add karein!</p>`;
    return;
  }

  grid.innerHTML = filtered.map(img => `
    <div onclick="openLightbox('${esc(img.imageUrl)}', '${esc(img.title)}')" class="group relative rounded-2xl overflow-hidden bg-slate-200 aspect-square cursor-pointer shadow-sm">
      <img src="${esc(img.imageUrl)}" alt="${esc(img.title)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
      <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3">
        <p class="text-white text-xs font-bold truncate">${esc(img.title)}</p>
        <p class="text-slate-300 text-[10px]">${esc(img.category)}</p>
      </div>
    </div>
  `).join('');
}

function renderFAQs() {
  const list = siteData.faqs || [];
  const box = document.getElementById('faq-list');
  if (!list.length) {
    box.innerHTML = `<p class="text-center text-slate-500">Koi FAQ available nahi hai.</p>`;
    return;
  }
  box.innerHTML = list.map((f, idx) => `
    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <button onclick="toggleFAQ(${idx})" class="w-full text-left p-4 sm:p-5 font-bold text-slate-900 flex items-center justify-between gap-4 hover:bg-slate-50">
        <span class="text-sm sm:text-base">${esc(f.question)}</span>
        <i id="faq-icon-${idx}" class="fa-solid fa-chevron-down text-indigo-600 transition-transform"></i>
      </button>
      <div id="faq-ans-${idx}" class="hidden px-4 sm:px-5 pb-4 text-sm text-slate-600 border-t border-slate-100 pt-3">
        ${esc(f.answer)}
      </div>
    </div>
  `).join('');
}

window.toggleFAQ = function (idx) {
  document.getElementById(`faq-ans-${idx}`).classList.toggle('hidden');
  document.getElementById(`faq-icon-${idx}`).classList.toggle('rotate-180');
};

function populateInquiryServices() {
  const select = document.getElementById('inq-service');
  const serviceNames = (siteData.services || []).map(s => s.name);
  const coachingNames = (siteData.coaching || []).map(c => `${c.instituteName} (${c.examType})`);
  const allOptions = ['General Inquiry', ...serviceNames, ...coachingNames, 'Other / Support'];
  select.innerHTML = allOptions.map(opt => `<option value="${esc(opt)}">${esc(opt)}</option>`).join('');
}

window.inquireFor = function (serviceName) {
  const select = document.getElementById('inq-service');
  if (![...select.options].some(o => o.value === serviceName)) {
    const opt = document.createElement('option');
    opt.value = serviceName;
    opt.textContent = serviceName;
    select.appendChild(opt);
  }
  select.value = serviceName;
  document.getElementById('detail-modal').classList.add('hidden');
  document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
};

window.openServiceModal = function (id) {
  const s = (siteData.services || []).find(item => item._id === id);
  if (!s) return;
  const waNum = cleanPhone(siteData.settings?.whatsapp || siteData.settings?.phone || '919876543210');

  document.getElementById('modal-img').src = s.imageUrl || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';
  document.getElementById('modal-cat').textContent = s.category;
  document.getElementById('modal-title').textContent = s.name;
  document.getElementById('modal-price').textContent = s.priceText || '';
  document.getElementById('modal-desc').textContent = s.fullDesc || s.shortDesc;

  document.getElementById('modal-meta').innerHTML = `
    ${s.address ? `<p><strong>Address:</strong> ${esc(s.address)}</p>` : ''}
    ${s.timings ? `<p><strong>Timings:</strong> ${esc(s.timings)}</p>` : ''}
  `;
  document.getElementById('modal-features').innerHTML = (s.features || []).map(f =>
    `<span class="text-xs bg-indigo-50 text-indigo-700 font-semibold px-2.5 py-1 rounded-lg">✓ ${esc(f)}</span>`
  ).join('');

  document.getElementById('modal-inquire-btn').onclick = () => inquireFor(s.name);
  document.getElementById('modal-wa-btn').href = `https://wa.me/${waNum}?text=${encodeURIComponent(`Hello TOPPER, mujhe ${s.name} ke baare me jankari chahiye.`)}`;
  document.getElementById('detail-modal').classList.remove('hidden');
};

document.getElementById('close-detail-modal').onclick = () => document.getElementById('detail-modal').classList.add('hidden');
window.openLightbox = function (url, title) {
  document.getElementById('lightbox-img').src = url;
  document.getElementById('lightbox-caption').textContent = title;
  document.getElementById('lightbox-modal').classList.remove('hidden');
};
document.getElementById('close-lightbox').onclick = () => document.getElementById('lightbox-modal').classList.add('hidden');

// Submit Inquiry / Support Form
document.getElementById('inquiry-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('inq-submit-btn');
  const feedback = document.getElementById('inq-feedback');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Bhej rahe hain...';

  const payload = {
    name: document.getElementById('inq-name').value.trim(),
    phone: document.getElementById('inq-phone').value.trim(),
    type: document.getElementById('inq-type').value,
    serviceInterested: document.getElementById('inq-service').value,
    message: document.getElementById('inq-message').value.trim()
  };

  try {
    const res = await fetch('/api/public/inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Error');
    feedback.className = 'p-3 rounded-xl text-sm font-semibold text-center bg-emerald-100 text-emerald-800';
    feedback.textContent = '✅ ' + data.message;
    feedback.classList.remove('hidden');
    e.target.reset();
  } catch (err) {
    feedback.className = 'p-3 rounded-xl text-sm font-semibold text-center bg-red-100 text-red-700';
    feedback.textContent = '❌ ' + err.message;
    feedback.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Request Submit Karein';
  }
});

loadWebsite();
