let html5QrCode = null;
let lastScanLock = 0;

window.loadErpDashboard = async function () {
  await Promise.all([
    loadErpSummary(),
    loadRecordsTab(),
    loadLogsTab(),
    loadRestaurantAdminTab(),
    loadExpensesTab(),
    loadTestsAdminTab()
  ]);
};

// 1. MASTER 5-IN-1 SUMMARY
window.loadErpSummary = async function () {
  try {
    const s = await apiFetch('/api/erp/summary');
    document.getElementById('sum-today').textContent = `₹${s.todayCollection || 0}`;
    document.getElementById('sum-month').textContent = `₹${s.monthCollection || 0}`;
    document.getElementById('sum-bakaya').textContent = `₹${s.totalBakaya || 0}`;
    document.getElementById('sum-expense').textContent = `₹${s.monthExpense || 0}`;
    document.getElementById('sum-profit').textContent = `₹${s.netProfit || 0}`;
    document.getElementById('sum-ops').textContent = `${s.todayMeals || 0} / ${s.activeOrders || 0} / ${s.pendingGatepasses || 0}`;
  } catch (e) {}
};

// 2. 0.5-SECOND DIRECT PHONE / AADHAAR LOOKUP
document.getElementById('erp-lookup-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); lookupStudent(); }
});

window.lookupStudent = async function () {
  const q = document.getElementById('erp-lookup-input').value.trim();
  if (!q) return showToast('Mobile No., Aadhaar ya Naam likhein', true);
  const box = document.getElementById('erp-lookup-results');
  box.innerHTML = `<p class="text-xs text-slate-500">Record dhoondh rahe hain...</p>`;

  try {
    const results = await apiFetch(`/api/erp/lookup/${encodeURIComponent(q)}`);
    if (!results.length) {
      box.innerHTML = `<p class="text-sm text-rose-600 font-bold bg-rose-50 p-3 rounded-xl">Is number/naam ka koi record nahi mila.</p>`;
      return;
    }

    const upi = adminData.settings?.upiId || 'topperkanpur@upi';
    box.innerHTML = results.map(({ student: s, records, logs }) => {
      const totalPaid = records.reduce((sum, r) => sum + (Number(r.paidAmount) || 0), 0);
      const stuMsg = `Namaste ${s.name},\nTOPPER Kanpur Record:\nFacility: ${s.assignedFacility} (${s.roomOrSeatNo})\nMonthly Fee: ₹${s.monthlyFee}\nTotal Paid: ₹${totalPaid}\nBakaya (Due): ₹${s.dueBalance || 0}\nNext Due Date: ${s.nextDueDate || '-'}\nPay via UPI: ${upi}`;
      const parentMsg = `Namaste ${s.parentName || 'Parent'},\nTOPPER Kanpur se aapke child ${s.name} (${s.roomOrSeatNo}) ka hisab:\nTotal Paid: ₹${totalPaid} | Bakaya: ₹${s.dueBalance || 0}\nStatus: ${s.feeStatus}`;

      return `
        <div class="bg-slate-50 p-4 rounded-2xl border-2 border-indigo-200 space-y-3">
          <div class="flex flex-wrap justify-between items-start gap-2">
            <div>
              <span class="bg-indigo-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">${esc(s.studentCode)}</span>
              <span class="ml-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full ${(s.dueBalance || 0) > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
                ${(s.dueBalance || 0) > 0 ? `🔴 Bakaya: ₹${s.dueBalance}` : '🟢 All Clear'}
              </span>
              <h4 class="text-lg font-extrabold text-slate-900 mt-1">${esc(s.name)} (📱 ${esc(s.phone)})</h4>
              <p class="text-xs text-slate-600">
                <strong>Parents:</strong> ${esc(s.parentName || 'N/A')} (${esc(s.guardianPhone || 'No Phone')}) •
                <strong>Aadhaar:</strong> ${esc(s.aadhaarOrIdNo || 'N/A')}
                ${s.docUrl ? ` • <a href="${esc(s.docUrl)}" target="_blank" class="text-indigo-600 underline font-bold">Doc Photo ↗</a>` : ''}
              </p>
              <p class="text-xs text-indigo-700 font-bold mt-0.5">${esc(s.assignedFacility)} • ${esc(s.roomOrSeatNo)} • Monthly: ₹${s.monthlyFee} • Deposit: ₹${s.securityDeposit || 0}</p>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <a href="${buildWhatsAppBillUrl(s.phone, stuMsg)}" target="_blank" class="bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"><i class="fa-brands fa-whatsapp mr-1"></i>WhatsApp Bill</a>
              ${s.guardianPhone ? `<a href="${buildWhatsAppBillUrl(s.guardianPhone, parentMsg)}" target="_blank" class="bg-teal-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg">Parents WA</a>` : ''}
            </div>
          </div>

          <div class="bg-white p-3 rounded-xl border space-y-1.5">
            <p class="text-xs font-extrabold text-slate-700">📒 Pichhla Fee & Bakaya Hisab (Total Paid: ₹${totalPaid})</p>
            ${records.length ? records.map(r => `
              <div class="flex justify-between items-center text-xs border-b pb-1">
                <span>${esc(r.department)} (${esc(r.monthLabel)}) • Paid: ₹${r.paidAmount}/${r.totalFee} (${esc(r.paymentMode)})</span>
                <span class="font-bold ${r.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-600'}">${r.dueAmount > 0 ? `Due ₹${r.dueAmount}` : 'Paid ✓'}</span>
              </div>
            `).join('') : `<p class="text-xs text-slate-400">Koi transaction nahi.</p>`}
          </div>
        </div>
      `;
    }).join('');
  } catch (err) { showToast(err.message, true); }
};

