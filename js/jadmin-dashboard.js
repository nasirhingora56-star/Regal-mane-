import { supabase, getStudioSettings } from './supabase-client.js';
import { timeToMinutes, minutesToTime, calculateWaitingTimes } from './slot-engine.js';

const todayStr = new Date().toISOString().split('T')[0];
let currentSettings = null;
let servicesData = [];
let appointmentsData = [];
let khataData = [];

export function initAdminTabs() {
  document.querySelectorAll('.rm-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.rm-tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.tab;
      ['queue', 'hours', 'services', 'khata'].forEach((sec) => {
        document.getElementById('tab-' + sec).style.display = sec === target ? 'grid' : 'none';
      });
    });
  });
}

export async function loadAdminAll() {
  currentSettings = await getStudioSettings();
  renderShopBadgeAndForm();

  const { data: srvs } = await supabase.from('services').select('*').order('sort_order', { ascending: true });
  servicesData = srvs || [];
  renderServices();

  const now = new Date();
  const nowStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  const { data: apps } = await supabase.from('appointments').select('*').eq('booking_date', todayStr).order('start_time', { ascending: true });
  appointmentsData = calculateWaitingTimes(apps || [], nowStr);
  renderQueue();

  const { data: kh } = await supabase.from('baki_khata').select('*').order('updated_at', { ascending: false });
  khataData = kh || [];
  renderKhata();
}

function renderShopBadgeAndForm() {
  const badge = document.getElementById('shopStatusBadge');
  const isClosed = currentSettings.is_emergency_closed;
  badge.textContent = isClosed ? 'CLOSED' : 'OPEN';
  badge.className = 'rm-badge ' + (isClosed ? 'rm-badge-closed' : 'rm-badge-open');

  document.getElementById('openTimeInput').value = currentSettings.open_time.slice(0, 5);
  document.getElementById('closeTimeInput').value = currentSettings.close_time.slice(0, 5);
  document.getElementById('weeklyOffInput').value = currentSettings.weekly_off_day === null ? '' : String(currentSettings.weekly_off_day);
  document.getElementById('chairsInput').value = currentSettings.total_chairs;
  document.getElementById('emergencyCloseInput').checked = Boolean(currentSettings.is_emergency_closed);
  document.getElementById('closureReasonInput').value = currentSettings.closure_reason || '';
}

function renderServices() {
  const select = document.getElementById('wiService');
  const activeServices = servicesData.filter((s) => s.is_active);
  select.innerHTML = activeServices
    .map((s) => `<option value="${s.id}">${s.name} — ₹${s.price} (${s.duration_minutes}m)</option>`)
    .join('');

  const list = document.getElementById('servicesList');
  list.innerHTML = servicesData
    .map((s) => `
      <div class="rm-row-item">
        <div>
          <strong>${s.name}</strong> ${s.name_gu ? `(${s.name_gu})` : ''}<br/>
          <small>${s.duration_minutes} mins · Status: ${s.is_active ? 'Active' : 'Hidden'}</small>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <input type="number" value="${s.price}" id="price-${s.id}" class="rm-input" style="width:95px;min-height:40px;" />
          <button class="rm-btn rm-btn-primary" style="min-height:40px;padding:6px 10px;" onclick="window.updateServicePrice('${s.id}')">Save</button>
          <button class="rm-btn rm-btn-outline" style="min-height:40px;padding:6px 10px;" onclick="window.toggleService('${s.id}', ${!s.is_active})">${s.is_active ? 'Hide' : 'Show'}</button>
          <button class="rm-btn rm-btn-danger" style="min-height:40px;padding:6px 10px;" onclick="window.deleteService('${s.id}')">Del</button>
        </div>
      </div>
    `)
    .join('');
}

window.updateServicePrice = async (id) => {
  const newPrice = Number(document.getElementById('price-' + id).value);
  await supabase.from('services').update({ price: newPrice }).eq('id', id);
  await loadAdminAll();
};

window.toggleService = async (id, nextActive) => {
  await supabase.from('services').update({ is_active: nextActive }).eq('id', id);
  await loadAdminAll();
};

window.deleteService = async (id) => {
  await supabase.from('services').delete().eq('id', id);
  await loadAdminAll();
};

