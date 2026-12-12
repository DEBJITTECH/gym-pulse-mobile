const PLAN_FEES = { Monthly: 1500, Quarterly: 4000, Annual: 14000, 'PT Pro': 5500 };

const state = {
  data: null,
  activeScreen: 'home',
  attFilter: 'all',
  feeFilter: 'all',
  ledgerFilter: 'all',
  selectedMonth: '',
  payingMemberId: null,
  profileMemberId: null,
  composeMemberId: null
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fmtMoney(val) {
  const cur = state.data?.settings?.currency || '₹';
  return `${cur}${Number(val || 0).toLocaleString('en-IN')}`;
}

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2600);
}

async function apiPost(url, body = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}

function switchScreen(screen) {
  state.activeScreen = screen;
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${screen}`));
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.nav === screen));
  if (screen === 'profit') drawProfitChart();
}

function setAttendanceRing(pct) {
  const fg = $('home-att-ring');
  const r = Number(fg.getAttribute('r'));
  const circ = 2 * Math.PI * r;
  fg.style.strokeDasharray = `${circ}`;
  fg.style.strokeDashoffset = `${circ * (1 - Math.max(0, Math.min(100, pct)) / 100)}`;
}

function openMemberProfile(memberId) {
  const m = state.data?.members?.find((x) => x.id === memberId);
  if (!m) return;
  state.profileMemberId = memberId;

  $('prof-sheet-title').textContent = m.name;
  $('prof-sheet-meta').innerHTML = `
    <div><b>ID:</b> ${escapeHtml(m.id)} &bull; <b>Plan:</b> ${escapeHtml(m.plan)} (${fmtMoney(m.monthlyFee)})</div>
    <div><b>Phone:</b> ${escapeHtml(m.phone)}</div>
    <div><b>Due Date:</b> ${escapeHtml(m.dueDate)} &bull; <span class="tag ${m.feeStatus}">${m.feeStatus.replace('_', ' ')}</span></div>
    <div><b>Workout Streak:</b> ${m.streakDays} days &bull; <b>Last Visit:</b> ${m.lastCheckInDate || 'Never'}</div>
  `;

  const btnIn = $('prof-btn-checkin');
  btnIn.disabled = m.checkedInToday;
  btnIn.textContent = m.checkedInToday ? 'Checked In ✓' : 'Check In Now';

  const allPayments = state.data?.profit?.payments || [];
  const memberPayments = allPayments.filter((p) => p.memberId === m.id);
  $('prof-sheet-payments').innerHTML = memberPayments.length
    ? memberPayments
        .map(
          (p) => `
          <div class="member-card">
            <div class="mem-meta">${p.date} · ${p.method}</div>
            <strong class="emerald">+${fmtMoney(p.amount)}</strong>
          </div>
        `
        )
        .join('')
    : '<div class="muted-xs">No payments recorded in selected month.</div>';

  $('sheet-profile').classList.remove('hidden');
}

function buildLocalPreviewMessage(m, type) {
  const gym = state.data?.settings?.gymName || 'IronPulse Fitness';
  const cur = state.data?.settings?.currency || '₹';
  const first = m.name.split(' ')[0];
  if (type === 'fee_overdue') {
    return `Hi ${first}! Reminder from *${gym}*: Your *${m.plan}* fee of *${cur}${m.monthlyFee}* was due on *${m.dueDate}* (${m.overdueDays || 1} day(s) overdue). Please renew via UPI or Cash at the desk!`;
  }
  if (type === 'absent_streak') {
    return `Hey ${first}! We missed you at *${gym}* — it's been *${m.daysSinceVisit} days* since your last workout. Drop by today's session and keep your streak alive!`;
  }
  return `Hi ${first}! Friendly reminder from *${gym}*: Your *${m.plan}* fee (*${cur}${m.monthlyFee}*) is due on *${m.dueDate}*. Pay anytime via UPI or at the desk!`;
}

function openWhatsAppComposer(memberId, defaultType) {
  const m = state.data?.members?.find((x) => x.id === memberId);
  if (!m) return;
  state.composeMemberId = memberId;
  const tone = defaultType || (m.feeStatus === 'overdue' ? 'fee_overdue' : m.feeStatus === 'due_soon' ? 'fee_due' : 'absent_streak');

  $('wa-comp-target').textContent = `To: ${m.name} (${m.phone})`;
  document.querySelectorAll('#wa-tone-pills .fpill').forEach((p) => p.classList.toggle('active', p.dataset.wtype === tone));
  $('wa-comp-text').value = buildLocalPreviewMessage(m, tone);
  $('sheet-wa-compose').classList.remove('hidden');
}

function openCollectPaySheet(memberId) {
  const m = state.data?.members?.find((x) => x.id === memberId);
  if (!m) return;
  state.payingMemberId = m.id;
  $('pay-member-label').textContent = `${m.name} (${m.plan})`;
  $('pay-amount').value = m.monthlyFee;
  $('sheet-pay').classList.remove('hidden');
}

function renderHome() {
  const d = state.data;
  if (!d) return;
  const k = d.kpis;

  $('hdr-gym-name').textContent = d.settings.gymName;
  $('hdr-date').textContent = `${d.today} · Mobile GymOps`;
  $('home-checked-in').textContent = k.checkedInCount;
  $('home-total-members').textContent = k.totalMembers;
  $('home-att-pct').textContent = `${k.attendanceRatePct}%`;
  setAttendanceRing(k.attendanceRatePct);

  $('home-gross').textContent = fmtMoney(k.monthGrossProfit);
  $('home-net').textContent = `Net: ${fmtMoney(k.monthNetProfit)}`;
  const dueTotal = k.overdueCount + k.dueSoonCount;
  $('home-overdue').textContent = dueTotal;
  $('home-receivable').textContent = `${fmtMoney(k.pendingReceivables)} pending`;
  $('home-absent').textContent = k.absentCount;
  $('home-collection').textContent = `${d.profit.collectionRatePct}%`;

  const badge = $('nav-fees-badge');
  if (dueTotal > 0) {
    badge.textContent = dueTotal;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  // Needs Attention Today (Overdue, Due Soon, or Absent 4+ days)
  const urgent = d.members.filter(
    (m) => m.feeStatus === 'overdue' || m.feeStatus === 'due_soon' || (!m.checkedInToday && m.daysSinceVisit >= 4)
  );
  const attList = $('home-attention-list');
  if (!urgent.length) {
    attList.innerHTML = '<div class="muted-xs">All members are paid up and active!</div>';
  } else {
    attList.innerHTML = urgent
      .slice(0, 3)
      .map((m) => {
        const badgeTxt =
          m.feeStatus === 'overdue'
            ? `${m.overdueDays}d overdue`
            : m.feeStatus === 'due_soon'
              ? `Due in ${m.daysLeft}d`
              : `Absent ${m.daysSinceVisit}d`;
        const tagCls = m.feeStatus === 'paid' ? 'due_soon' : m.feeStatus;
        return `
          <div class="member-card tappable" data-profile="${m.id}">
            <div class="mem-left">
              <div class="avatar" style="background:${m.color}">${escapeHtml(m.name.slice(0, 2).toUpperCase())}</div>
              <div>
                <div class="mem-name">${escapeHtml(m.name)}</div>
                <div class="mem-meta">${fmtMoney(m.monthlyFee)} · <span class="tag ${tagCls}">${badgeTxt}</span></div>
              </div>
            </div>
            <div class="mem-actions">
              <button class="btn-wa-sm" data-wa="${m.id}">Remind</button>
              <button class="btn-pay" data-pay="${m.id}">Pay</button>
            </div>
          </div>
        `;
      })
      .join('');
    bindCardDelegates(attList);
  }

  const memberMap = new Map(d.members.map((m) => [m.id, m]));
  const recentEl = $('home-recent-checkins');
  if (!d.todayAttendance.length) {
    recentEl.innerHTML = '<div class="muted-xs">No check-ins recorded today yet.</div>';
  } else {
    recentEl.innerHTML = d.todayAttendance
      .slice(0, 4)
      .map((a) => {
        const m = memberMap.get(a.memberId);
        if (!m) return '';
        const initials = m.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
        return `
          <div class="member-card tappable" data-profile="${m.id}">
            <div class="mem-left">
              <div class="avatar" style="background:${m.color}">${escapeHtml(initials)}</div>
              <div>
                <div class="mem-name">${escapeHtml(m.name)}</div>
                <div class="mem-meta">${a.checkInTime} · ${a.sessionType} · ${a.method}</div>
              </div>
            </div>
            <span class="tag paid">${m.streakDays}d streak</span>
          </div>
        `;
      })
      .join('');
    bindCardDelegates(recentEl);
  }
}

function bindCardDelegates(container) {
  container.querySelectorAll('[data-profile]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openMemberProfile(card.dataset.profile);
    });
  });
  container.querySelectorAll('[data-wa]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openWhatsAppComposer(btn.dataset.wa, btn.dataset.type);
    });
  });
  container.querySelectorAll('[data-pay]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openCollectPaySheet(btn.dataset.pay);
    });
  });
}

function renderAttendance() {
  const d = state.data;
  if (!d) return;
  const q = $('att-search').value.trim().toLowerCase();

  const list = d.members.filter((m) => {
    if (state.attFilter === 'pending' && m.checkedInToday) return false;
    if (state.attFilter === 'done' && !m.checkedInToday) return false;
    if (q && !`${m.name} ${m.id} ${m.plan}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const el = $('att-member-list');
  el.innerHTML = list.length
    ? list
        .map((m) => {
          const initials = m.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
          return `
        <div class="member-card tappable" data-profile="${m.id}">
          <div class="mem-left">
            <div class="avatar" style="background:${m.color}">${escapeHtml(initials)}</div>
            <div>
              <div class="mem-name">${escapeHtml(m.name)} <span class="muted-xs">(${m.id})</span></div>
              <div class="mem-meta">${escapeHtml(m.plan)} · ${m.streakDays}d streak · <span class="tag ${m.feeStatus}">${m.feeStatus.replace('_', ' ')}</span></div>
            </div>
          </div>
          <div class="mem-actions">
            <button class="btn-checkin ${m.checkedInToday ? 'done' : ''}" data-checkin="${m.id}" ${m.checkedInToday ? 'disabled' : ''}>
              ${m.checkedInToday ? 'In ✓' : 'Check In'}
            </button>
          </div>
        </div>
      `;
        })
        .join('')
    : '<div class="muted-xs">No matching members found.</div>';

  bindCardDelegates(el);
  el.querySelectorAll('[data-checkin]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        const res = await apiPost('/api/attendance/checkin', {
          memberId: btn.dataset.checkin,
          sessionType: $('session-select').value,
          method: '1-Tap'
        });
        showToast(res.duplicate ? 'Already checked in today' : `Checked in ${res.member.name}!`);
        await loadDashboard();
      } catch (err) {
        showToast(err.message);
      }
    });
  });
}

