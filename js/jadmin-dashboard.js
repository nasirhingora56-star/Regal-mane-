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
  try {
    currentSettings = await getStudioSettings();
    renderShopBadgeAndForm();

    const { data: srvs, error: srvErr } = await supabase
      .from('services')
      .select('*')
      .order('sort_order', { ascending: true });
    if (srvErr) throw new Error('Services load error: ' + srvErr.message);
    servicesData = srvs || [];
    renderServices();

    const now = new Date();
    const nowStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const { data: apps, error: appErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('booking_date', todayStr)
      .order('start_time', { ascending: true });
    if (appErr) throw new Error('Queue load error: ' + appErr.message);
    appointmentsData = calculateWaitingTimes(apps || [], nowStr);
    renderQueue();

    const { data: kh, error: khErr } = await supabase
      .from('baki_khata')
      .select('*')
      .order('updated_at', { ascending: false });
    if (khErr) throw new Error('Khata load error: ' + khErr.message);
    khataData = kh || [];
    renderKhata();
  } catch (err) {
    alert(err.message || String(err));
  }
}

function renderShopBadgeAndForm() {
  if (!currentSettings) return;
  const badge = document.getElementById('shopStatusBadge');
  const isClosed = Boolean(currentSettings.is_emergency_closed);
  badge.textContent = isClosed ? 'CLOSED' : 'OPEN';
  badge.className = 'rm-badge ' + (isClosed ? 'rm-badge-closed' : 'rm-badge-open');

  document.getElementById('openTimeInput').value = (currentSettings.open_time || '09:30').slice(0, 5);
  document.getElementById('closeTimeInput').value = (currentSettings.close_time || '21:00').slice(0, 5);
  document.getElementById('weeklyOffInput').value =
    currentSettings.weekly_off_day === null || currentSettings.weekly_off_day === undefined
      ? ''
      : String(currentSettings.weekly_off_day);
  document.getElementById('chairsInput').value = currentSettings.total_chairs ?? 1;
  document.getElementById('emergencyCloseInput').checked = isClosed;
  document.getElementById('closureReasonInput').value = currentSettings.closure_reason || '';
}

function renderServices() {
  const select = document.getElementById('wiService');
  const activeServices = servicesData.filter((s) => s.is_active !== false);
  select.innerHTML = activeServices.length
    ? activeServices
        .map((s) => `<option value="${s.id}">${s.name} — ₹${s.price} (${s.duration_minutes}m)</option>`)
        .join('')
    : '<option value="">No active service</option>';

  const list = document.getElementById('servicesList');
  if (!servicesData.length) {
    list.innerHTML = '<p style="color:var(--text-muted);">No services added yet.</p>';
    return;
  }

  list.innerHTML = servicesData
    .map(
      (s) => `
      <div class="rm-row-item">
        <div>
          <strong>${s.name}</strong> ${s.name_gu ? `(${s.name_gu})` : ''}<br/>
          <small>${s.duration_minutes} mins · ₹${s.price} · ${s.is_active !== false ? 'Active' : 'Hidden'}</small>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <input type="number" value="${s.price}" id="price-${s.id}" class="rm-input" style="width:95px;min-height:40px;" />
          <button type="button" class="rm-btn rm-btn-primary" style="min-height:40px;padding:6px 10px;" onclick="window.updateServicePrice('${s.id}')">Save</button>
          <button type="button" class="rm-btn rm-btn-outline" style="min-height:40px;padding:6px 10px;" onclick="window.toggleService('${s.id}', ${s.is_active === false})">${s.is_active !== false ? 'Hide' : 'Show'}</button>
          <button type="button" class="rm-btn rm-btn-danger" style="min-height:40px;padding:6px 10px;" onclick="window.deleteService('${s.id}')">Del</button>
        </div>
      </div>
    `
    )
    .join('');
}

window.updateServicePrice = async (id) => {
  const newPrice = Number(document.getElementById('price-' + id).value);
  const { error } = await supabase.from('services').update({ price: newPrice }).eq('id', id);
  if (error) return alert('Price update error: ' + error.message);
  alert('Price updated!');
  await loadAdminAll();
};

window.toggleService = async (id, nextActive) => {
  const { error } = await supabase.from('services').update({ is_active: nextActive }).eq('id', id);
  if (error) return alert('Toggle error: ' + error.message);
  await loadAdminAll();
};

