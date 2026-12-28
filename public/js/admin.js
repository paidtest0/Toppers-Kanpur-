let token = localStorage.getItem('topper_admin_token') || '';
let adminData = { settings: {}, services: [], offers: [], coaching: [], posts: [], gallery: [], reviews: [], faqs: [], inquiries: [], students: [] };
let lastTotalMessages = null;
let pollInterval = null;
let activeChatId = null;

const esc = (str = '') => String(str)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-bold text-white max-w-xs ${isError ? 'bg-red-600' : 'bg-emerald-600'}`;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 4500);
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.start(); osc.stop(ctx.currentTime + 0.25);
  } catch (e) {}
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

window.subscribePhonePush = async function () {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return showToast('Aapka browser Push support nahi karta. Chrome use karein.', true);
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      return showToast('Permission block hai! Chrome Site Settings me Notifications Allow karein.', true);
    }
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const { publicKey } = await apiFetch('/api/admin/push/public-key');
    if (!publicKey) return showToast('VAPID key missing — server restart karein', true);

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });
    await apiFetch('/api/admin/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription, deviceLabel: navigator.userAgent.slice(0, 45) })
    });
    playBeep();
    showToast('✅ Phone Chrome Notification Connect Ho Gaya!');
  } catch (err) { showToast('Push error: ' + err.message, true); }
};

window.testPhoneNotification = async function () {
  try {
    const res = await apiFetch('/api/admin/test-notification', { method: 'POST' });
    showToast('✅ ' + res.message);
  } catch (err) { showToast('❌ ' + err.message, true); }
};

async function apiFetch(url, options = {}) {
  const headers = options.headers || {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (res.status === 401) { logout(); throw new Error('Session expire ho gaya, fir se login karein'); }
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('login-btn');
  btn.disabled = true; btn.textContent = 'Logging in...';
  try {
    const data = await apiFetch('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email: document.getElementById('login-email').value.trim(), password: document.getElementById('login-password').value })
    });
    token = data.token;
    localStorage.setItem('topper_admin_token', token);
    initDashboard();
  } catch (err) { showToast(err.message, true); }
  finally { btn.disabled = false; btn.textContent = 'Login Karein'; }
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
    btn.className = btn.dataset.tab === tabName
      ? 'tab-btn px-3.5 py-2 rounded-lg whitespace-nowrap bg-white text-indigo-900'
      : 'tab-btn px-3.5 py-2 rounded-lg whitespace-nowrap text-indigo-100';
  });
  if (tabName === 'erp' && window.loadErpSummary) window.loadErpSummary();
  if (tabName === 'records' && window.loadRecordsTab) window.loadRecordsTab();
  if (tabName === 'attendance' && window.loadLogsTab) window.loadLogsTab();
  if (tabName === 'restaurant' && window.loadRestaurantAdminTab) window.loadRestaurantAdminTab();
  if (tabName === 'expenses' && window.loadExpensesTab) window.loadExpensesTab();
  if (tabName === 'tests' && window.loadTestsAdminTab) window.loadTestsAdminTab();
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
      const totalMsgs = inquiries.reduce((acc, i) => acc + (i.messages?.length || 0) + 1, 0);
      if (lastTotalMessages !== null && totalMsgs > lastTotalMessages) {
        playBeep();
        showToast('🔔 Nayi Booking ya Chat Message aaya hai!');
      }
      adminData.inquiries = inquiries;
      lastTotalMessages = totalMsgs;
      renderInquiries();
      if (activeChatId) renderChatModalMessages(activeChatId);
    } catch (e) {}
  }, 10000);
}

window.loadAllAdminData = async function () {
  try {
    const [settings, services, offers, coaching, posts, gallery, reviews, faqs, inquiries, students] = await Promise.all([
      apiFetch('/api/admin/settings'),
      apiFetch('/api/admin/services'),
      apiFetch('/api/admin/offers'),
      apiFetch('/api/admin/coaching'),
      apiFetch('/api/admin/posts'),
      apiFetch('/api/admin/gallery'),
      apiFetch('/api/admin/reviews'),
      apiFetch('/api/admin/faqs'),
      apiFetch('/api/admin/inquiries'),
      apiFetch('/api/admin/students')
    ]);
    adminData = { settings: settings || {}, services, offers, coaching, posts, gallery, reviews, faqs, inquiries, students };
    lastTotalMessages = inquiries.reduce((acc, i) => acc + (i.messages?.length || 0) + 1, 0);
    fillSettingsForm();
    renderInquiries();
    renderStudentsAdmin();
    renderServicesAdmin();
    renderOffersAdmin();
    renderCoachingAdmin();
    renderPostsAdmin();
    renderGalleryAdmin();
    renderReviewsAdmin();
    renderFaqsAdmin();
    if (typeof window.loadErpDashboard === 'function') await window.loadErpDashboard();
  } catch (err) { showToast(err.message, true); }
};

window.uploadMediaToInput = async function (fileInput, targetInputId, previewId = null) {
  const file = fileInput.files[0]; if (!file) return;
  showToast('Upload ho raha hai...');
  const formData = new FormData(); formData.append('image', file);
  try {
    const data = await apiFetch('/api/admin/upload', { method: 'POST', body: formData });
    document.getElementById(targetInputId).value = data.url;
    if (previewId) { const img = document.getElementById(previewId); img.src = data.url; img.classList.remove('hidden'); }
    showToast('✅ Upload complete!');
  } catch (err) { showToast('Upload error: ' + err.message, true); }
};

// 1-Tap WhatsApp Bill Link Helper
window.buildWhatsAppBillUrl = function (phone, text) {
  const d = String(phone || '').replace(/\D/g, '').slice(-10);
  if (d.length < 10) return '#';
  return `https://wa.me/91${d}?text=${encodeURIComponent(text)}`;
};