// 3. COUNTER QUICK ADMISSION
document.getElementById('counter-student-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const res = await apiFetch('/api/erp/counter-student', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('cs-name').value.trim(),
        phone: document.getElementById('cs-phone').value.trim(),
        parentName: document.getElementById('cs-parent').value.trim(),
        guardianPhone: document.getElementById('cs-guardian').value.trim(),
        aadhaarOrIdNo: document.getElementById('cs-aadhaar').value.trim(),
        docUrl: document.getElementById('cs-docUrl').value.trim(),
        homeAddress: document.getElementById('cs-address').value.trim(),
        department: document.getElementById('cs-dept').value,
        assignedFacility: document.getElementById('cs-facility').value.trim(),
        roomOrSeatNo: document.getElementById('cs-room').value.trim(),
        shiftOrPlan: document.getElementById('cs-shift').value.trim(),
        messPlan: document.getElementById('cs-mess').value.trim(),
        monthlyFee: Number(document.getElementById('cs-monthlyFee').value) || 0,
        paidNow: Number(document.getElementById('cs-paidNow').value) || 0,
        securityDeposit: Number(document.getElementById('cs-deposit').value) || 0,
        paymentMode: document.getElementById('cs-payMode').value,
        nextDueDate: document.getElementById('cs-nextDue').value
      })
    });
    showToast('✅ ' + res.message);
    e.target.reset();
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

