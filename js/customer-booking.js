import { supabase, getStudioSettings } from './supabase-client.js';
import { getAvailableSlots, timeToMinutes } from './slot-engine.js';

let settings = null;
let services = [];
let selectedService = null;
let selectedSlot = null;

const dateInput = document.getElementById('bookingDate');
const todayStr = new Date().toISOString().split('T')[0];
dateInput.value = todayStr;
dateInput.min = todayStr;

export function speakGujarati(text) {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'gu-IN';
    window.speechSynthesis.speak(utter);
  }
}

export async function initCustomerBooking() {
  settings = await getStudioSettings();
  const badge = document.getElementById('liveOpenBadge');
  const closedBanner = document.getElementById('closedBanner');
  const bookingFlow = document.getElementById('bookingFlow');

  if (settings.is_emergency_closed) {
    badge.textContent = 'CLOSED';
    badge.className = 'rm-badge rm-badge-closed';
    closedBanner.style.display = 'block';
    closedBanner.textContent = `દુકાન અત્યારે બંધ છે. ${settings.closure_reason || 'કૃપા કરીને પછી પ્રયાસ કરો.'}`;
    bookingFlow.style.display = 'none';
    return;
  }

  const { data: srvRows } = await supabase
    .from('services')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  services = srvRows || [];
  renderServices();
  await loadSlotsForSelectedDate();
}

function renderServices() {
  const grid = document.getElementById('serviceGrid');
  grid.innerHTML = services
    .map((s) => {
      const isSel = selectedService && selectedService.id === s.id;
      return `
        <button type="button" class="rm-choice-btn ${isSel ? 'selected' : ''}" data-id="${s.id}">
          <span>${s.name_gu ? `${s.name_gu} · ` : ''}${s.name}</span>
          <small>₹${s.price} · ${s.duration_minutes} min</small>
        </button>
      `;
    })
    .join('');

  if (!selectedService && services.length) {
    selectedService = services[0];
    renderServices();
  }

  grid.querySelectorAll('.rm-choice-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      selectedService = services.find((x) => x.id === btn.dataset.id);
      selectedSlot = null;
      renderServices();
      await loadSlotsForSelectedDate();
      if (selectedService) {
        speakGujarati(`${selectedService.name_gu || selectedService.name} પસંદ કરી છે. હવે સમય પસંદ કરો.`);
      }
    });
  });
}

async function loadSlotsForSelectedDate() {
  const slotGrid = document.getElementById('slotGrid');
  if (!selectedService) {
    slotGrid.innerHTML = '<p>સેવા પસંદ કરો.</p>';
    return;
  }

  const chosenDate = dateInput.value;
  const { data: existingApps } = await supabase
    .from('appointments')
    .select('start_time, end_time, status')
    .eq('booking_date', chosenDate);

  const slots = getAvailableSlots({
    dateStr: chosenDate,
    serviceDuration: selectedService.duration_minutes,
    settings,
    existingAppointments: existingApps || [],
  });

  if (!slots.length) {
    slotGrid.innerHTML = '<p style="color:var(--danger);font-weight:700;">આ તારીખે કોઈ ખાલી સમય ઉપલબ્ધ નથી (રજા અથવા બુકિંગ ફૂલ).</p>';
    return;
  }

  slotGrid.innerHTML = slots
    .map((slot) => {
      const active = selectedSlot && selectedSlot.startTime === slot.startTime;
      return `
        <button type="button" class="rm-choice-btn ${active ? 'selected' : ''}" data-start="${slot.startTime}" data-end="${slot.endTime}" style="min-height:50px;align-items:center;">
          <span>${slot.startTime}</span>
        </button>
      `;
    })
    .join('');

  slotGrid.querySelectorAll('.rm-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSlot = { startTime: btn.dataset.start, endTime: btn.dataset.end };
      loadSlotsForSelectedDate();
    });
  });
}

