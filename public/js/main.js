let siteData = {
  settings: {},
  services: [],
  coaching: [],
  gallery: [],
  faqs: [],
  reviews: [],
  posts: []
};

let currentServiceCategory = 'All';
let currentGalleryList = [];
let currentLightboxIndex = 0;
let modalImages = [];
let modalImageIndex = 0;

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';

const esc = (str = '') => String(str)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const cleanPhone = (num = '') => String(num).replace(/\D/g, '');

function fixImg(url = '') {
  const val = String(url || '').trim();
  if (!val) return FALLBACK_IMG;
  const driveMatch = val.match(/\/d\/([a-zA-Z0-9_-]+)/) || val.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (val.includes('drive.google.com') && driveMatch && driveMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }
  if (val.includes('dropbox.com')) return val.replace('dl=0', 'raw=1');
  return val;
}

// Mobile menu toggle
document.getElementById('mobile-menu-btn').addEventListener('click', () => {
  document.getElementById('mobile-menu').classList.toggle('hidden');
});
document.getElementById('footer-year').textContent = new Date().getFullYear();

// Smart Clean URL Router
window.routeNav = function (e, path) {
  if (e) e.preventDefault();
  document.getElementById('mobile-menu').classList.add('hidden');
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
  handleRoute(path);
};

window.addEventListener('popstate', () => handleRoute(window.location.pathname));

function handleRoute(rawPath = '/') {
  const p = rawPath.toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!p) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  // Direct service slug match (e.g. /boys-hostel, /girls-hostel, /library, /restaurant, /bhojnalaya)
  const matchedService = (siteData.services || []).find(s =>
    (s.slug && s.slug.toLowerCase() === p) ||
    s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').includes(p)
  );
  if (matchedService) {
    document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' });
    openServiceModal(matchedService._id);
    return;
  }

  const routeMap = {
    services: 'services',
    hostel: 'services',
    hostels: 'services',
    coaching: 'coaching',
    neet: 'coaching',
    iit: 'coaching',
    updates: 'updates',
    feed: 'updates',
    about: 'owner',
    owner: 'owner',
    profile: 'owner',
    gallery: 'gallery',
    photos: 'gallery',
    reviews: 'reviews',
    faq: 'faq',
    contact: 'contact',
    address: 'contact',
    support: 'contact',
    help: 'contact'
  };

  if (p === 'support' || p === 'help') {
    const typeSel = document.getElementById('inq-type');
    if (typeSel) typeSel.value = 'Support';
  }

  const targetId = routeMap[p];
  if (targetId) {
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
  }
}