// 1. INQUIRIES & LIVE CHAT
function renderInquiries() {
  const pendingCount = adminData.inquiries.filter(i => ['Pending', 'Under Review'].includes(i.status)).length;
  const badge = document.getElementById('pending-badge');
  badge.textContent = pendingCount;
  badge.classList.toggle('hidden', pendingCount === 0);

  const box = document.getElementById('inquiries-list');
  if (!adminData.inquiries.length) { box.innerHTML = `<p class="text-slate-500 text-sm">Abhi koi booking ya inquiry nahi aayi hai.</p>`; return; }

  box.innerHTML = adminData.inquiries.map(inq => {
    const pay = inq.payment || {};
    const hasPay = pay.paymentStatus && pay.paymentStatus !== 'None';
    return `
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-2.5">
        <div class="flex justify-between items-start gap-2">
          <div>
            <span class="bg-indigo-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">${esc(inq.token || 'NO-TOKEN')}</span>
            <h4 class="font-extrabold text-slate-900 mt-1">${esc(inq.name)}</h4>
            <p class="text-xs font-bold text-indigo-600">${esc(inq.serviceInterested)} • ${esc(inq.type)}</p>
          </div>
          <select id="status-${inq._id}" onchange="saveInquiryUpdate('${inq._id}')" class="text-xs font-bold p-1.5 rounded-lg border bg-slate-50">
            <option value="Pending" ${inq.status === 'Pending' ? 'selected' : ''}>🟡 Pending</option>
            <option value="Under Review" ${inq.status === 'Under Review' ? 'selected' : ''}>🔵 Under Review</option>
            <option value="Approved" ${inq.status === 'Approved' ? 'selected' : ''}>🟢 Approved (Seat Lock)</option>
            <option value="Rejected" ${inq.status === 'Rejected' ? 'selected' : ''}>🔴 Rejected</option>
            <option value="Resolved" ${inq.status === 'Resolved' ? 'selected' : ''}>✅ Resolved</option>
          </select>
        </div>
        ${hasPay ? `<div class="bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl text-xs space-y-1"><p class="font-bold text-emerald-900">💳 Paid: ₹${pay.amount} • UTR: ${esc(pay.utrNumber)}</p><p class="text-emerald-700">Payment: <strong>${esc(pay.paymentStatus)}</strong> ${inq.seatDeducted ? '(Seat Deducted ✓)' : ''}</p>${pay.screenshotUrl ? `<a href="${esc(pay.screenshotUrl)}" target="_blank" class="text-indigo-600 underline font-bold inline-block">Screenshot Dekhein ↗</a>` : ''}</div>` : ''}
        <p class="text-xs text-slate-600">${esc(inq.message || 'No message')}</p>
        <div class="flex gap-1.5">
          <input type="text" id="remark-${inq._id}" value="${esc(inq.adminRemark || '')}" placeholder="Admin note" class="flex-1 px-2.5 py-1.5 border rounded-lg text-xs" />
          <button onclick="saveInquiryUpdate('${inq._id}')" class="bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-lg">Save</button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
          <button onclick="openAdminChat('${inq._id}')" class="bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold"><i class="fa-solid fa-comments mr-1"></i>Live Chat (${inq.messages?.length || 0})</button>
          <div class="flex gap-1.5">
            <a href="tel:${esc(inq.phone)}" class="bg-indigo-600 text-white px-2.5 py-1.5 rounded-lg font-bold"><i class="fa-solid fa-phone"></i></a>
            <a href="${buildWhatsAppBillUrl(inq.phone, `Hello ${inq.name}, TOPPER Kanpur se aapke Token ${inq.token} ke baare me update.`)}" target="_blank" class="bg-emerald-500 text-white px-2.5 py-1.5 rounded-lg font-bold"><i class="fa-brands fa-whatsapp"></i></a>
            <button onclick="deleteItem('/api/admin/inquiries/${inq._id}')" class="bg-red-100 text-red-600 px-2.5 py-1.5 rounded-lg font-bold"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

window.saveInquiryUpdate = async function (id) {
  try {
    await apiFetch(`/api/admin/inquiries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: document.getElementById(`status-${id}`).value, adminRemark: document.getElementById(`remark-${id}`).value.trim() })
    });
    showToast('✅ Updated!'); loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
};