dateInput.addEventListener('change', async () => {
  selectedSlot = null;
  await loadSlotsForSelectedDate();
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceBtn = document.getElementById('voiceBtn');
const voiceStatus = document.getElementById('voiceStatusText');

if (SpeechRecognition) {
  voiceBtn.addEventListener('click', () => {
    const rec = new SpeechRecognition();
    rec.lang = 'gu-IN';
    voiceStatus.textContent = 'સાંભળી રહ્યો છું... તમારી સેવા બોલો';
    rec.start();

    rec.onresult = async (event) => {
      const spoken = event.results[0][0].transcript.toLowerCase();
      voiceStatus.textContent = `તમે બોલ્યા: "${spoken}"`;

      const matched = services.find((s) => {
        const en = (s.name || '').toLowerCase();
        const gu = (s.name_gu || '').toLowerCase();
        return (en && spoken.includes(en)) || (gu && spoken.includes(gu));
      });

      if (matched) {
        selectedService = matched;
        selectedSlot = null;
        renderServices();
        await loadSlotsForSelectedDate();
        speakGujarati(`${matched.name_gu || matched.name} મળી ગઈ છે. કૃપા કરીને સમય અને મોબાઈલ નંબર ભરો.`);
      } else {
        speakGujarati('માફ કરશો, સેવા સમજાઈ નથી. ફરીથી પ્રયાસ કરો અથવા નીચેથી પસંદ કરો.');
      }
    };
  });
} else {
  voiceBtn.disabled = true;
  voiceStatus.textContent = 'આ બ્રાઉઝરમાં વૉઇસ સપોર્ટ નથી; નીચેથી ૩ સ્ટેપમાં બુક કરો.';
}

document.getElementById('confirmBookingForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const resultBox = document.getElementById('bookingResult');
  if (!selectedService || !selectedSlot) {
    resultBox.innerHTML = '<div class="rm-alert-closed">કૃપા કરીને સેવા અને ખાલી સમય પસંદ કરો.</div>';
    return;
  }

  const name = document.getElementById('custName').value.trim();
  const phone = document.getElementById('custPhone').value.trim();

  const { data: latestApps } = await supabase
    .from('appointments')
    .select('start_time, end_time, status')
    .eq('booking_date', dateInput.value);

  const sMins = timeToMinutes(selectedSlot.startTime);
  const eMins = timeToMinutes(selectedSlot.endTime);
  const overlapCount = (latestApps || [])
    .filter((a) => a.status !== 'cancelled' && a.status !== 'completed')
    .filter((a) => sMins < timeToMinutes(a.end_time) && eMins > timeToMinutes(a.start_time)).length;

  if (overlapCount >= settings.total_chairs) {
    resultBox.innerHTML = '<div class="rm-alert-closed">આ સમય હમણાં જ બુક થઈ ગયો છે. બીજો સમય પસંદ કરો.</div>';
    await loadSlotsForSelectedDate();
    return;
  }

  const { error } = await supabase.from('appointments').insert({
    customer_name: name,
    customer_phone: phone,
    service_id: selectedService.id,
    service_name: selectedService.name,
    service_price: selectedService.price,
    booking_date: dateInput.value,
    start_time: selectedSlot.startTime,
    end_time: selectedSlot.endTime,
    source: 'online',
    status: 'waiting',
  });

  if (error) {
    resultBox.innerHTML = `<div class="rm-alert-closed">બુકિંગમાં ભૂલ: ${error.message}</div>`;
    return;
  }

  const msg = `બુકિંગ કન્ફર્મ થઈ ગયું છે! ${name}, તમારો સમય ${selectedSlot.startTime} વાગ્યાનો છે.`;
  resultBox.innerHTML = `<div class="rm-success-box">✅ ${msg}</div>`;
  speakGujarati(msg);
  e.target.reset();
  selectedSlot = null;
  await loadSlotsForSelectedDate();
});
    
