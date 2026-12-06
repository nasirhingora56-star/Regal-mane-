'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Clock,
  MessageCircle,
  Mic,
  Phone,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { generateAvailableSlots, minutesToTime, timeToMinutes } from '@/lib/booking/slot-validator';
import GujaratiVoiceModal from './GujaratiVoiceModal';
import type {
  Appointment,
  Coupon,
  SalonSettings,
  ServiceItem,
  StaffMember,
} from '@/types/database';

interface GuidedBookingWizardProps {
  services: ServiceItem[];
  staffList: StaffMember[];
  settings: SalonSettings;
  coupons?: Coupon[];
  initialMode?: 'menu' | 'guided';
}

function getNextDays(count = 7): Array<{ dateStr: string; dayLabel: string; shortDate: string }> {
  const days: Array<{ dateStr: string; dayLabel: string; shortDate: string }> = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const dayLabel =
      i === 0
        ? 'Today · આજે'
        : d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
    const shortDate = `${dd}/${mm}`;
    days.push({ dateStr, dayLabel, shortDate });
  }
  return days;
}

export default function GuidedBookingWizard({
  services,
  staffList,
  settings,
  coupons = [],
  initialMode = 'menu',
}: GuidedBookingWizardProps) {
  const supabase = useMemo(() => createClient(), []);
  const dateOptions = useMemo(() => getNextDays(7), []);

  // 'menu' shows Customer Main Menu; 'wizard' hides Main Menu and shows Step-by-Step Booking; 'my-bookings' shows lookup
  const [viewMode, setViewMode] = useState<'menu' | 'wizard' | 'my-bookings'>(
    initialMode === 'guided' ? 'wizard' : 'menu'
  );
  const [voiceOpen, setVoiceOpen] = useState(false);

  const [selectedServiceId, setSelectedServiceId] = useState<string>(services[0]?.id || '');
  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffList[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState<string>(dateOptions[0]?.dateStr || '');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'razorpay'>('cash');
  const [couponCode, setCouponCode] = useState('');
  const [bookingSource, setBookingSource] = useState<'web' | 'voice' | 'whatsapp'>('web');

  const [bookedRanges, setBookedRanges] = useState<
    Array<{ start_time: string; end_time: string; status: string }>
  >([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    booking_code: string;
    service_name: string;
    date: string;
    time: string;
    amount: number;
  } | null>(null);

  // My Bookings lookup state
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupResults, setLookupResults] = useState<Appointment[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const appliedCoupon = useMemo(() => {
    const clean = couponCode.trim().toUpperCase();
    if (!clean) return null;
    const found = coupons.find((c) => c.is_active && c.code.toUpperCase() === clean);
    if (!found) return null;
    if (!selectedService || selectedService.price < found.min_order_amount) return null;
    return found;
  }, [couponCode, coupons, selectedService]);

  const discountAmount = useMemo(() => {
    if (!selectedService || !appliedCoupon) return 0;
    if (appliedCoupon.discount_type === 'flat') {
      return Math.min(selectedService.price, appliedCoupon.discount_value);
    }
    return Math.round((selectedService.price * appliedCoupon.discount_value) / 100);
  }, [selectedService, appliedCoupon]);

  const finalAmount = useMemo(() => {
    if (!selectedService) return 0;
    return Math.max(0, selectedService.price - discountAmount);
  }, [selectedService, discountAmount]);

  useEffect(() => {
    let active = true;
    async function loadBookedSlots() {
      if (!selectedDate) return;
      setLoadingSlots(true);
      const query = supabase
        .from('appointments')
        .select('start_time, end_time, status, staff_id')
        .eq('booking_date', selectedDate);

      if (selectedStaffId) {
        query.eq('staff_id', selectedStaffId);
      }

      const { data } = await query;
      if (active) {
        setBookedRanges(data || []);
        setLoadingSlots(false);
      }
    }
    loadBookedSlots();
    return () => {
      active = false;
    };
  }, [supabase, selectedDate, selectedStaffId]);

  const slots = useMemo(() => {
    if (!selectedService) return [];
    return generateAvailableSlots({
      dateStr: selectedDate,
      openTime: settings.open_time || '09:30',
      closeTime: settings.close_time || '21:30',
      intervalMinutes: settings.slot_interval_minutes || 15,
      durationMinutes: selectedService.duration_minutes,
      totalChairs: settings.total_chairs || 1,
      bookedRanges,
    });
  }, [selectedService, selectedDate, settings, bookedRanges]);

  useEffect(() => {
    if (selectedSlot && slots.some((s) => s.time === selectedSlot && s.disabled)) {
      setSelectedSlot('');
    }
  }, [slots, selectedSlot]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (settings.is_emergency_closed) {
      setErrorMsg(settings.closure_reason || 'Salon is temporarily closed for new bookings.');
      return;
    }
    if (!selectedService) {
      setErrorMsg('Please select a service first.');
      return;
    }
    if (!selectedSlot) {
      setErrorMsg('Please select an available time slot.');
      return;
    }
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const startMins = timeToMinutes(selectedSlot);
      const endTimeStr = minutesToTime(startMins + selectedService.duration_minutes);

      // Re-check overlap right before inserting to prevent double bookings
      const { data: latestBooked } = await supabase
        .from('appointments')
        .select('start_time, end_time, status')
        .eq('booking_date', selectedDate)
        .eq('staff_id', selectedStaffId || null);

      const currentSlots = generateAvailableSlots({
        dateStr: selectedDate,
        openTime: settings.open_time || '09:30',
        closeTime: settings.close_time || '21:30',
        intervalMinutes: settings.slot_interval_minutes || 15,
        durationMinutes: selectedService.duration_minutes,
        totalChairs: settings.total_chairs || 1,
        bookedRanges: latestBooked || [],
      });

      const chosenSlotObj = currentSlots.find((s) => s.time === selectedSlot);
      if (!chosenSlotObj || chosenSlotObj.disabled) {
        setErrorMsg('Sorry, this slot was just taken or is no longer available. Pick another slot.');
        setSelectedSlot('');
        setSubmitting(false);
        return;
      }

      const bookingCode = `RM-${Math.floor(100000 + Math.random() * 900000)}`;

      const { error: insertErr } = await supabase.from('appointments').insert({
        booking_code: bookingCode,
        customer_name: customerName.trim(),
        customer_phone: cleanPhone,
        service_id: selectedService.id,
        staff_id: selectedStaffId || null,
        coupon_id: appliedCoupon?.id || null,
        booking_date: selectedDate,
        start_time: `${selectedSlot}:00`,
        end_time: `${endTimeStr}:00`,
        total_amount: selectedService.price,
        discount_amount: discountAmount,
        final_amount: finalAmount,
        booking_source: bookingSource,
        status: 'confirmed',
        payment_status: 'unpaid',
        notes: `Method: ${paymentMethod.toUpperCase()}`,
      });

      if (insertErr) {
        setErrorMsg(insertErr.message || 'Could not complete booking.');
        setSubmitting(false);
        return;
      }

      setConfirmedBooking({
        booking_code: bookingCode,
        service_name: selectedService.name,
        date: selectedDate,
        time: selectedSlot,
        amount: finalAmount,
      });
      setSelectedSlot('');
      setSubmitting(false);
    } catch {
      setErrorMsg('Network error while confirming booking. Please try again.');
      setSubmitting(false);
    }
  };

  const handleLookupBookings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = lookupPhone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg('Enter a valid 10-digit mobile number to view bookings.');
      return;
    }
    setErrorMsg(null);
    setLookupLoading(true);
    const { data } = await supabase
      .from('appointments')
      .select('*')
      .eq('customer_phone', cleanPhone)
      .order('booking_date', { ascending: false });
    setLookupResults(data || []);
    setLookupLoading(false);
  };

  const whatsappUrl = `https://wa.me/${(settings.whatsapp_number || '919876543210').replace(
    /\D/g,
    ''
  )}?text=${encodeURIComponent(
    `Hello ${settings.salon_name || 'REGAL MANE'}, I would like to book an appointment.`
  )}`;

  // 1. CUSTOMER MAIN MENU (Shown on QR Scan / Initial Entry; hidden when in Step-by-Step Booking)
  if (viewMode === 'menu') {
    return (
      <div className="space-y-6">
        <div className="luxury-card p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-champagne font-semibold">
                QR SCAN MENU
              </p>
              <h2 className="font-serif text-3xl md:text-4xl font-bold text-ivory mt-1">
                Customer Main Menu
              </h2>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-bold uppercase ${
                settings.is_emergency_closed
                  ? 'bg-red-950 text-red-200 border border-red-500/40'
                  : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {settings.is_emergency_closed ? 'CLOSED' : 'OPEN NOW'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setConfirmedBooking(null);
                setErrorMsg(null);
                setBookingSource('web');
                setViewMode('wizard');
              }}
              className="group luxury-card p-6 text-left hover:border-champagne transition flex flex-col justify-between gap-4 bg-gradient-to-b from-burgundy/40 to-charcoal"
            >
              <div className="h-12 w-12 rounded-xl bg-champagne/15 border border-champagne/40 flex items-center justify-center text-champagne">
                <Armchair className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold text-champagne">
                  Reserve Your Chair
                </h3>
                <p className="text-sm text-ivory-muted mt-1">
                  Step-by-step service, barber, date & live time slot booking.
                </p>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-champagne-light">
                Start Booking →
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setViewMode('my-bookings');
              }}
              className="luxury-card p-6 text-left hover:border-champagne transition flex flex-col justify-between gap-4"
            >
              <div className="h-12 w-12 rounded-xl bg-champagne/15 border border-champagne/40 flex items-center justify-center text-champagne">
                <CalendarDays className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold text-ivory">My Bookings</h3>
                <p className="text-sm text-ivory-muted mt-1">
                  Check your upcoming appointments, booking ID & visit history.
                </p>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-ivory-muted">
                View History →
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setVoiceOpen(true);
              }}
              className="luxury-card p-6 text-left hover:border-champagne transition flex flex-col justify-between gap-4 border-champagne/50"
            >
              <div className="h-12 w-12 rounded-xl bg-champagne text-obsidian flex items-center justify-center">
                <Mic className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold text-champagne-light">
                  Voice Booking
                </h3>
                <p className="text-sm text-ivory-muted mt-1">
                  Tap to speak your service in Gujarati or English.
                </p>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-champagne">
                Open Voice Popup →
              </span>
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-champagne/15 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ivory-muted">
              Need instant assistance? Book directly via WhatsApp.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="outline-gold-btn inline-flex items-center gap-2 text-sm"
            >
              <MessageCircle className="h-4 w-4" />
              Quick WhatsApp Booking
            </a>
          </div>
        </div>

        <GujaratiVoiceModal
          isOpen={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          services={services}
          onSelectService={(srv) => {
            setSelectedServiceId(srv.id);
            setBookingSource('voice');
            setViewMode('wizard');
          }}
        />
      </div>
    );
  }

  // 2. MY BOOKINGS VIEW
  if (viewMode === 'my-bookings') {
    return (
      <div className="luxury-card p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setViewMode('menu')}
            className="outline-gold-btn inline-flex items-center gap-2 text-sm"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Main Menu
          </button>
          <span className="text-xs uppercase tracking-widest text-champagne font-semibold">
            MY BOOKINGS
          </span>
        </div>

        <h2 className="font-serif text-3xl font-bold text-ivory">Check Your Bookings</h2>

        <form onSubmit={handleLookupBookings} className="flex flex-col sm:flex-row gap-3">
          <input
            type="tel"
            value={lookupPhone}
            onChange={(e) => setLookupPhone(e.target.value)}
            placeholder="Enter 10-digit mobile number"
            className="luxury-input flex-1"
          />
          <button type="submit" disabled={lookupLoading} className="gold-btn">
            {lookupLoading ? 'Searching...' : 'Find Bookings'}
          </button>
        </form>

        {errorMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="space-y-3">
          {lookupResults.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-champagne">{item.booking_code}</div>
                <div className="text-sm text-ivory">
                  {item.booking_date} · {item.start_time.slice(0, 5)} – {item.end_time.slice(0, 5)}
                </div>
                <div className="text-xs text-ivory-muted">
                  ₹{item.final_amount} · Source: {item.booking_source}
                </div>
              </div>
              <span className="rounded-full border border-champagne/40 bg-burgundy/50 px-3 py-1 text-xs font-bold uppercase text-champagne-light">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

   // 3. STEP-BY-STEP GUIDED BOOKING (Customer Main Menu is hidden here)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setViewMode('menu')}
          className="outline-gold-btn inline-flex items-center gap-2 text-sm"
        >
          <ChevronLeft className="h-4 w-4" />
          Main Menu
        </button>

        <button
          type="button"
          onClick={() => setVoiceOpen(true)}
          className="outline-gold-btn inline-flex items-center gap-2 text-sm"
        >
          <Mic className="h-4 w-4" />
          Voice Assist
        </button>
      </div>

      {confirmedBooking && (
        <div className="luxury-card p-6 border-emerald-400/50 bg-emerald-950/30 space-y-2">
          <div className="flex items-center gap-2 text-emerald-300 font-bold text-lg">
            <CheckCircle2 className="h-6 w-6" />
            Appointment Confirmed!
          </div>
          <p className="text-sm text-ivory">
            Booking ID: <strong className="text-champagne">{confirmedBooking.booking_code}</strong> ·{' '}
            {confirmedBooking.service_name}
          </p>
          <p className="text-xs text-ivory-muted">
            Date: {confirmedBooking.date} at {confirmedBooking.time} · Total: ₹
            {confirmedBooking.amount}
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-500/50 bg-red-950/70 p-4 text-sm text-red-200 font-medium">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleConfirmBooking} className="space-y-6">
        {/* Step 1: Select Service */}
        <section className="luxury-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-champagne font-bold text-sm uppercase tracking-wider">
            <Sparkles className="h-4 w-4" />
            Step 1 · Select Service (સેવા પસંદ કરો)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {services.map((srv) => {
              const active = srv.id === selectedServiceId;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => setSelectedServiceId(srv.id)}
                  className={`rounded-2xl p-4 text-left border transition ${
                    active
                      ? 'border-champagne bg-champagne/15 ring-1 ring-champagne'
                      : 'border-champagne/20 bg-obsidian/70 hover:border-champagne/50'
                  }`}
                >
                  <div className="font-bold text-ivory text-base">
                    {srv.name}
                    {srv.name_gu ? ` · ${srv.name_gu}` : ''}
                  </div>
                  {srv.description && (
                    <p className="text-xs text-ivory-muted mt-1 line-clamp-2">{srv.description}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-champagne">
                    <span>₹{srv.price}</span>
                    <span>{srv.duration_minutes} mins</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Select Barber */}
        {staffList.length > 0 && (
          <section className="luxury-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-champagne font-bold text-sm uppercase tracking-wider">
              <User className="h-4 w-4" />
              Step 2 · Select Barber / Stylist
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {staffList.map((st) => {
                const active = st.id === selectedStaffId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStaffId(st.id)}
                    className={`rounded-2xl p-4 text-left border transition ${
                      active
                        ? 'border-champagne bg-champagne/15 ring-1 ring-champagne'
                        : 'border-champagne/20 bg-obsidian/70 hover:border-champagne/50'
                    }`}
                  >
                    <div className="font-bold text-ivory">{st.name}</div>
                    <div className="text-xs text-ivory-muted mt-0.5">
                      {st.specialty} · {st.experience_years} yrs exp
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 3 & 4: Select Date & Available Time Slot */}
        <section className="luxury-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-champagne font-bold text-sm uppercase tracking-wider">
            <Clock className="h-4 w-4" />
            Step 3 & 4 · Select Date & Free Time Slot
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {dateOptions.map((d) => {
              const active = d.dateStr === selectedDate;
              return (
                <button
                  key={d.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d.dateStr);
                    setSelectedSlot('');
                  }}
                  className={`shrink-0 rounded-xl px-4 py-3 border text-center min-w-[104px] transition ${
                    active
                      ? 'border-champagne bg-champagne text-obsidian font-bold'
                      : 'border-champagne/25 bg-obsidian/70 text-ivory hover:border-champagne'
                  }`}
                >
                  <div className="text-[11px] uppercase opacity-80">{d.dayLabel}</div>
                  <div className="text-base font-bold mt-0.5">{d.shortDate}</div>
                </button>
              );
            })}
          </div>

          {loadingSlots ? (
            <p className="text-sm text-ivory-muted">Checking live availability...</p>
          ) : slots.length === 0 ? (
            <p className="text-sm text-ivory-muted">
              No slots available for this selection. Try another date or service.
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
              {slots.map((slot) => {
                const isSelected = slot.time === selectedSlot;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={slot.disabled}
                    onClick={() => setSelectedSlot(slot.time)}
                    className={`min-h-[46px] rounded-xl text-sm font-semibold border transition ${
                      slot.disabled
                        ? 'border-white/10 bg-white/5 text-white/30 line-through cursor-not-allowed'
                        : isSelected
                        ? 'border-champagne bg-champagne text-obsidian font-bold'
                        : 'border-champagne/30 bg-obsidian text-ivory hover:border-champagne'
                    }`}
                  >
                    {slot.time}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 5, 6 & 7: Customer Details, Coupon, Payment & Confirm */}
        <section className="luxury-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-champagne font-bold text-sm uppercase tracking-wider">
            <Wallet className="h-4 w-4" />
            Step 5 · Enter Details & Confirm Appointment
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-ivory-muted mb-1.5">Your Name</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter full name"
                className="luxury-input"
              />
            </div>
            <div>
              <label className="block text-xs text-ivory-muted mb-1.5">Mobile Number</label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="luxury-input"
                />
                <Phone className="h-4 w-4 text-champagne/60 absolute right-3.5 top-4" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-ivory-muted mb-1.5">
                Coupon Code (Optional)
              </label>
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="e.g. ROYAL10"
                className="luxury-input uppercase"
              />
            </div>
            <div>
              <label className="block text-xs text-ivory-muted mb-1.5">Payment Preference</label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as 'cash' | 'upi' | 'razorpay')
                }
                className="luxury-input"
              >
                <option value="cash">Pay at Salon (Cash)</option>
                <option value="upi">Pay at Salon (UPI / QR)</option>
                <option value="razorpay">Online Payment (Razorpay)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-champagne/25 bg-obsidian/80 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5 text-sm">
              <div className="text-ivory-muted">
                Service: <span className="text-ivory font-semibold">{selectedService?.name}</span>
              </div>
              <div className="text-ivory-muted">
                Slot:{' '}
                <span className="text-champagne font-semibold">
                  {selectedDate} · {selectedSlot || 'Not selected'}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="text-emerald-400 text-xs font-semibold">
                  Coupon Discount Applied: −₹{discountAmount}
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-xs text-ivory-muted">Payable Amount</div>
              <div className="font-serif text-3xl font-bold text-champagne">₹{finalAmount}</div>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="gold-btn w-full text-base">
            {submitting ? 'Confirming Appointment...' : 'Confirm & Generate Booking ID'}
          </button>
        </section>
      </form>

      <GujaratiVoiceModal
        isOpen={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        services={services}
        onSelectService={(srv) => {
          setSelectedServiceId(srv.id);
          setBookingSource('voice');
        }}
      />
    </div>
  );
          }