window.openAdminChat = function (id) {
  const inq = adminData.inquiries.find(x => x._id === id); if (!inq) return;
  activeChatId = id;
  document.getElementById('admin-chat-id').value = id;
  document.getElementById('admin-chat-title').textContent = `${inq.name} [${inq.token || ''}]`;
  document.getElementById('admin-chat-meta').textContent = `${inq.serviceInterested} • ${inq.phone}`;
  renderChatModalMessages(id);
  document.getElementById('admin-chat-modal').classList.remove('hidden');
};

function renderChatModalMessages(id) {
  const inq = adminData.inquiries.find(x => x._id === id); if (!inq) return;
  const box = document.getElementById('admin-chat-msgs');
  const msgs = inq.messages || [];
  box.innerHTML = msgs.length ? msgs.map(m => `
    <div class="flex ${m.sender === 'admin' ? 'justify-end' : 'justify-start'}">
      <div class="max-w-[80%] px-3 py-2 rounded-2xl text-xs ${m.sender === 'admin' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white border text-slate-800 rounded-bl-none'}">
        <p class="font-bold text-[10px] opacity-75">${m.sender === 'admin' ? 'You (Admin)' : esc(inq.name)}</p><p>${esc(m.text)}</p>
      </div>
    </div>
  `).join('') : `<p class="text-center text-xs text-slate-400">No messages yet.</p>`;
  box.scrollTop = box.scrollHeight;
}

document.getElementById('close-admin-chat').onclick = () => { activeChatId = null; document.getElementById('admin-chat-modal').classList.add('hidden'); };
document.getElementById('admin-chat-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('admin-chat-id').value;
  const input = document.getElementById('admin-chat-input');
  const text = input.value.trim(); if (!text) return; input.value = '';
  try {
    const updated = await apiFetch(`/api/admin/inquiries/${id}/chat`, { method: 'POST', body: JSON.stringify({ text }) });
    const idx = adminData.inquiries.findIndex(x => x._id === id);
    if (idx !== -1) adminData.inquiries[idx] = updated;
    renderChatModalMessages(id); renderInquiries();
  } catch (err) { showToast(err.message, true); }
});

// 2. ALL STUDENTS MANAGER (With Aadhaar, Parents, Deposit, Bakaya & 1-Tap WhatsApp)
document.getElementById('student-search')?.addEventListener('input', () => renderStudentsAdmin());

