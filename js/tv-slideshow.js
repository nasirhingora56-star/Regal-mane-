import { supabase, getStudioSettings } from './supabase-client.js';
import { calculateWaitingTimes } from './slot-engine.js';

const todayStr = new Date().toISOString().split('T')[0];
let settings = null;
let queueList = [];
let servicesList = [];
let customSlides = [];
let slides = [];
let currentIdx = 0;
let timerId = null;

function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const sub = document.getElementById('tvClockSub');
  if (sub) {
    sub.textContent = `Live Time: ${timeStr} · ${todayStr}`;
  }
}

export async function fetchTvData() {
  settings = await getStudioSettings();
  const badge = document.getElementById('tvOpenBadge');
  if (badge) {
    if (settings.is_emergency_closed) {
      badge.textContent = 'CLOSED';
      badge.className = 'rm-badge rm-badge-closed';
    } else {
      badge.textContent = 'OPEN NOW';
      badge.className = 'rm-badge rm-badge-open';
    }
  }

  const now = new Date();
  const nowHM = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

  const { data: apps } = await supabase
    .from('appointments')
    .select('*')
    .eq('booking_date', todayStr)
    .in('status', ['in_chair', 'waiting'])
    .order('start_time', { ascending: true });

  queueList = calculateWaitingTimes(apps || [], nowHM);

  const { data: srvs } = await supabase
    .from('services')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  servicesList = srvs || [];

  const { data: dbSlides } = await supabase
    .from('live_slides')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  customSlides = dbSlides || [];

  buildSlides();
  renderCurrentSlide();
}

function buildSlides() {
  const queueCards = queueList.length
    ? queueList
        .map(
          (q) => `
            <div class="rm-tv-item">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong style="font-size:1.25rem;color:var(--gold-light);">${q.customer_name}</strong>
                <span class="rm-badge ${q.status === 'in_chair' ? 'rm-badge-chair' : 'rm-badge-waiting'}">${q.status === 'in_chair' ? 'IN CHAIR' : `WAIT ${q.waitMinutes}m`}</span>
              </div>
              <div style="font-size:1.05rem;">${q.service_name}</div>
              <small style="opacity:0.8;">${q.start_time.slice(0, 5)} – ${q.end_time.slice(0, 5)}</small>
            </div>
          `
        )
        .join('')
    : `<div class="rm-tv-item"><strong style="font-size:1.2rem;color:var(--gold-light);">All Chairs Ready!</strong><p style="margin-top:6px;">No waiting queue right now. Walk in or scan to book.</p></div>`;

  const rateCards = servicesList
    .map(
      (s) => `
        <div class="rm-tv-item">
          <div style="font-size:1.2rem;font-weight:800;color:var(--gold-light);">${s.name}</div>
          ${s.name_gu ? `<div style="font-size:1rem;">${s.name_gu}</div>` : ''}
          <div style="margin-top:8px;font-size:1.15rem;font-weight:700;">₹${s.price} · ${s.duration_minutes} mins</div>
        </div>
      `
    )
    .join('');

  const baseSlides = [
    {
      title: 'Live Chair Queue & Waiting Time',
      subtitle: settings?.is_emergency_closed
        ? `Shop Currently Closed: ${settings.closure_reason || 'Please check back later'}`
        : `Chairs Active: ${settings?.total_chairs || 2} · Real-Time Queue`,
      duration: 8,
      html: `<div class="rm-tv-grid">${queueCards}</div>`,
    },
    {
      title: 'How To Book — 3 Easy Steps',
      subtitle: 'સરળ ૩ સ્ટેપમાં બુકિંગ કરો અથવા ગુજરાતીમાં બોલીને બુક કરો',
      duration: 7,
      html: `
        <div class="rm-tv-grid">
          <div class="rm-tv-item">
            <div style="font-size:1.3rem;font-weight:800;color:var(--gold-light);">1. સેવા પસંદ કરો</div>
            <p style="margin-top:6px;">Haircut, Beard, Massage અથવા કોઈ પણ સેવા પસંદ કરો.</p>
          </div>
          <div class="rm-tv-item">
            <div style="font-size:1.3rem;font-weight:800;color:var(--gold-light);">2. ખાલી સમય લો</div>
            <p style="margin-top:6px;">ઓવરલેપ વગરનો ચોક્કસ ખાલી સમય પસંદ કરો.</p>
          </div>
          <div class="rm-tv-item">
            <div style="font-size:1.3rem;font-weight:800;color:var(--gold-light);">3. નામ &amp; નંબર</div>
            <p style="margin-top:6px;">નામ અને ૧૦ અંકનો મોબાઈલ નંબર નાખી કન્ફર્મ કરો.</p>
          </div>
        </div>
      `,
    },
    {
      title: 'Signature Services & Live Rate Card',
      subtitle: `Shop Hours: ${settings?.open_time?.slice(0, 5) || '09:30'} – ${settings?.close_time?.slice(0, 5) || '21:00'}`,
      duration: 8,
      html: `<div class="rm-tv-grid">${rateCards || '<div class="rm-tv-item">Services updating...</div>'}</div>`,
    },
  ];

  const extraSlides = customSlides.map((cs) => ({
    title: cs.title,
    subtitle: cs.subtitle || 'REGAL MANE Special',
    duration: cs.duration_seconds || 8,
    html: `<div class="rm-tv-item" style="font-size:1.25rem;">${cs.subtitle || cs.title}</div>`,
  }));

  slides = [...baseSlides, ...extraSlides];
  if (currentIdx >= slides.length) currentIdx = 0;
}

export function renderCurrentSlide() {
  const stage = document.getElementById('slideStage');
  const dots = document.getElementById('slideDots');
  const counter = document.getElementById('slideCounterText');
  const s = slides[currentIdx];
  if (!s || !stage) return;

  stage.innerHTML = `
    <div class="rm-slide-title">${s.title}</div>
    <div class="rm-slide-sub">${s.subtitle}</div>
    ${s.html}
  `;

  if (counter) counter.textContent = `Slide ${currentIdx + 1} / ${slides.length}`;
  if (dots) {
    dots.innerHTML = slides
      .map((_, idx) => `<button class="rm-dot ${idx === currentIdx ? 'active' : ''}" onclick="window.goToSlide(${idx})" aria-label="Slide ${idx + 1}"></button>`)
      .join('');
  }

  clearTimeout(timerId);
  timerId = setTimeout(() => {
    currentIdx = (currentIdx + 1) % slides.length;
    renderCurrentSlide();
  }, (s.duration || 8) * 1000);
}

window.goToSlide = (idx) => {
  currentIdx = idx;
  renderCurrentSlide();
};

export function initTvSlideshow() {
  const nextBtn = document.getElementById('nextSlideBtn');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentIdx = (currentIdx + 1) % slides.length;
      renderCurrentSlide();
    });
  }

  updateClock();
  setInterval(updateClock, 1000);
  fetchTvData();

  supabase
    .channel('regal-mane-tv-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, fetchTvData)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, fetchTvData)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'studio_settings' }, fetchTvData)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'live_slides' }, fetchTvData)
    .subscribe();
}