function renderFeesAndAlerts() {
  const d = state.data;
  if (!d) return;

  const unpaid = d.members.filter((m) => m.feeStatus === 'overdue' || m.feeStatus === 'due_soon');
  const pendingSum = unpaid.reduce((a, m) => a + m.monthlyFee, 0);
  $('fees-pending-summary').textContent = `${fmtMoney(pendingSum)} pending across ${unpaid.length} members`;

  const q = $('fee-search').value.trim().toLowerCase();
  const list = d.members.filter((m) => {
    if (state.feeFilter === 'overdue' && m.feeStatus !== 'overdue') return false;
    if (state.feeFilter === 'due_soon' && m.feeStatus !== 'due_soon') return false;
    if (state.feeFilter === 'absent' && (m.checkedInToday || m.daysSinceVisit < 4)) return false;
    if (state.feeFilter === 'paid' && m.feeStatus !== 'paid') return false;
    if (q && !`${m.name} ${m.id} ${m.plan}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const feeListEl = $('fee-member-list');
  feeListEl.innerHTML = list.length
    ? list
        .map((m) => {
          const dueTxt =
            m.feeStatus === 'overdue'
              ? `${m.overdueDays}d overdue`
              : m.feeStatus === 'due_soon'
                ? `Due in ${m.daysLeft}d`
                : `Due ${m.dueDate}`;
          const alertType =
            state.feeFilter === 'absent'
              ? 'absent_streak'
              : m.feeStatus === 'overdue'
                ? 'fee_overdue'
                : m.feeStatus === 'due_soon'
                  ? 'fee_due'
                  : 'absent_streak';
          return `
        <div class="member-card tappable" data-profile="${m.id}">
          <div class="mem-left">
            <div class="avatar" style="background:${m.color}">${escapeHtml(m.name.slice(0, 2).toUpperCase())}</div>
            <div>
              <div class="mem-name">${escapeHtml(m.name)}</div>
              <div class="mem-meta">${fmtMoney(m.monthlyFee)} · ${m.plan} · <span class="tag ${m.feeStatus}">${dueTxt}</span></div>
            </div>
          </div>
          <div class="mem-actions">
            <button class="btn-wa-sm" data-wa="${m.id}" data-type="${alertType}">Remind</button>
            <button class="btn-pay" data-pay="${m.id}">Pay</button>
          </div>
        </div>
      `;
        })
        .join('')
    : '<div class="muted-xs">No members match this filter.</div>';

  bindCardDelegates(feeListEl);

  $('wa-log-count').textContent = `${d.recentAlerts.length} logged`;
  $('wa-alert-history').innerHTML = d.recentAlerts.length
    ? d.recentAlerts
        .slice(0, 6)
        .map(
          (a) => `
          <div class="member-card">
            <div>
              <div class="mem-name">${escapeHtml(a.memberName)} <span class="muted-xs">(${a.type.replace('_', ' ')})</span></div>
              <div class="mem-meta">${new Date(a.timestamp).toLocaleTimeString()} · ${a.mode === 'cloud_api' ? 'Cloud API' : 'WhatsApp Link'}</div>
            </div>
            <a href="${a.waLink}" target="_blank" class="btn-wa-sm" style="text-decoration:none;">Open &nearr;</a>
          </div>
        `
        )
        .join('')
    : '<div class="muted-xs">No reminders sent yet. Tap Remind on any member above.</div>';
}

function renderProfit() {
  const d = state.data;
  if (!d) return;
  const p = d.profit;

  $('prof-gross').textContent = fmtMoney(p.grossRevenue);
  $('prof-margin').textContent = `${p.profitMarginPct}% Margin`;
  $('prof-expenses').textContent = fmtMoney(p.totalExpenses);
  $('prof-net').textContent = fmtMoney(p.netProfit);
  $('prof-projected').textContent = fmtMoney(p.projectedMonthEndGross);
  $('prof-coll-rate').textContent = `${p.collectionRatePct}% collected`;

  const totalRev = Math.max(1, p.grossRevenue);
  const upi = p.byMethod.UPI || 0;
  const card = p.byMethod.Card || 0;
  const cash = p.byMethod.Cash || 0;

  $('bar-upi').style.width = `${(upi / totalRev) * 100}%`;
  $('bar-card').style.width = `${(card / totalRev) * 100}%`;
  $('bar-cash').style.width = `${(cash / totalRev) * 100}%`;
  $('val-upi').textContent = fmtMoney(upi);
  $('val-card').textContent = fmtMoney(card);
  $('val-cash').textContent = fmtMoney(cash);

  let ledgerRows = [
    ...p.payments.map((x) => ({
      title: `${x.memberName} (${x.plan})`,
      sub: `${x.date} · ${x.method}`,
      amount: x.amount,
      positive: true
    })),
    ...p.expenses.map((x) => ({
      title: x.title,
      sub: `${x.date} · ${x.category}`,
      amount: x.amount,
      positive: false
    }))
  ].sort((a, b) => (b.sub > a.sub ? 1 : -1));

  if (state.ledgerFilter === 'income') ledgerRows = ledgerRows.filter((r) => r.positive);
  if (state.ledgerFilter === 'expense') ledgerRows = ledgerRows.filter((r) => !r.positive);

  $('profit-ledger').innerHTML = ledgerRows.length
    ? ledgerRows
        .map(
          (r) => `
          <div class="member-card">
            <div>
              <div class="mem-name">${escapeHtml(r.title)}</div>
              <div class="mem-meta">${escapeHtml(r.sub)}</div>
            </div>
            <strong class="${r.positive ? 'emerald' : 'crimson'}">${r.positive ? '+' : '-'}${fmtMoney(r.amount)}</strong>
          </div>
        `
        )
        .join('')
    : '<div class="muted-xs">No entries in this filter.</div>';

  drawProfitChart();
}

function formatShortMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
}

function fmtCompactMoney(v) {
  if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(v);
}

function drawProfitChart() {
  const canvas = $('profit-canvas');
  const trend = state.data?.profit?.trend;
  if (!canvas || !trend?.length) return;

  const rect = canvas.parentElement.getBoundingClientRect();
  if (!rect.width) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = rect.height;
  const pad = { top: 22, right: 14, bottom: 26, left: 36 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  ctx.clearRect(0, 0, w, h);
  const maxVal = Math.max(5000, ...trend.map((t) => Math.max(t.grossRevenue, t.expenses)));

  // Horizontal grid + Y-axis labels
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.fillStyle = '#64748b';
  ctx.font = '10px Inter, sans-serif';
  ctx.textAlign = 'left';
  for (let i = 0; i <= 2; i++) {
    const y = pad.top + (plotH * i) / 2;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
    const val = Math.round(maxVal * (1 - i / 2));
    ctx.fillText(fmtCompactMoney(val), 2, y + 3);
  }

  const groupW = plotW / trend.length;
  const barW = Math.min(22, groupW * 0.27);
  const barsMeta = [];
  const netPoints = [];

  trend.forEach((t, idx) => {
    const cx = pad.left + groupW * idx + groupW / 2;
    const revH = (t.grossRevenue / maxVal) * plotH;
    const expH = (t.expenses / maxVal) * plotH;
    const netY = pad.top + plotH - (Math.max(0, t.netProfit) / maxVal) * plotH;

    ctx.fillStyle = '#a3e635';
    ctx.fillRect(cx - barW - 2, pad.top + plotH - revH, barW, revH);

    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(cx + 2, pad.top + plotH - expH, barW, expH);

    // Value label above Gross bar
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fmtCompactMoney(t.grossRevenue), cx - barW / 2 - 2, pad.top + plotH - revH - 5);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter, sans-serif';
    ctx.fillText(formatShortMonth(t.month), cx, h - 6);

    netPoints.push({ x: cx, y: netY });
    barsMeta.push({ x1: cx - groupW / 2, x2: cx + groupW / 2, data: t });
  });

  // Net Profit trend line overlay
  ctx.beginPath();
  netPoints.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  netPoints.forEach((pt) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
  });

  canvas._barsMeta = barsMeta;
}

function setupProfitChartHover() {
  const canvas = $('profit-canvas');
  const tip = $('profit-tooltip');
  const inspect = (clientX) => {
    const meta = canvas._barsMeta;
    if (!meta) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const hit = meta.find((b) => x >= b.x1 && x <= b.x2);
    if (!hit) return;
    tip.classList.remove('hidden');
    tip.innerHTML = `
      <div><b>${formatShortMonth(hit.data.month)} (${hit.data.month})</b></div>
      <div style="color:#a3e635">Gross: ${fmtMoney(hit.data.grossRevenue)}</div>
      <div style="color:#f43f5e">Exp: ${fmtMoney(hit.data.expenses)}</div>
      <div style="color:#10b981">Net: ${fmtMoney(hit.data.netProfit)}</div>
    `;
  };
  canvas.addEventListener('mousemove', (e) => inspect(e.clientX));
  canvas.addEventListener('touchstart', (e) => e.touches[0] && inspect(e.touches[0].clientX), { passive: true });
  canvas.addEventListener('mouseleave', () => tip.classList.add('hidden'));
}

function populateMonthOptions() {
  const sel = $('profit-month-select');
  if (sel.options.length) return;
  const now = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    sel.appendChild(opt);
  }
  state.selectedMonth = sel.value;
}

async function loadDashboard() {
  populateMonthOptions();
  const month = state.selectedMonth || $('profit-month-select').value;
  const res = await fetch(`/api/dashboard?month=${encodeURIComponent(month)}`);
  state.data = await res.json();

  $('qr-member-select').innerHTML = state.data.members
    .map((m) => `<option value="${m.id}">${escapeHtml(m.name)} (${m.id})</option>`)
    .join('');

  renderHome();
  renderAttendance();
  renderFeesAndAlerts();
  renderProfit();
}

async function openBatchWhatsAppSheet() {
  try {
    const res = await apiPost('/api/alerts/whatsapp/batch', {});
    const listEl = $('wa-batch-list');
    if (!res.alerts.length) {
      listEl.innerHTML = '<div class="muted-xs">No overdue or due-soon members right now!</div>';
    } else {
      listEl.innerHTML = res.alerts
        .map(
          (a) => `
          <div class="member-card">
            <div>
              <div class="mem-name">${escapeHtml(a.memberName)}</div>
              <div class="mem-meta">${a.type.replace('_', ' ')} · ${a.phone}</div>
            </div>
            <a href="${a.waLink}" target="_blank" class="btn-wa" style="text-decoration:none;">Send &nearr;</a>
          </div>
        `
        )
        .join('');
    }
    $('sheet-wa-batch').classList.remove('hidden');
    await loadDashboard();
  } catch (err) {
    showToast(err.message);
  }
}

function bindEvents() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => switchScreen(el.dataset.nav));
  });

  document.querySelectorAll('[data-jump]').forEach((card) => {
    card.addEventListener('click', () => {
      const target = card.dataset.jump;
      if (target === 'profit') switchScreen('profit');
      else if (target === 'checkin') switchScreen('checkin');
      else if (target === 'fees-overdue') {
        state.feeFilter = 'overdue';
        document.querySelectorAll('#fee-filters .fpill').forEach((p) => p.classList.toggle('active', p.dataset.filter === 'overdue'));
        switchScreen('fees');
        renderFeesAndAlerts();
      } else if (target === 'fees-absent') {
        state.feeFilter = 'absent';
        document.querySelectorAll('#fee-filters .fpill').forEach((p) => p.classList.toggle('active', p.dataset.filter === 'absent'));
        switchScreen('fees');
        renderFeesAndAlerts();
      }
    });
  });

  $('btn-toggle-width').addEventListener('click', () => {
    $('phone-shell').classList.toggle('wide');
    drawProfitChart();
  });

  $('att-search').addEventListener('input', renderAttendance);
  $('fee-search').addEventListener('input', renderFeesAndAlerts);

  document.querySelectorAll('#att-filters .fpill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.attFilter = btn.dataset.filter;
      document.querySelectorAll('#att-filters .fpill').forEach((b) => b.classList.toggle('active', b === btn));
      renderAttendance();
    });
  });

  document.querySelectorAll('#fee-filters .fpill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.feeFilter = btn.dataset.filter;
      document.querySelectorAll('#fee-filters .fpill').forEach((b) => b.classList.toggle('active', b === btn));
      renderFeesAndAlerts();
    });
  });

  document.querySelectorAll('#ledger-filters .ltab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ledgerFilter = btn.dataset.lfilter;
      document.querySelectorAll('#ledger-filters .ltab').forEach((b) => b.classList.toggle('active', b === btn));
      renderProfit();
    });
  });

  // Member profile sheet actions
  $('prof-btn-checkin').addEventListener('click', async () => {
    if (!state.profileMemberId) return;
    try {
      const res = await apiPost('/api/attendance/checkin', { memberId: state.profileMemberId, method: '1-Tap' });
      $('sheet-profile').classList.add('hidden');
      showToast(res.duplicate ? 'Already checked in today' : `Checked in ${res.member.name}!`);
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });
  $('prof-btn-wa').addEventListener('click', () => {
    $('sheet-profile').classList.add('hidden');
    openWhatsAppComposer(state.profileMemberId);
  });
  $('prof-btn-pay').addEventListener('click', () => {
    $('sheet-profile').classList.add('hidden');
    openCollectPaySheet(state.profileMemberId);
  });

  // WhatsApp composer sheet
  document.querySelectorAll('#wa-tone-pills .fpill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.data?.members?.find((x) => x.id === state.composeMemberId);
      if (!m) return;
      document.querySelectorAll('#wa-tone-pills .fpill').forEach((p) => p.classList.toggle('active', p === btn));
      $('wa-comp-text').value = buildLocalPreviewMessage(m, btn.dataset.wtype);
    });
  });

  $('btn-wa-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard?.writeText($('wa-comp-text').value);
      showToast('Reminder copied to clipboard');
    } catch {
      showToast('Copy failed');
    }
  });

  $('btn-wa-send-now').addEventListener('click', async () => {
    const m = state.data?.members?.find((x) => x.id === state.composeMemberId);
    if (!m) return;
    try {
      const activeTone = document.querySelector('#wa-tone-pills .fpill.active')?.dataset?.wtype || 'fee_due';
      const customText = $('wa-comp-text').value.trim();
      const res = await apiPost('/api/alerts/whatsapp', { memberId: m.id, type: activeTone });
      const digits = m.phone.replace(/[^\d]/g, '');
      const url = customText ? `https://wa.me/${digits}?text=${encodeURIComponent(customText)}` : res.alert.waLink;
      $('sheet-wa-compose').classList.add('hidden');
      if (res.alert.mode === 'cloud_api') {
        showToast(`Cloud API sent to ${m.name}`);
      } else {
        window.open(url, '_blank');
        showToast(`Opened WhatsApp for ${m.name}`);
      }
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });

  // Add member sheet
  $('btn-quick-add-member').addEventListener('click', () => $('sheet-member').classList.remove('hidden'));
  $('new-mem-plan').addEventListener('change', (e) => {
    $('new-mem-fee').value = PLAN_FEES[e.target.value] || 1500;
  });
  $('btn-save-member').addEventListener('click', async () => {
    try {
      await apiPost('/api/members', {
        name: $('new-mem-name').value,
        phone: $('new-mem-phone').value,
        plan: $('new-mem-plan').value,
        monthlyFee: Number($('new-mem-fee').value)
      });
      $('new-mem-name').value = '';
      $('new-mem-phone').value = '';
      $('sheet-member').classList.add('hidden');
      showToast('Member added!');
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });

  $('btn-confirm-pay').addEventListener('click', async () => {
    try {
      const res = await apiPost('/api/payments', {
        memberId: state.payingMemberId,
        amount: Number($('pay-amount').value),
        method: $('pay-method').value,
        sendReceiptAlert: $('pay-send-wa').checked
      });
      $('sheet-pay').classList.add('hidden');
      showToast(`Recorded ${fmtMoney(res.payment.amount)} payment!`);
      if (res.receiptAlert?.mode === 'wa_link') {
        window.open(res.receiptAlert.waLink, '_blank');
      }
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });

  $('btn-add-expense').addEventListener('click', () => $('sheet-expense').classList.remove('hidden'));
  $('btn-save-expense').addEventListener('click', async () => {
    try {
      await apiPost('/api/expenses', {
        title: $('exp-title').value,
        amount: Number($('exp-amount').value),
        category: $('exp-category').value,
        month: state.selectedMonth
      });
      $('exp-title').value = '';
      $('exp-amount').value = '';
      $('sheet-expense').classList.add('hidden');
      showToast('Expense recorded!');
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });

  $('profit-month-select').addEventListener('change', (e) => {
    state.selectedMonth = e.target.value;
    void loadDashboard();
  });

  $('btn-export-csv').addEventListener('click', () => {
    window.open(`/api/finance/export?month=${encodeURIComponent(state.selectedMonth)}`, '_blank');
  });

  [$('btn-quick-qr'), $('btn-qr-scan-2')].forEach((b) =>
    b.addEventListener('click', () => $('sheet-qr').classList.remove('hidden'))
  );
  $('btn-qr-confirm').addEventListener('click', async () => {
    try {
      const res = await apiPost('/api/attendance/checkin', {
        memberId: $('qr-member-select').value,
        sessionType: $('session-select').value,
        method: 'QR Scan'
      });
      $('sheet-qr').classList.add('hidden');
      showToast(res.duplicate ? 'Already checked in today' : `QR Check-In: ${res.member.name}`);
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });

  $('btn-home-wa-batch').addEventListener('click', openBatchWhatsAppSheet);
  $('btn-batch-wa').addEventListener('click', openBatchWhatsAppSheet);

  $('btn-open-settings').addEventListener('click', () => {
    if (!state.data) return;
    $('set-gym-name').value = state.data.settings.gymName;
    $('set-currency').value = state.data.settings.currency;
    $('set-wa-cloud').checked = state.data.settings.whatsappCloudEnabled;
    $('sheet-settings').classList.remove('hidden');
  });

  $('btn-save-settings').addEventListener('click', async () => {
    try {
      await apiPost('/api/settings', {
        gymName: $('set-gym-name').value,
        currency: $('set-currency').value,
        whatsappCloudEnabled: $('set-wa-cloud').checked,
        whatsappPhoneNumberId: $('set-wa-phone-id').value,
        whatsappAccessToken: $('set-wa-token').value
      });
      $('sheet-settings').classList.add('hidden');
      showToast('Settings saved');
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
  });

  window.addEventListener('resize', drawProfitChart);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

setupProfitChartHover();
bindEvents();
void loadDashboard();