function renderStudentsAdmin() {
  const q = (document.getElementById('student-search')?.value || '').toLowerCase().trim();
  const list = (adminData.students || []).filter(s =>
    !q || s.name.toLowerCase().includes(q) || s.phone.includes(q) || (s.studentCode || '').toLowerCase().includes(q) || (s.aadhaarOrIdNo || '').includes(q)
  );
  const box = document.getElementById('students-admin-list');
  if (!list.length) { box.innerHTML = `<p class="text-slate-500 text-sm">Koi student nahi mila.</p>`; return; }

  const upi = adminData.settings?.upiId || 'topperkanpur@upi';
  box.innerHTML = list.map(s => {
    const stuMsg = `Namaste ${s.name},\nTOPPER Kanpur Record Update:\nFacility: ${s.assignedFacility} (${s.roomOrSeatNo})\nMonthly Fee: ₹${s.monthlyFee}\nTotal Bakaya (Due): ₹${s.dueBalance || 0}\nNext Due Date: ${s.nextDueDate || s.validTill || '-'}\nPay via UPI: ${upi}`;
    const parentMsg = `Namaste ${s.parentName || 'Parent'},\nTOPPER Kanpur se aapke child ${s.name} (${s.roomOrSeatNo}) ka update:\nFee Status: ${s.feeStatus} | Bakaya: ₹${s.dueBalance || 0}\nContact: ${adminData.settings?.phone || ''}`;

    return `
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-2.5">
        <div class="flex justify-between items-start gap-2">
          <div>
            <span class="bg-indigo-100 text-indigo-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">${esc(s.studentCode)}</span>
            ${(s.dueBalance || 0) > 0 ? `<span class="bg-rose-100 text-rose-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full ml-1">Bakaya: ₹${s.dueBalance}</span>` : `<span class="bg-emerald-100 text-emerald-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full ml-1">Clear</span>`}
            <h4 class="font-extrabold text-slate-900 mt-1">${esc(s.name)}</h4>
            <p class="text-xs text-slate-500">📱 ${esc(s.phone)} • ${esc(s.course)}</p>
          </div>
          <label class="inline-flex items-center gap-1 text-xs font-extrabold bg-slate-100 px-2.5 py-1.5 rounded-lg">
            <input type="checkbox" id="stu-ver-${s._id}" ${s.isVerified ? 'checked' : ''} class="w-4 h-4" /> Verified
          </label>
        </div>

        <div class="grid grid-cols-2 gap-2 text-xs">
          <input type="text" id="stu-parent-${s._id}" value="${esc(s.parentName || '')}" placeholder="Parent Name" class="p-2 border rounded-lg" />
          <input type="text" id="stu-gphone-${s._id}" value="${esc(s.guardianPhone || '')}" placeholder="Parent Mobile" class="p-2 border rounded-lg" />
          <input type="text" id="stu-aadhaar-${s._id}" value="${esc(s.aadhaarOrIdNo || '')}" placeholder="Aadhaar No." class="p-2 border rounded-lg" />
          <input type="text" id="stu-fac-${s._id}" value="${esc(s.assignedFacility || '')}" placeholder="Facility" class="p-2 border rounded-lg" />
          <input type="text" id="stu-room-${s._id}" value="${esc(s.roomOrSeatNo || '')}" placeholder="Room / Seat No." class="p-2 border rounded-lg" />
          <input type="text" id="stu-mess-${s._id}" value="${esc(s.messPlan || '')}" placeholder="Mess Plan" class="p-2 border rounded-lg" />
          <div><label class="text-[10px] font-bold">Monthly ₹</label><input type="number" id="stu-fee-${s._id}" value="${s.monthlyFee || 0}" class="w-full p-1.5 border rounded-lg" /></div>
          <div><label class="text-[10px] font-bold">Bakaya ₹</label><input type="number" id="stu-due-${s._id}" value="${s.dueBalance || 0}" class="w-full p-1.5 border rounded-lg" /></div>
          <div><label class="text-[10px] font-bold">Deposit ₹</label><input type="number" id="stu-dep-${s._id}" value="${s.securityDeposit || 0}" class="w-full p-1.5 border rounded-lg" /></div>
          <div><label class="text-[10px] font-bold">Next Due Date</label><input type="date" id="stu-next-${s._id}" value="${esc(s.nextDueDate || '')}" class="w-full p-1.5 border rounded-lg" /></div>
        </div>
        ${s.docUrl ? `<a href="${esc(s.docUrl)}" target="_blank" class="text-[11px] text-indigo-600 underline font-bold inline-block">📄 Aadhaar / ID Photo Dekhein ↗</a>` : ''}
        <input type="text" id="stu-note-${s._id}" value="${esc(s.adminNote || '')}" placeholder="Admin Note" class="w-full p-2 border rounded-lg text-xs" />

        <div class="flex flex-wrap justify-between items-center gap-2 pt-1 border-t">
          <div class="flex gap-1.5">
            <a href="${buildWhatsAppBillUrl(s.phone, stuMsg)}" target="_blank" class="bg-emerald-500 text-white text-[11px] px-2.5 py-1.5 rounded-lg font-bold"><i class="fa-brands fa-whatsapp mr-1"></i>Bill Student</a>
            ${s.guardianPhone ? `<a href="${buildWhatsAppBillUrl(s.guardianPhone, parentMsg)}" target="_blank" class="bg-teal-600 text-white text-[11px] px-2.5 py-1.5 rounded-lg font-bold">Parent WA</a>` : ''}
            <button onclick="deleteItem('/api/admin/students/${s._id}')" class="bg-red-100 text-red-600 text-xs px-2 py-1.5 rounded-lg font-bold"><i class="fa-solid fa-trash"></i></button>
          </div>
          <button onclick="saveStudentAdmin('${s._id}')" class="bg-indigo-600 text-white text-xs font-extrabold px-4 py-2 rounded-xl">Save</button>
        </div>
      </div>
    `;
  }).join('');
}