window.deleteService = async (id) => {
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) return alert('Delete error: ' + error.message);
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
    .map(
      (a) => `
      <div class="rm-row-item">
        <div>
          <strong>${a.customer_name}</strong> (${a.source || 'walk_in'})<br/>
          <small>${a.service_name} · ${(a.start_time || '').slice(0, 5)} - ${(a.end_time || '').slice(0, 5)} · Wait: ${a.waitMinutes}m</small>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="rm-badge ${a.status === 'in_chair' ? 'rm-badge-chair' : 'rm-badge-waiting'}">${(a.status || '').toUpperCase()}</span>
          ${a.status === 'waiting' ? `<button type="button" class="rm-btn rm-btn-gold" style="min-height:38px;padding:6px 10px;" onclick="window.setAppStatus('${a.id}','in_chair')">In Chair</button>` : ''}
          <button type="button" class="rm-btn rm-btn-primary" style="min-height:38px;padding:6px 10px;" onclick="window.setAppStatus('${a.id}','completed')">Done</button>
        </div>
      </div>
    `
    )
    .join('');
}

window.setAppStatus = async (id, status) => {
  const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
  if (error) return alert('Status error: ' + error.message);
  await loadAdminAll();
};

document.getElementById('walkInForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const srv = servicesData.find((s) => s.id === document.getElementById('wiService').value);
  if (!srv) return alert('पहले कोई सर्विस चुनें।');

  const now = new Date();
  const startMins = now.getHours() * 60 + now.getMinutes();
  const lastEnd = appointmentsData.reduce((maxM, item) => Math.max(maxM, timeToMinutes(item.end_time)), startMins);
  const chairsBusy = appointmentsData.filter((x) => x.status === 'in_chair').length;
  const totalChairs = Number(currentSettings?.total_chairs || 1);
  const actualStart = chairsBusy < totalChairs ? startMins : lastEnd;
  const actualEnd = actualStart + Number(srv.duration_minutes || 30);

  const { error } = await supabase.from('appointments').insert({
    customer_name: document.getElementById('wiName').value.trim(),
    customer_phone: document.getElementById('wiPhone').value.trim(),
    service_id: srv.id,
    service_name: srv.name,
    service_price: srv.price,
    booking_date: todayStr,
    start_time: minutesToTime(actualStart),
    end_time: minutesToTime(actualEnd),
    source: 'walk_in',
    status: chairsBusy < totalChairs ? 'in_chair' : 'waiting',
  });

  if (error) return alert('Walk-in save error: ' + error.message);
  alert('Walk-in added!');
  e.target.reset();
  await loadAdminAll();
});

document.getElementById('settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const offVal = document.getElementById('weeklyOffInput').value;
  const { error } = await supabase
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

  if (error) return alert('Settings save error: ' + error.message);
  alert('Shop settings saved!');
  await loadAdminAll();
});

document.getElementById('addServiceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabase.from('services').insert({
    name: document.getElementById('srvName').value.trim(),
    name_gu: document.getElementById('srvNameGu').value.trim() || null,
    price: Number(document.getElementById('srvPrice').value),
    duration_minutes: Number(document.getElementById('srvDuration').value),
    is_active: true,
  });

  if (error) return alert('Service save error: ' + error.message);
  alert('Service saved!');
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
      const pending = Number(k.pending_amount ?? (Number(k.total_amount || 0) - Number(k.paid_amount || 0)));
      return `
        <div class="rm-row-item">
          <div>
            <strong>${k.customer_name}</strong> · ${k.customer_phone}<br/>
            <small>Total: ₹${k.total_amount} | Paid: ₹${k.paid_amount} | <strong>Baki: ₹${pending}</strong></small>
            ${k.note ? `<br/><small>${k.note}</small>` : ''}
          </div>
          <button type="button" class="rm-btn rm-btn-gold" style="min-height:38px;padding:6px 10px;" onclick="window.markKhataPaid('${k.id}', ${k.total_amount})">Settle Full</button>
        </div>
      `;
    })
    .join('');
}

window.markKhataPaid = async (id, totalAmt) => {
  const { error } = await supabase
    .from('baki_khata')
    .update({ paid_amount: totalAmt, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return alert('Khata update error: ' + error.message);
  await loadAdminAll();
};

document.getElementById('khataForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabase.from('baki_khata').insert({
    customer_name: document.getElementById('khName').value.trim(),
    customer_phone: document.getElementById('khPhone').value.trim(),
    total_amount: Number(document.getElementById('khTotal').value),
    paid_amount: Number(document.getElementById('khPaid').value),
    note: document.getElementById('khNote').value.trim() || null,
  });

  if (error) return alert('Khata save error: ' + error.message);
  alert('Khata saved!');
  e.target.reset();
  await loadAdminAll();
});