function renderQueue() {
  const list = document.getElementById('liveQueueList');
  document.getElementById('activeCountBadge').textContent = `${appointmentsData.length} Active`;

  if (!appointmentsData.length) {
    list.innerHTML = '<p style="color:var(--text-muted);">No active customers in queue today.</p>';
    return;
  }

  list.innerHTML = appointmentsData
    .map((a) => `
      <div class="rm-row-item">
        <div>
          <strong>${a.customer_name}</strong> (${a.source})<br/>
          <small>${a.service_name} · ${a.start_time.slice(0, 5)} - ${a.end_time.slice(0, 5)} · Wait: ${a.waitMinutes}m</small>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="rm-badge ${a.status === 'in_chair' ? 'rm-badge-chair' : 'rm-badge-waiting'}">${a.status.toUpperCase()}</span>
          ${a.status === 'waiting' ? `<button class="rm-btn rm-btn-gold" style="min-height:38px;padding:6px 10px;" onclick="window.setAppStatus('${a.id}','in_chair')">In Chair</button>` : ''}
          <button class="rm-btn rm-btn-primary" style="min-height:38px;padding:6px 10px;" onclick="window.setAppStatus('${a.id}','completed')">Done</button>
        </div>
      </div>
    `)
    .join('');
}

window.setAppStatus = async (id, status) => {
  await supabase.from('appointments').update({ status }).eq('id', id);
  await loadAdminAll();
};

document.getElementById('walkInForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const srv = servicesData.find((s) => s.id === document.getElementById('wiService').value);
  if (!srv) return;

  const now = new Date();
  const startMins = now.getHours() * 60 + now.getMinutes();
  const lastEnd = appointmentsData.reduce((maxM, item) => Math.max(maxM, timeToMinutes(item.end_time)), startMins);
  const chairsBusy = appointmentsData.filter((x) => x.status === 'in_chair').length;
  const actualStart = chairsBusy < currentSettings.total_chairs ? startMins : lastEnd;
  const actualEnd = actualStart + srv.duration_minutes;

  await supabase.from('appointments').insert({
    customer_name: document.getElementById('wiName').value.trim(),
    customer_phone: document.getElementById('wiPhone').value.trim(),
    service_id: srv.id,
    service_name: srv.name,
    service_price: srv.price,
    booking_date: todayStr,
    start_time: minutesToTime(actualStart),
    end_time: minutesToTime(actualEnd),
    source: 'walk_in',
    status: chairsBusy < currentSettings.total_chairs ? 'in_chair' : 'waiting',
  });

  e.target.reset();
  await loadAdminAll();
});

document.getElementById('settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const offVal = document.getElementById('weeklyOffInput').value;
  await supabase
    .from('studio_settings')
    .update({
      open_time: document.getElementById('openTimeInput').value,
      close_time: document.getElementById('closeTimeInput').value,
      weekly_off_day: offVal === '' ? null : Number(offVal),
      total_chairs: Number(document.getElementById('chairsInput').value),
      is_emergency_closed: document.getElementById('emergencyCloseInput').checked,
      closure_reason: document.getElementById('closureReasonInput').value.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  await loadAdminAll();
});

document.getElementById('addServiceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await supabase.from('services').insert({
    name: document.getElementById('srvName').value.trim(),
    name_gu: document.getElementById('srvNameGu').value.trim() || null,
    price: Number(document.getElementById('srvPrice').value),
    duration_minutes: Number(document.getElementById('srvDuration').value),
    is_active: true,
  });
  e.target.reset();
  await loadAdminAll();
});

function renderKhata() {
  const list = document.getElementById('khataList');
  if (!khataData.length) {
    list.innerHTML = '<p style="color:var(--text-muted);">No Baki Khata records yet.</p>';
    return;
  }
  list.innerHTML = khataData
    .map((k) => {
      const pending = Number(k.pending_amount ?? (k.total_amount - k.paid_amount));
      return `
        <div class="rm-row-item">
          <div>
            <strong>${k.customer_name}</strong> · ${k.customer_phone}<br/>
            <small>Total: ₹${k.total_amount} | Paid: ₹${k.paid_amount} | <strong>Baki: ₹${pending}</strong></small>
            ${k.note ? `<br/><small>${k.note}</small>` : ''}
          </div>
          <button class="rm-btn rm-btn-gold" style="min-height:38px;padding:6px 10px;" onclick="window.markKhataPaid('${k.id}', ${k.total_amount})">Settle Full</button>
        </div>
      `;
    })
    .join('');
}

window.markKhataPaid = async (id, totalAmt) => {
  await supabase.from('baki_khata').update({ paid_amount: totalAmt, updated_at: new Date().toISOString() }).eq('id', id);
  await loadAdminAll();
};

document.getElementById('khataForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await supabase.from('baki_khata').insert({
    customer_name: document.getElementById('khName').value.trim(),
    customer_phone: document.getElementById('khPhone').value.trim(),
    total_amount: Number(document.getElementById('khTotal').value),
    paid_amount: Number(document.getElementById('khPaid').value),
    note: document.getElementById('khNote').value.trim() || null,
  });
  e.target.reset();
  await loadAdminAll();
});
                                                       