// Initial Data Load
async function loadWebsite() {
  const loaderTimer = setTimeout(() => {
    const msg = document.getElementById('loader-msg');
    if (msg) msg.textContent = 'Free server wake up ho raha hai, bas 15-30 second wait karein...';
  }, 3500);

  try {
    const res = await fetch('/api/public/home');
    if (!res.ok) throw new Error('Network error');
    siteData = await res.json();
    renderSettings();
    renderServices();
    renderCoaching('All');
    renderPosts();
    renderGallery('All');
    renderReviews();
    renderFAQs();
    populateInquiryServices();
    handleRoute(window.location.pathname);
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

  document.getElementById('page-title').textContent = `${s.brandName || 'TOPPER'} - Kanpur Complete Student Hub`;
  document.getElementById('nav-brand').textContent = s.brandName || 'TOPPER';
  document.getElementById('footer-brand').textContent = s.brandName || 'TOPPER';
  document.getElementById('nav-tagline').textContent = s.tagline || 'Kanpur Student Hub';

  if (s.noticeBanner) {
    document.getElementById('notice-text').textContent = s.noticeBanner;
    document.getElementById('notice-bar').classList.remove('hidden');
  } else {
    document.getElementById('notice-bar').classList.add('hidden');
  }

  if (s.logoUrl) {
    const logoSrc = fixImg(s.logoUrl);
    document.getElementById('nav-logo-box').innerHTML = `<img src="${esc(logoSrc)}" onerror="this.style.display='none'" alt="Logo" class="w-full h-full object-cover" />`;
    document.getElementById('nav-logo-box').classList.remove('bg-indigo-600');
  }

  document.getElementById('hero-title').textContent = s.heroTitle || 'Welcome to TOPPER Kanpur';
  document.getElementById('hero-subtitle').textContent = s.heroSubtitle || '';

  const st = s.stats || {};
  document.getElementById('stat-students').textContent = st.studentsGuided || '1500+';
  document.getElementById('stat-facilities').textContent = st.facilitiesCount || '5+ Hubs';
  document.getElementById('stat-exp').textContent = st.yearsExperience || '5+ Years';
  document.getElementById('stat-support').textContent = st.supportLabel || '24x7 Help';

  document.getElementById('owner-name').textContent = s.ownerName || 'Founder - TOPPER';
  document.getElementById('owner-role').textContent = s.ownerRole || '';
  document.getElementById('owner-exp').textContent = s.ownerExperience || '';
  document.getElementById('owner-bio').textContent = s.ownerBio || '';
  if (s.ownerPhotoUrl) {
    document.getElementById('owner-photo-box').innerHTML = `<img src="${esc(fixImg(s.ownerPhotoUrl))}" onerror="this.src='${FALLBACK_IMG}'" alt="Owner" class="w-full h-full object-cover" />`;
  }

  if (s.aboutVideoUrl) {
    document.getElementById('about-video-iframe').src = s.aboutVideoUrl;
    document.getElementById('video-tour-box').classList.remove('hidden');
  }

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

function renderServices() {
  const query = (document.getElementById('service-search')?.value || '').toLowerCase().trim();
  const grid = document.getElementById('services-grid');
  const list = (siteData.services || []).filter(s => {
    const matchCat = currentServiceCategory === 'All' || s.category === currentServiceCategory;
    const matchSearch = !query ||
      s.name.toLowerCase().includes(query) ||
      (s.shortDesc || '').toLowerCase().includes(query) ||
      (s.address || '').toLowerCase().includes(query) ||
      (s.features || []).some(f => f.toLowerCase().includes(query));
    return matchCat && matchSearch;
  });

  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-8">Koi matching service nahi mili.</p>`;
    return;
  }

  grid.innerHTML = list.map(s => `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col">
      <div class="relative h-48 bg-slate-200">
        <img src="${esc(fixImg(s.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${esc(s.name)}" class="w-full h-full object-cover" />
        <span class="absolute top-3 left-3 bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow">${esc(s.category)}</span>
        ${s.badge ? `<span class="absolute top-3 right-3 bg-amber-400 text-slate-900 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shadow">${esc(s.badge)}</span>` : ''}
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
          <button onclick="openServiceModal('${s._id}')" class="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 rounded-xl text-xs transition">Details Dekhein</button>
          <button onclick="inquireFor('${esc(s.name)}')" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-xs transition">Book / Inquiry</button>
        </div>
      </div>
    </div>
  `).join('');
}

document.getElementById('service-search')?.addEventListener('input', renderServices);
document.querySelectorAll('.service-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentServiceCategory = btn.dataset.cat;
    document.querySelectorAll('.service-filter-btn').forEach(b => {
      b.className = 'service-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap bg-white text-slate-700 border border-slate-200';
    });
    btn.className = 'service-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap bg-indigo-600 text-white shadow';
    renderServices();
  });
});

function renderCoaching(examType) {
  const grid = document.getElementById('coaching-grid');
  const list = (siteData.coaching || []).filter(c => examType === 'All' || c.examType === examType);
  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-8">Is exam category me abhi koi coaching guide nahi hai.</p>`;
    return;
  }
  grid.innerHTML = list.map(c => `
    <div class="bg-white rounded-2xl border border-indigo-100 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col sm:flex-row">
      <div class="sm:w-2/5 h-48 sm:h-auto bg-slate-200 shrink-0">
        <img src="${esc(fixImg(c.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${esc(c.instituteName)}" class="w-full h-full object-cover" />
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
          <span class="block w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-xs transition mt-3">Free Admission Guidance Lein</span>
        </button>
      </div>
    </div>
  `).join('');
}