window.saveStudentAdmin = async function (id) {
  try {
    const due = Number(document.getElementById(`stu-due-${id}`).value) || 0;
    await apiFetch(`/api/admin/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        isVerified: document.getElementById(`stu-ver-${id}`).checked,
        parentName: document.getElementById(`stu-parent-${id}`).value.trim(),
        guardianPhone: document.getElementById(`stu-gphone-${id}`).value.trim(),
        aadhaarOrIdNo: document.getElementById(`stu-aadhaar-${id}`).value.trim(),
        assignedFacility: document.getElementById(`stu-fac-${id}`).value.trim(),
        roomOrSeatNo: document.getElementById(`stu-room-${id}`).value.trim(),
        messPlan: document.getElementById(`stu-mess-${id}`).value.trim(),
        monthlyFee: Number(document.getElementById(`stu-fee-${id}`).value) || 0,
        dueBalance: due,
        feeStatus: due > 0 ? 'Due' : 'Paid',
        securityDeposit: Number(document.getElementById(`stu-dep-${id}`).value) || 0,
        nextDueDate: document.getElementById(`stu-next-${id}`).value,
        validTill: document.getElementById(`stu-next-${id}`).value,
        adminNote: document.getElementById(`stu-note-${id}`).value.trim()
      })
    });
    showToast('✅ Student Updated!'); loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
};

// 3. SETTINGS
function fillSettingsForm() {
  const s = adminData.settings || {};
  ['upiId', 'defaultBookingAmount', 'paymentQrUrl', 'brandName', 'tagline', 'noticeBanner', 'logoUrl', 'heroTitle', 'heroSubtitle', 'ownerName', 'ownerRole', 'ownerExperience', 'ownerPhotoUrl', 'ownerBio', 'aboutVideoUrl', 'phone', 'whatsapp', 'email', 'supportHours', 'address', 'googleMapEmbedUrl'].forEach(f => {
    const el = document.getElementById(`set-${f}`); if (el) el.value = s[f] ?? '';
  });
  const dm = s.dailyMenu || {};
  document.getElementById('set-menu-breakfast').value = dm.breakfast || '';
  document.getElementById('set-menu-lunch').value = dm.lunch || '';
  document.getElementById('set-menu-dinner').value = dm.dinner || '';
  const st = s.stats || {};
  document.getElementById('set-stat-students').value = st.studentsGuided || '1500+';
  document.getElementById('set-stat-facilities').value = st.facilitiesCount || '5+ Hubs';
  document.getElementById('set-stat-exp').value = st.yearsExperience || '5+ Years';
  document.getElementById('set-stat-support').value = st.supportLabel || '24x7 Help';
  const soc = s.socialLinks || {};
  ['instagram', 'facebook', 'youtube', 'telegram'].forEach(k => document.getElementById(`set-${k}`).value = soc[k] || '');
  const notif = s.notifications || {};
  document.getElementById('set-enableNotifications').checked = notif.enableNotifications !== false;
  document.getElementById('set-ntfyTopic').value = notif.ntfyTopic || '';
  document.getElementById('set-telegramBotToken').value = notif.telegramBotToken || '';
  document.getElementById('set-telegramChatId').value = notif.telegramChatId || '';
  if (s.logoUrl) { document.getElementById('preview-logo').src = s.logoUrl; document.getElementById('preview-logo').classList.remove('hidden'); }
  if (s.ownerPhotoUrl) { document.getElementById('preview-owner').src = s.ownerPhotoUrl; document.getElementById('preview-owner').classList.remove('hidden'); }
  if (s.paymentQrUrl) { document.getElementById('preview-qr').src = s.paymentQrUrl; document.getElementById('preview-qr').classList.remove('hidden'); }
}

document.getElementById('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    upiId: document.getElementById('set-upiId').value.trim(),
    defaultBookingAmount: Number(document.getElementById('set-defaultBookingAmount').value) || 500,
    paymentQrUrl: document.getElementById('set-paymentQrUrl').value.trim(),
    dailyMenu: { breakfast: document.getElementById('set-menu-breakfast').value.trim(), lunch: document.getElementById('set-menu-lunch').value.trim(), dinner: document.getElementById('set-menu-dinner').value.trim() },
    brandName: document.getElementById('set-brandName').value, tagline: document.getElementById('set-tagline').value, noticeBanner: document.getElementById('set-noticeBanner').value,
    logoUrl: document.getElementById('set-logoUrl').value, heroTitle: document.getElementById('set-heroTitle').value, heroSubtitle: document.getElementById('set-heroSubtitle').value, aboutVideoUrl: document.getElementById('set-aboutVideoUrl').value,
    stats: { studentsGuided: document.getElementById('set-stat-students').value, facilitiesCount: document.getElementById('set-stat-facilities').value, yearsExperience: document.getElementById('set-stat-exp').value, supportLabel: document.getElementById('set-stat-support').value },
    ownerName: document.getElementById('set-ownerName').value, ownerRole: document.getElementById('set-ownerRole').value, ownerExperience: document.getElementById('set-ownerExperience').value, ownerPhotoUrl: document.getElementById('set-ownerPhotoUrl').value, ownerBio: document.getElementById('set-ownerBio').value,
    phone: document.getElementById('set-phone').value, whatsapp: document.getElementById('set-whatsapp').value, email: document.getElementById('set-email').value, supportHours: document.getElementById('set-supportHours').value, address: document.getElementById('set-address').value, googleMapEmbedUrl: document.getElementById('set-googleMapEmbedUrl').value,
    socialLinks: { instagram: document.getElementById('set-instagram').value, facebook: document.getElementById('set-facebook').value, youtube: document.getElementById('set-youtube').value, telegram: document.getElementById('set-telegram').value },
    notifications: { enableNotifications: document.getElementById('set-enableNotifications').checked, ntfyTopic: document.getElementById('set-ntfyTopic').value.trim(), telegramBotToken: document.getElementById('set-telegramBotToken').value.trim(), telegramChatId: document.getElementById('set-telegramChatId').value.trim() }
  };
  try { await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }); showToast('✅ Settings saved!'); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

// 4. SERVICES, OFFERS, COACHING, POSTS, GALLERY, REVIEWS, FAQS, SECURITY
function renderServicesAdmin() {
  document.getElementById('services-admin-list').innerHTML = adminData.services.map(s => `
    <div class="bg-white p-4 rounded-2xl border flex gap-3 items-start">
      <img src="${esc(s.imageUrl || '')}" onerror="this.style.display='none'" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200" />
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2"><h4 class="font-bold truncate">${esc(s.name)}</h4><span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">${s.availableSeats ?? 0}/${s.totalSeats ?? 0}</span></div>
        <p class="text-xs text-indigo-600 font-semibold">${esc(s.category)} • /${esc(s.slug || '')} • ₹${s.bookingAmount || 500}</p>
        <div class="mt-2 flex gap-2"><button onclick="editService('${s._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button><button onclick="deleteItem('/api/admin/services/${s._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button></div>
      </div>
    </div>
  `).join('');
}
window.editService = (id) => {
  const s = adminData.services.find(x => x._id === id); if (!s) return;
  document.getElementById('svc-id').value = s._id; document.getElementById('svc-name').value = s.name; document.getElementById('svc-slug').value = s.slug || ''; document.getElementById('svc-badge').value = s.badge || ''; document.getElementById('svc-category').value = s.category;
  document.getElementById('svc-totalSeats').value = s.totalSeats ?? 40; document.getElementById('svc-availableSeats').value = s.availableSeats ?? 10; document.getElementById('svc-bookingAmount').value = s.bookingAmount ?? 500; document.getElementById('svc-order').value = s.order || 0;
  document.getElementById('svc-priceText').value = s.priceText || ''; document.getElementById('svc-timings').value = s.timings || ''; document.getElementById('svc-address').value = s.address || ''; document.getElementById('svc-offerText').value = s.offerText || '';
  document.getElementById('svc-shortDesc').value = s.shortDesc || ''; document.getElementById('svc-fullDesc').value = s.fullDesc || ''; document.getElementById('svc-features').value = (s.features || []).join(', ');
  document.getElementById('svc-imageUrl').value = s.imageUrl || ''; document.getElementById('svc-videoUrl').value = s.videoUrl || ''; document.getElementById('svc-galleryImages').value = (s.galleryImages || []).join('\n');
  document.getElementById('svc-isActive').checked = s.isActive; window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.resetServiceForm = () => { document.getElementById('service-form').reset(); document.getElementById('svc-id').value = ''; };
document.getElementById('service-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = document.getElementById('svc-id').value;
  try {
    await apiFetch(id ? `/api/admin/services/${id}` : '/api/admin/services', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({
        name: document.getElementById('svc-name').value, slug: document.getElementById('svc-slug').value.trim(), badge: document.getElementById('svc-badge').value.trim(), category: document.getElementById('svc-category').value,
        totalSeats: Number(document.getElementById('svc-totalSeats').value) || 0, availableSeats: Number(document.getElementById('svc-availableSeats').value) || 0, bookingAmount: Number(document.getElementById('svc-bookingAmount').value) || 500, order: Number(document.getElementById('svc-order').value) || 0,
        priceText: document.getElementById('svc-priceText').value, timings: document.getElementById('svc-timings').value, address: document.getElementById('svc-address').value, offerText: document.getElementById('svc-offerText').value,
        shortDesc: document.getElementById('svc-shortDesc').value, fullDesc: document.getElementById('svc-fullDesc').value, features: document.getElementById('svc-features').value.split(',').map(f => f.trim()).filter(Boolean),
        imageUrl: document.getElementById('svc-imageUrl').value, videoUrl: document.getElementById('svc-videoUrl').value, galleryImages: document.getElementById('svc-galleryImages').value.split(/[\n,]+/).map(u => u.trim()).filter(Boolean), isActive: document.getElementById('svc-isActive').checked
      })
    });
    showToast('✅ Service saved!'); resetServiceForm(); loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

function renderOffersAdmin() {
  document.getElementById('offers-admin-list').innerHTML = adminData.offers.map(o => `<div class="bg-white p-4 rounded-2xl border space-y-1"><div class="flex justify-between"><h4 class="font-bold">${esc(o.title)}</h4><span class="text-xs font-bold text-emerald-700">₹${o.offerPrice} • ${o.seatsLeft} Left</span></div><p class="text-xs text-slate-500">${esc(o.subtitle)}</p><div class="pt-2 flex gap-2"><button onclick="editOffer('${o._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button><button onclick="deleteItem('/api/admin/offers/${o._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button></div></div>`).join('');
}
window.editOffer = (id) => { const o = adminData.offers.find(x => x._id === id); if (!o) return; document.getElementById('offer-id').value = o._id; document.getElementById('offer-title').value = o.title; document.getElementById('offer-badge').value = o.badge || ''; document.getElementById('offer-serviceName').value = o.serviceName || ''; document.getElementById('offer-subtitle').value = o.subtitle || ''; document.getElementById('offer-originalPrice').value = o.originalPrice || ''; document.getElementById('offer-price').value = o.offerPrice || 500; document.getElementById('offer-seatsLeft').value = o.seatsLeft || 10; document.getElementById('offer-validTill').value = o.validTill || ''; document.getElementById('offer-imageUrl').value = o.imageUrl || ''; document.getElementById('offer-isActive').checked = o.isActive; window.scrollTo({ top: 0, behavior: 'smooth' }); };
window.resetOfferForm = () => { document.getElementById('offer-form').reset(); document.getElementById('offer-id').value = ''; };
document.getElementById('offer-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = document.getElementById('offer-id').value;
  try { await apiFetch(id ? `/api/admin/offers/${id}` : '/api/admin/offers', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ title: document.getElementById('offer-title').value, badge: document.getElementById('offer-badge').value, serviceName: document.getElementById('offer-serviceName').value, subtitle: document.getElementById('offer-subtitle').value, originalPrice: document.getElementById('offer-originalPrice').value, offerPrice: Number(document.getElementById('offer-price').value) || 500, seatsLeft: Number(document.getElementById('offer-seatsLeft').value) || 10, validTill: document.getElementById('offer-validTill').value, imageUrl: document.getElementById('offer-imageUrl').value, isActive: document.getElementById('offer-isActive').checked }) }); showToast('✅ Offer saved!'); resetOfferForm(); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

function renderCoachingAdmin() {
  document.getElementById('coaching-admin-list').innerHTML = adminData.coaching.map(c => `<div class="bg-white p-4 rounded-2xl border space-y-1"><div class="flex justify-between"><h4 class="font-bold">${esc(c.instituteName)}</h4><span class="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">${esc(c.examType)}</span></div><p class="text-xs text-slate-500">${esc(c.area)} • ${esc(c.feeRange)}</p><div class="pt-2 flex gap-2"><button onclick="editCoaching('${c._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button><button onclick="deleteItem('/api/admin/coaching/${c._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button></div></div>`).join('');
}
window.editCoaching = (id) => { const c = adminData.coaching.find(x => x._id === id); if (!c) return; document.getElementById('coach-id').value = c._id; document.getElementById('coach-name').value = c.instituteName; document.getElementById('coach-exam').value = c.examType; document.getElementById('coach-area').value = c.area; document.getElementById('coach-fee').value = c.feeRange || ''; document.getElementById('coach-batch').value = c.batchInfo || ''; document.getElementById('coach-bookingAmount').value = c.bookingAmount || 500; document.getElementById('coach-guide').value = c.admissionGuide || ''; document.getElementById('coach-offer').value = c.specialOffer || ''; document.getElementById('coach-imageUrl').value = c.imageUrl || ''; document.getElementById('coach-videoUrl').value = c.videoUrl || ''; document.getElementById('coach-isActive').checked = c.isActive; window.scrollTo({ top: 0, behavior: 'smooth' }); };
window.resetCoachingForm = () => { document.getElementById('coaching-form').reset(); document.getElementById('coach-id').value = ''; };
document.getElementById('coaching-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = document.getElementById('coach-id').value;
  try { await apiFetch(id ? `/api/admin/coaching/${id}` : '/api/admin/coaching', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ instituteName: document.getElementById('coach-name').value, examType: document.getElementById('coach-exam').value, area: document.getElementById('coach-area').value, feeRange: document.getElementById('coach-fee').value, batchInfo: document.getElementById('coach-batch').value, bookingAmount: Number(document.getElementById('coach-bookingAmount').value) || 500, admissionGuide: document.getElementById('coach-guide').value, specialOffer: document.getElementById('coach-offer').value, imageUrl: document.getElementById('coach-imageUrl').value, videoUrl: document.getElementById('coach-videoUrl').value, isActive: document.getElementById('coach-isActive').checked }) }); showToast('✅ Coaching saved!'); resetCoachingForm(); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

function renderPostsAdmin() {
  document.getElementById('posts-admin-list').innerHTML = adminData.posts.map(p => `<div class="bg-white p-4 rounded-2xl border space-y-2"><div class="flex justify-between"><h4 class="font-bold">${esc(p.title)}</h4><span class="text-[10px] bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-bold">${esc(p.mediaType)} • ${esc(p.tag)}</span></div><p class="text-xs text-slate-600 line-clamp-2">${esc(p.content)}</p><div class="flex justify-between items-center"><span class="text-xs text-rose-600 font-bold">❤️ ${p.likes || 0}</span><div class="flex gap-2"><button onclick="editPost('${p._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button><button onclick="deleteItem('/api/admin/posts/${p._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button></div></div></div>`).join('');
}
window.editPost = (id) => { const p = adminData.posts.find(x => x._id === id); if (!p) return; document.getElementById('post-id').value = p._id; document.getElementById('post-title').value = p.title; document.getElementById('post-tag').value = p.tag || 'Update'; document.getElementById('post-mediaType').value = p.mediaType || 'image'; document.getElementById('post-content').value = p.content; document.getElementById('post-mediaUrl').value = p.mediaUrl || ''; document.getElementById('post-isActive').checked = p.isActive; window.scrollTo({ top: 0, behavior: 'smooth' }); };
window.resetPostForm = () => { document.getElementById('post-form').reset(); document.getElementById('post-id').value = ''; };
document.getElementById('post-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = document.getElementById('post-id').value;
  try { await apiFetch(id ? `/api/admin/posts/${id}` : '/api/admin/posts', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ title: document.getElementById('post-title').value, tag: document.getElementById('post-tag').value, mediaType: document.getElementById('post-mediaType').value, content: document.getElementById('post-content').value, mediaUrl: document.getElementById('post-mediaUrl').value, isActive: document.getElementById('post-isActive').checked }) }); showToast('✅ Post published!'); resetPostForm(); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

function renderGalleryAdmin() {
  document.getElementById('gallery-admin-list').innerHTML = adminData.gallery.map(g => `<div class="bg-white rounded-xl border overflow-hidden shadow-sm"><img src="${esc(g.imageUrl)}" onerror="this.style.display='none'" class="w-full h-32 object-cover bg-slate-100" /><div class="p-2 flex justify-between items-center"><div class="min-w-0"><p class="text-xs font-bold truncate">${esc(g.title)}</p><p class="text-[10px] text-slate-500">${esc(g.category)}</p></div><button onclick="deleteItem('/api/admin/gallery/${g._id}')" class="text-red-600 text-xs px-2 py-1"><i class="fa-solid fa-trash"></i></button></div></div>`).join('');
}
document.getElementById('gallery-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await apiFetch('/api/admin/gallery', { method: 'POST', body: JSON.stringify({ title: document.getElementById('gal-title').value, category: document.getElementById('gal-category').value, description: document.getElementById('gal-description').value, imageUrl: document.getElementById('gal-imageUrl').value }) }); showToast('✅ Photo added!'); e.target.reset(); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

function renderReviewsAdmin() {
  document.getElementById('reviews-admin-list').innerHTML = adminData.reviews.map(r => `<div class="bg-white p-4 rounded-2xl border space-y-1"><div class="flex justify-between"><h4 class="font-bold text-sm">${esc(r.studentName)} <span class="text-amber-500">${'★'.repeat(r.rating || 5)}</span></h4><span class="text-[10px] text-slate-500">${esc(r.tag)}</span></div><p class="text-xs text-slate-600">"${esc(r.comment)}"</p><div class="pt-2 flex gap-2"><button onclick="editReview('${r._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold">Edit</button><button onclick="deleteItem('/api/admin/reviews/${r._id}')" class="text-xs bg-red-50 text-red-600 px-3 py-1 rounded-lg font-bold">Delete</button></div></div>`).join('');
}
window.editReview = (id) => { const r = adminData.reviews.find(x => x._id === id); if (!r) return; document.getElementById('rev-id').value = r._id; document.getElementById('rev-name').value = r.studentName; document.getElementById('rev-tag').value = r.tag || ''; document.getElementById('rev-rating').value = r.rating || 5; document.getElementById('rev-comment').value = r.comment; document.getElementById('rev-photoUrl').value = r.photoUrl || ''; document.getElementById('rev-isActive').checked = r.isActive; window.scrollTo({ top: 0, behavior: 'smooth' }); };
window.resetReviewForm = () => { document.getElementById('review-form').reset(); document.getElementById('rev-id').value = ''; };
document.getElementById('review-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = document.getElementById('rev-id').value;
  try { await apiFetch(id ? `/api/admin/reviews/${id}` : '/api/admin/reviews', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ studentName: document.getElementById('rev-name').value, tag: document.getElementById('rev-tag').value, rating: Number(document.getElementById('rev-rating').value) || 5, comment: document.getElementById('rev-comment').value, photoUrl: document.getElementById('rev-photoUrl').value, isActive: document.getElementById('rev-isActive').checked }) }); showToast('✅ Review saved!'); resetReviewForm(); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

function renderFaqsAdmin() {
  document.getElementById('faqs-admin-list').innerHTML = adminData.faqs.map(f => `<div class="bg-white p-4 rounded-xl border flex justify-between items-start gap-3"><div><h4 class="font-bold text-sm">${esc(f.question)}</h4><p class="text-xs text-slate-600 mt-1">${esc(f.answer)}</p></div><div class="flex gap-1.5 shrink-0"><button onclick="editFaq('${f._id}')" class="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg font-bold">Edit</button><button onclick="deleteItem('/api/admin/faqs/${f._id}')" class="text-xs bg-red-50 text-red-600 px-2.5 py-1 rounded-lg font-bold">Delete</button></div></div>`).join('');
}
window.editFaq = (id) => { const f = adminData.faqs.find(x => x._id === id); if (!f) return; document.getElementById('faq-id').value = f._id; document.getElementById('faq-question').value = f.question; document.getElementById('faq-answer').value = f.answer; document.getElementById('faq-order').value = f.order || 0; };
window.resetFaqForm = () => { document.getElementById('faq-form').reset(); document.getElementById('faq-id').value = ''; };
document.getElementById('faq-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = document.getElementById('faq-id').value;
  try { await apiFetch(id ? `/api/admin/faqs/${id}` : '/api/admin/faqs', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ question: document.getElementById('faq-question').value, answer: document.getElementById('faq-answer').value, order: Number(document.getElementById('faq-order').value) || 0 }) }); showToast('✅ FAQ saved!'); resetFaqForm(); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
});

document.getElementById('security-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await apiFetch('/api/admin/change-password', { method: 'POST', body: JSON.stringify({ newEmail: document.getElementById('sec-email').value.trim(), newPassword: document.getElementById('sec-password').value }) }); showToast('✅ Login updated!'); e.target.reset(); }
  catch (err) { showToast(err.message, true); }
});

window.deleteItem = async (url) => {
  if (!confirm('Delete karna chahte hain?')) return;
  try { await apiFetch(url, { method: 'DELETE' }); showToast('Deleted!'); loadAllAdminData(); }
  catch (err) { showToast(err.message, true); }
};

window.addEventListener('DOMContentLoaded', () => {
  if (token) initDashboard();
});