// 4. AUTO MONTHLY BILLING & CSV EXCEL EXPORT
window.generateMonthlyBills = async function (forceAll = false) {
  if (!confirm('Kya aap due students ke liye is mahine ka Monthly Bill generate karna chahte hain?')) return;
  try {
    const res = await apiFetch('/api/erp/generate-monthly-bills', { method: 'POST', body: JSON.stringify({ forceAll }) });
    showToast('✅ ' + res.message);
    loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
};

window.downloadCsv = async function (type) {
  try {
    const res = await fetch(`/api/erp/export/${type}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `topper-${type}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast(`📥 ${type} Excel sheet download ho gayi!`);
  } catch (err) { showToast(err.message, true); }
};

// 5. FEE & BAKAYA REGISTER
window.loadRecordsTab = async function () {
  const dept = document.getElementById('filter-rec-dept')?.value || 'All';
  const status = document.getElementById('filter-rec-status')?.value || 'All';
  const search = document.getElementById('filter-rec-search')?.value || '';
  try {
    const list = await apiFetch(`/api/erp/records?department=${encodeURIComponent(dept)}&status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`);
    const box = document.getElementById('records-list');
    if (!list.length) { box.innerHTML = `<p class="text-sm text-slate-500">Koi record nahi mila.</p>`; return; }

    const upi = adminData.settings?.upiId || 'topperkanpur@upi';
    box.innerHTML = list.map(r => {
      const waText = `Namaste ${r.studentName},\nTOPPER Kanpur Bill (${r.department} - ${r.monthLabel}):\nTotal Fee: ₹${r.totalFee}\nPaid: ₹${r.paidAmount}\nBakaya (Due): ₹${r.dueAmount}\nPay via UPI: ${upi}`;
      return `
        <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-2 text-xs">
          <div class="flex justify-between items-start">
            <div>
              <h4 class="font-extrabold text-sm text-slate-900">${esc(r.studentName)} (${esc(r.phone)})</h4>
              <p class="text-indigo-600 font-bold">${esc(r.department)} • ${esc(r.monthLabel)} ${r.roomOrSeat ? `• ${esc(r.roomOrSeat)}` : ''}</p>
            </div>
            <span class="px-2.5 py-1 rounded-full font-extrabold ${r.dueAmount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
              ${r.dueAmount > 0 ? `Due ₹${r.dueAmount}` : 'Paid ✓'}
            </span>
          </div>
          <p class="text-slate-600">Total: ₹${r.totalFee} • Paid: ₹${r.paidAmount} (${esc(r.paymentMode)}) ${r.note ? `• ${esc(r.note)}` : ''}</p>
          ${r.dueAmount > 0 ? `
            <div class="flex gap-1.5 pt-1">
              <input type="number" id="collect-${r._id}" value="${r.dueAmount}" class="w-24 p-1.5 border rounded-lg font-bold" />
              <button onclick="collectBakaya('${r._id}')" class="bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg">+ Collect Bakaya</button>
            </div>
          ` : ''}
          <div class="flex justify-between items-center pt-1 border-t">
            <a href="${buildWhatsAppBillUrl(r.phone, waText)}" target="_blank" class="bg-emerald-500 text-white px-3 py-1 rounded-lg font-bold"><i class="fa-brands fa-whatsapp mr-1"></i>Send Bill</a>
            <button onclick="deleteItem('/api/erp/records/${r._id}')" class="text-red-600 font-bold px-2 py-1"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {}
};

document.getElementById('record-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiFetch('/api/erp/records', {
      method: 'POST',
      body: JSON.stringify({
        phone: document.getElementById('rec-phone').value.trim(),
        studentName: document.getElementById('rec-name').value.trim(),
        department: document.getElementById('rec-dept').value,
        monthLabel: document.getElementById('rec-month').value.trim(),
        totalFee: Number(document.getElementById('rec-total').value) || 0,
        paidAmount: Number(document.getElementById('rec-paid').value) || 0,
        paymentMode: document.getElementById('rec-mode').value,
        note: document.getElementById('rec-note').value.trim()
      })
    });
    showToast('✅ Record saved!'); e.target.reset(); loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
});

window.collectBakaya = async function (id) {
  const amt = Number(document.getElementById(`collect-${id}`).value) || 0;
  if (amt <= 0) return;
  try {
    await apiFetch(`/api/erp/records/${id}`, { method: 'PUT', body: JSON.stringify({ addPayment: amt }) });
    showToast(`✅ ₹${amt} Jama ho gaya!`); loadAllAdminData();
  } catch (err) { showToast(err.message, true); }
};

// 6. QR CAMERA SCANNER, ATTENDANCE & GATEPASS
window.manualScanPunch = async function (overrideQuery = null) {
  const query = (overrideQuery || document.getElementById('scan-query-input').value).trim();
  if (!query) return showToast('STU-ID ya Phone daalein', true);
  try {
    const res = await apiFetch('/api/erp/logs/scan', {
      method: 'POST',
      body: JSON.stringify({
        query,
        department: document.getElementById('scan-dept').value,
        logType: document.getElementById('scan-type').value,
        detail: document.getElementById('scan-detail').value.trim()
      })
    });
    playBeep();
    showToast('✅ ' + res.message);
    document.getElementById('scan-query-input').value = '';
    loadLogsTab(); loadErpSummary();
  } catch (err) { showToast('❌ ' + err.message, true); }
};

window.startQrScanner = async function () {
  if (typeof Html5Qrcode === 'undefined') return showToast('QR Library load nahi hui', true);
  try {
    html5QrCode = new Html5Qrcode('qr-reader');
    document.getElementById('stop-qr-btn').classList.remove('hidden');
    await html5QrCode.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        const now = Date.now();
        if (now - lastScanLock < 3000) return;
        lastScanLock = now;
        manualScanPunch(decodedText);
      }
    );
  } catch (err) { showToast('Camera permission error: ' + err, true); }
};

window.stopQrScanner = async function () {
  if (html5QrCode) {
    try { await html5QrCode.stop(); html5QrCode.clear(); } catch (e) {}
    html5QrCode = null;
  }
  document.getElementById('stop-qr-btn').classList.add('hidden');
};

window.loadLogsTab = async function () {
  try {
    const logs = await apiFetch('/api/erp/logs');
    const box = document.getElementById('logs-admin-list');
    box.innerHTML = logs.length ? logs.map(l => `
      <div class="p-3 rounded-xl border bg-slate-50 flex flex-wrap justify-between items-center gap-2 text-xs">
        <div>
          <span class="font-extrabold text-indigo-700">${esc(l.logType)}</span> • <strong>${esc(l.studentName)}</strong> (${esc(l.studentCode || l.phone)})
          <p class="text-slate-600">${esc(l.department)} • ${esc(l.detail)} • ${esc(l.dateStr)}</p>
        </div>
        <div class="flex gap-1.5 items-center">
          ${l.logType === 'Gatepass' ? `
            <select onchange="updateLogStatus('${l._id}', this.value)" class="p-1 border rounded bg-white font-bold">
              <option value="Pending" ${l.status === 'Pending' ? 'selected' : ''}>🟡 Pending</option>
              <option value="Approved" ${l.status === 'Approved' ? 'selected' : ''}>🟢 Approved</option>
              <option value="Returned" ${l.status === 'Returned' ? 'selected' : ''}>🏠 Returned</option>
              <option value="Rejected" ${l.status === 'Rejected' ? 'selected' : ''}>🔴 Rejected</option>
            </select>
          ` : `<span class="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">${esc(l.status)}</span>`}
          <button onclick="deleteItem('/api/erp/logs/${l._id}')" class="text-red-600 px-2 py-1"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    `).join('') : `<p class="text-xs text-slate-400">Abhi koi log nahi hai.</p>`;
  } catch (e) {}
};

window.updateLogStatus = async (id, status) => {
  await apiFetch(`/api/erp/logs/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
  showToast('✅ Gatepass updated!'); loadLogsTab(); loadErpSummary();
};

// 7. RESTAURANT KOT & MENU
window.loadRestaurantAdminTab = async function () {
  try {
    const [orders, menu] = await Promise.all([apiFetch('/api/erp/orders'), apiFetch('/api/erp/menu/all')]);
    document.getElementById('kot-orders-list').innerHTML = orders.length ? orders.map(o => `
      <div class="bg-white p-4 rounded-2xl border shadow-sm space-y-2 text-xs">
        <div class="flex justify-between items-start">
          <div><span class="bg-amber-400 text-slate-900 font-extrabold px-2 py-0.5 rounded-full">${esc(o.orderNo)}</span> <strong class="ml-1 text-sm">${esc(o.customerName)}</strong><p class="text-indigo-700 font-bold mt-0.5">${esc(o.orderType)} • ${esc(o.locationDetail)}</p></div>
          <span class="font-extrabold text-base text-emerald-700">₹${o.totalAmount}</span>
        </div>
        <p class="text-slate-600">${o.items.map(i => `${esc(i.name)} x${i.qty}`).join(', ')}</p>
        <div class="flex flex-wrap gap-1.5 items-center pt-1">
          <select onchange="updateOrderAdmin('${o._id}', { status: this.value })" class="p-1.5 border rounded-lg font-bold bg-slate-50">
            <option value="Preparing" ${o.status === 'Preparing' ? 'selected' : ''}>🍳 Preparing</option>
            <option value="Ready" ${o.status === 'Ready' ? 'selected' : ''}>🔔 Ready</option>
            <option value="Delivered" ${o.status === 'Delivered' ? 'selected' : ''}>✅ Delivered</option>
            <option value="Cancelled" ${o.status === 'Cancelled' ? 'selected' : ''}>❌ Cancelled</option>
          </select>
          <select onchange="updateOrderAdmin('${o._id}', { paymentStatus: this.value })" class="p-1.5 border rounded-lg font-bold bg-slate-50">
            <option value="Unpaid" ${o.paymentStatus === 'Unpaid' ? 'selected' : ''}>🔴 Unpaid (${esc(o.paymentMode)})</option>
            <option value="Paid" ${o.paymentStatus === 'Paid' ? 'selected' : ''}>🟢 Paid</option>
          </select>
          <button onclick="deleteItem('/api/erp/orders/${o._id}')" class="text-red-600 px-2 py-1 ml-auto"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    `).join('') : `<p class="text-xs text-slate-400">Abhi koi food order nahi hai.</p>`;

    document.getElementById('menu-admin-list').innerHTML = menu.map(m => `
      <div class="p-3 rounded-xl border bg-slate-50 flex justify-between items-center text-xs">
        <div><p class="font-bold">${esc(m.name)}</p><p class="text-slate-500">${esc(m.category)} • ₹${m.price}</p></div>
        <button onclick="deleteItem('/api/erp/menu/${m._id}')" class="text-red-600 px-2"><i class="fa-solid fa-trash"></i></button>
      </div>
    `).join('');
  } catch (e) {}
};

window.updateOrderAdmin = async (id, body) => {
  await apiFetch(`/api/erp/orders/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  showToast('✅ Order updated!'); loadErpSummary();
};

document.getElementById('menu-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  await apiFetch('/api/erp/menu', {
    method: 'POST',
    body: JSON.stringify({
      name: document.getElementById('menu-name').value.trim(),
      category: document.getElementById('menu-cat').value,
      price: Number(document.getElementById('menu-price').value) || 0,
      imageUrl: document.getElementById('menu-img').value.trim()
    })
  });
  showToast('✅ Dish added!'); e.target.reset(); loadRestaurantAdminTab();
});

// 8. EXPENSES, RASHAN & STAFF
window.loadExpensesTab = async function () {
  try {
    const list = await apiFetch('/api/erp/expenses');
    document.getElementById('expenses-admin-list').innerHTML = list.length ? list.map(ex => `
      <div class="bg-white p-3.5 rounded-xl border flex justify-between items-center text-xs">
        <div>
          <p class="font-bold text-slate-900">${esc(ex.title)} <span class="text-indigo-600">(${esc(ex.category)})</span></p>
          <p class="text-slate-500">${esc(ex.dateStr)} • ${esc(ex.department)} ${ex.vendorOrStaffName ? `• ${esc(ex.vendorOrStaffName)}` : ''}</p>
        </div>
        <div class="text-right">
          <p class="font-extrabold text-amber-700">₹${ex.amount}</p>
          ${ex.dueAmount > 0 ? `<p class="text-[10px] text-rose-600 font-bold">Udhar: ₹${ex.dueAmount}</p>` : ''}
          <button onclick="deleteItem('/api/erp/expenses/${ex._id}')" class="text-red-500 text-[11px] mt-1">Delete</button>
        </div>
      </div>
    `).join('') : `<p class="text-xs text-slate-400">Koi expense entry nahi hai.</p>`;
  } catch (e) {}
};

document.getElementById('expense-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amt = Number(document.getElementById('exp-amount').value) || 0;
  const paidRaw = document.getElementById('exp-paid').value;
  await apiFetch('/api/erp/expenses', {
    method: 'POST',
    body: JSON.stringify({
      title: document.getElementById('exp-title').value.trim(),
      category: document.getElementById('exp-cat').value,
      department: document.getElementById('exp-dept').value,
      vendorOrStaffName: document.getElementById('exp-vendor').value.trim(),
      amount: amt,
      paidAmount: paidRaw !== '' ? Number(paidRaw) : amt,
      dateStr: document.getElementById('exp-date').value || new Date().toISOString().slice(0, 10),
      note: document.getElementById('exp-note').value.trim()
    })
  });
  showToast('✅ Expense saved!'); e.target.reset(); loadAllAdminData();
});

// 9. MOCK TESTS BUILDER
window.addQuestionRow = function () {
  const box = document.getElementById('tst-questions-builder');
  const idx = box.children.length + 1;
  const div = document.createElement('div');
  div.className = 'p-3 rounded-xl border bg-slate-50 space-y-2 tst-q-row';
  div.innerHTML = `
    <input type="text" class="w-full p-2 border rounded-lg text-xs tst-q" required placeholder="Question ${idx} *" />
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <input type="text" class="p-2 border rounded-lg text-xs tst-opt0" required placeholder="Option A *" />
      <input type="text" class="p-2 border rounded-lg text-xs tst-opt1" required placeholder="Option B *" />
      <input type="text" class="p-2 border rounded-lg text-xs tst-opt2" required placeholder="Option C *" />
      <input type="text" class="p-2 border rounded-lg text-xs tst-opt3" required placeholder="Option D *" />
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <select class="p-2 border rounded-lg text-xs bg-white tst-ans"><option value="0">Correct: A</option><option value="1">Correct: B</option><option value="2">Correct: C</option><option value="3">Correct: D</option></select>
      <input type="text" class="p-2 border rounded-lg text-xs tst-exp" placeholder="Short Explanation (Optional)" />
    </div>
  `;
  box.appendChild(div);
};

window.loadTestsAdminTab = async function () {
  const builder = document.getElementById('tst-questions-builder');
  if (builder && builder.children.length === 0) addQuestionRow();
  try {
    const tests = await apiFetch('/api/erp/tests/admin');
    document.getElementById('tests-admin-list').innerHTML = tests.map(t => `
      <div class="bg-white p-4 rounded-2xl border space-y-1 text-xs">
        <div class="flex justify-between"><h4 class="font-bold text-sm">${esc(t.title)}</h4><span class="bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-bold">${esc(t.examType)}</span></div>
        <p class="text-slate-500">${t.questions.length} Qs • ${t.durationMinutes} Mins • ${t.submissions.length} Attempts</p>
        <button onclick="deleteItem('/api/erp/tests/admin/${t._id}')" class="text-red-600 font-bold pt-1">Delete Test</button>
      </div>
    `).join('');
  } catch (e) {}
};

document.getElementById('test-create-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rows = [...document.querySelectorAll('.tst-q-row')];
  const questions = rows.map(r => ({
    q: r.querySelector('.tst-q').value.trim(),
    options: [r.querySelector('.tst-opt0').value.trim(), r.querySelector('.tst-opt1').value.trim(), r.querySelector('.tst-opt2').value.trim(), r.querySelector('.tst-opt3').value.trim()],
    correctIdx: Number(r.querySelector('.tst-ans').value),
    explanation: r.querySelector('.tst-exp').value.trim()
  }));
  await apiFetch('/api/erp/tests/admin', {
    method: 'POST',
    body: JSON.stringify({
      title: document.getElementById('tst-title').value.trim(),
      examType: document.getElementById('tst-exam').value,
      durationMinutes: Number(document.getElementById('tst-mins').value) || 15,
      scholarshipOffer: document.getElementById('tst-offer').value.trim(),
      questions
    })
  });
  showToast('✅ Mock Test Published!');
  e.target.reset();
  document.getElementById('tst-questions-builder').innerHTML = '';
  addQuestionRow();
  loadTestsAdminTab();
});