document.querySelectorAll('.coaching-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.coaching-filter-btn').forEach(b => {
      b.className = 'coaching-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-white text-slate-700 border border-slate-200';
    });
    btn.className = 'coaching-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-indigo-600 text-white shadow';
    renderCoaching(btn.dataset.exam);
  });
});

// Social Updates Feed
function renderPosts() {
  const grid = document.getElementById('posts-grid');
  const list = siteData.posts || [];
  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-6 text-sm">Abhi koi update post nahi hai.</p>`;
    return;
  }
  grid.innerHTML = list.map(p => `
    <article class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      ${p.mediaUrl ? `<img src="${esc(fixImg(p.mediaUrl))}" onerror="this.style.display='none'" class="w-full h-44 object-cover bg-slate-100" />` : ''}
      <div class="p-5 flex-1 flex flex-col">
        <div class="flex items-center justify-between text-xs mb-2">
          <span class="bg-rose-100 text-rose-700 font-bold px-2.5 py-0.5 rounded-full">${esc(p.tag || 'Update')}</span>
          <span class="text-slate-400">${new Date(p.createdAt).toLocaleDateString()}</span>
        </div>
        <h3 class="font-extrabold text-slate-900 text-base">${esc(p.title)}</h3>
        <p class="text-sm text-slate-600 mt-2 leading-relaxed flex-1">${esc(p.content)}</p>
        <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <button onclick="likePost('${p._id}', this)" class="text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition">
            <i class="fa-solid fa-heart mr-1"></i> <span class="like-count">${p.likes || 0}</span> Likes
          </button>
          <button onclick="shareText('${esc(p.title)} - ${esc(p.content)}')" class="text-xs font-bold text-slate-600 hover:text-indigo-600">
            <i class="fa-solid fa-share-nodes mr-1"></i> Share
          </button>
        </div>
      </div>
    </article>
  `).join('');
}

window.likePost = async function (id, btn) {
  const liked = JSON.parse(localStorage.getItem('topper_liked_posts') || '[]');
  if (liked.includes(id)) return;
  try {
    const res = await fetch(`/api/public/posts/${id}/like`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      btn.querySelector('.like-count').textContent = data.likes;
      liked.push(id);
      localStorage.setItem('topper_liked_posts', JSON.stringify(liked));
    }
  } catch (e) {}
};

window.shareText = function (text) {
  const shareUrl = window.location.href;
  if (navigator.share) {
    navigator.share({ title: 'TOPPER Kanpur', text, url: shareUrl }).catch(() => {});
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + shareUrl)}`, '_blank');
  }
};

// Gallery + Slider Lightbox
window.renderGallery = function (activeCat) {
  const items = siteData.gallery || [];
  const categories = ['All', ...new Set(items.map(i => i.category).filter(Boolean))];
  document.getElementById('gallery-filters').innerHTML = categories.map(cat => `
    <button onclick="renderGallery('${esc(cat)}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold transition ${cat === activeCat ? 'bg-indigo-600 text-white shadow' : 'bg-white text-slate-700 border border-slate-200'}">
      ${esc(cat)}
    </button>
  `).join('');

  currentGalleryList = activeCat === 'All' ? items : items.filter(i => i.category === activeCat);
  const grid = document.getElementById('gallery-grid');
  if (!currentGalleryList.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-6 text-sm">Abhi is category me koi photo nahi hai.</p>`;
    return;
  }

  grid.innerHTML = currentGalleryList.map((img, idx) => `
    <div onclick="openLightbox(${idx})" class="group relative rounded-2xl overflow-hidden bg-slate-200 aspect-square cursor-pointer shadow-sm">
      <img src="${esc(fixImg(img.imageUrl))}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${esc(img.title)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
      <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3">
        <p class="text-white text-xs font-bold truncate">${esc(img.title)}</p>
        <p class="text-slate-300 text-[10px]">${esc(img.category)}</p>
      </div>
    </div>
  `).join('');
};

window.openLightbox = function (idx) {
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

// Reviews
function renderReviews() {
  const grid = document.getElementById('reviews-grid');
  const list = siteData.reviews || [];
  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 text-sm">Abhi koi review add nahi hai.</p>`;
    return;
  }
  grid.innerHTML = list.map(r => `
    <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
      <div>
        <div class="text-amber-400 text-sm mb-2">${'★'.repeat(r.rating || 5)}</div>
        <p class="text-slate-700 text-sm italic">"${esc(r.comment)}"</p>
      </div>
      <div class="flex items-center gap-3 mt-4 pt-3 border-t border-slate-100">
        <div class="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center overflow-hidden shrink-0">
          ${r.photoUrl ? `<img src="${esc(fixImg(r.photoUrl))}" class="w-full h-full object-cover" />` : esc((r.studentName || 'S')[0].toUpperCase())}
        </div>
        <div>
          <p class="font-bold text-sm text-slate-900">${esc(r.studentName)}</p>
          <p class="text-[11px] text-slate-500">${esc(r.tag)}</p>
        </div>
      </div>
    </div>
  `).join('');
}

// FAQ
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
      <div id="faq-ans-${idx}" class="hidden px-4 sm:px-5 pb-4 text-sm text-slate-600 border-t border-slate-100 pt-3">${esc(f.answer)}</div>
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

// Multi-image Service Modal
function setModalImage(idx) {
  if (!modalImages.length) return;
  modalImageIndex = (idx + modalImages.length) % modalImages.length;
  document.getElementById('modal-img').src = fixImg(modalImages[modalImageIndex]);
}

window.openServiceModal = function (id) {
  const s = (siteData.services || []).find(item => item._id === id);
  if (!s) return;
  const waNum = cleanPhone(siteData.settings?.whatsapp || siteData.settings?.phone || '919876543210');

  modalImages = [...new Set([s.imageUrl, ...(s.galleryImages || [])].filter(Boolean))];
  if (!modalImages.length) modalImages = [FALLBACK_IMG];
  setModalImage(0);

  const hasMultiple = modalImages.length > 1;
  document.getElementById('modal-prev-img').classList.toggle('hidden', !hasMultiple);
  document.getElementById('modal-next-img').classList.toggle('hidden', !hasMultiple);
  const thumbs = document.getElementById('modal-thumbs');
  if (hasMultiple) {
    thumbs.innerHTML = modalImages.map((img, i) => `
      <img src="${esc(fixImg(img))}" onclick="setModalImage(${i})" class="w-14 h-12 rounded-lg object-cover cursor-pointer border-2 border-white hover:border-indigo-600 shrink-0" />
    `).join('');
    thumbs.classList.remove('hidden');
  } else {
    thumbs.classList.add('hidden');
  }

  document.getElementById('modal-cat').textContent = s.category;
  const badgeEl = document.getElementById('modal-badge');
  if (s.badge) {
    badgeEl.textContent = s.badge;
    badgeEl.classList.remove('hidden');
  } else {
    badgeEl.classList.add('hidden');
  }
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
  document.getElementById('modal-share-btn').onclick = () => shareText(`${s.name} - ${s.priceText || ''} (${s.address || 'Kanpur'})`);
  document.getElementById('detail-modal').classList.remove('hidden');
};

window.setModalImage = setModalImage;
document.getElementById('modal-prev-img').onclick = () => setModalImage(modalImageIndex - 1);
document.getElementById('modal-next-img').onclick = () => setModalImage(modalImageIndex + 1);
document.getElementById('close-detail-modal').onclick = () => document.getElementById('detail-modal').classList.add('hidden');

// Submit Inquiry / Support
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
