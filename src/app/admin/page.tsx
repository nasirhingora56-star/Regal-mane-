'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Calendar,
  Home,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  Tag,
  Trash2,
  Tv,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  Appointment,
  AppointmentStatus,
  Coupon,
  PaymentStatus,
  SalonSettings,
  ScreenAd,
  ServiceItem,
  StaffMember,
} from '@/types/database';

type AdminTab =
  | 'overview'
  | 'appointments'
  | 'services'
  | 'staff'
  | 'offers'
  | 'tv-ads'
  | 'settings';

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [screenAds, setScreenAds] = useState<ScreenAd[]>([]);
  const [settings, setSettings] = useState<SalonSettings | null>(null);

  // New Service Form
  const [srvName, setSrvName] = useState('');
  const [srvNameGu, setSrvNameGu] = useState('');
  const [srvPrice, setSrvPrice] = useState('250');
  const [srvDuration, setSrvDuration] = useState('30');
  const [srvCategory, setSrvCategory] = useState('Grooming');
  const [srvDesc, setSrvDesc] = useState('');

  // New Staff Form
  const [staffName, setStaffName] = useState('');
  const [staffSpecialty, setStaffSpecialty] = useState('Master Barber');
  const [staffExp, setStaffExp] = useState('4');

  // New Coupon Form
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');
  const [couponType, setCouponType] = useState<'flat' | 'percent'>('flat');
  const [couponValue, setCouponValue] = useState('50');

  // New TV Ad Form
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adBadge, setAdBadge] = useState('SPECIAL OFFER');
  const [adPriceTag, setAdPriceTag] = useState('');
  const [adType, setAdType] = useState<ScreenAd['ad_type']>('promo');
  const [adDuration, setAdDuration] = useState('8');

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [apptRes, srvRes, stfRes, cpnRes, adsRes, setRes] = await Promise.all([
      supabase.from('appointments').select('*').order('created_at', { ascending: false }),
      supabase.from('services').select('*').order('sort_order', { ascending: true }),
      supabase.from('staff').select('*').order('sort_order', { ascending: true }),
      supabase.from('coupons').select('*').order('created_at', { ascending: false }),
      supabase.from('screen_ads').select('*').order('sort_order', { ascending: true }),
      supabase.from('salon_settings').select('*').eq('id', 1).single(),
    ]);

    if (apptRes.error || srvRes.error) {
      setErrorMsg(apptRes.error?.message || srvRes.error?.message || 'Failed to load data.');
    }

    setAppointments(apptRes.data || []);
    setServices(srvRes.data || []);
    setStaffList(stfRes.data || []);
    setCoupons(cpnRes.data || []);
    setScreenAds(adsRes.data || []);
    if (setRes.data) setSettings(setRes.data as SalonSettings);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const todayIso = new Date().toISOString().split('T')[0];

  const stats = useMemo(() => {
    const validAppts = appointments.filter((a) => a.status !== 'cancelled');
    const todayAppts = appointments.filter((a) => a.booking_date === todayIso);
    const totalRevenue = validAppts.reduce((acc, a) => acc + Number(a.final_amount || 0), 0);
    const pendingPayments = validAppts
      .filter((a) => a.payment_status !== 'paid')
      .reduce((acc, a) => acc + Number(a.final_amount || 0), 0);
    const uniquePhones = new Set(appointments.map((a) => a.customer_phone));

    return {
      totalAppointments: appointments.length,
      todayCount: todayAppts.length,
      totalCustomers: uniquePhones.size,
      totalRevenue,
      pendingPayments,
    };
  }, [appointments, todayIso]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleAppointmentStatus = async (id: string, status: AppointmentStatus) => {
    setBusyId(id);
    const { error } = await supabase
      .from('appointments')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
      showToast(`Appointment status updated to ${status}`);
    }
  };

  const handlePaymentStatus = async (id: string, payment_status: PaymentStatus) => {
    setBusyId(id);
    const { error } = await supabase
      .from('appointments')
      .update({ payment_status, updated_at: new Date().toISOString() })
      .eq('id', id);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, payment_status } : a))
      );
      showToast(`Payment marked as ${payment_status}`);
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    setBusyId('add-service');
    const { data, error } = await supabase
      .from('services')
      .insert({
        name: srvName.trim(),
        name_gu: srvNameGu.trim() || null,
        price: Number(srvPrice) || 0,
        duration_minutes: Number(srvDuration) || 30,
        category: srvCategory.trim() || 'Grooming',
        description: srvDesc.trim() || null,
        is_active: true,
        sort_order: services.length + 1,
      })
      .select()
      .single();
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setServices((prev) => [...prev, data as ServiceItem]);
      setSrvName('');
      setSrvNameGu('');
      setSrvDesc('');
      showToast('Service added & live on customer site');
    }
  };

  const handleDeleteService = async (id: string) => {
    setBusyId(id);
    const { error } = await supabase.from('services').delete().eq('id', id);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setServices((prev) => prev.filter((s) => s.id !== id));
      showToast('Service removed');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim()) return;
    setBusyId('add-staff');
    const { data, error } = await supabase
      .from('staff')
      .insert({
        name: staffName.trim(),
        specialty: staffSpecialty.trim() || 'Master Barber',
        experience_years: Number(staffExp) || 3,
        is_active: true,
        sort_order: staffList.length + 1,
      })
      .select()
      .single();
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setStaffList((prev) => [...prev, data as StaffMember]);
      setStaffName('');
      showToast('Barber profile added');
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim() || !couponTitle.trim()) return;
    setBusyId('add-coupon');
    const { data, error } = await supabase
      .from('coupons')
      .insert({
        code: couponCode.trim().toUpperCase(),
        title: couponTitle.trim(),
        discount_type: couponType,
        discount_value: Number(couponValue) || 10,
        is_active: true,
      })
      .select()
      .single();
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setCoupons((prev) => [data as Coupon, ...prev]);
      setCouponCode('');
      setCouponTitle('');
      showToast('Coupon created');
    }
  };

  const handleAddTvAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim()) return;
    setBusyId('add-ad');
    const { data, error } = await supabase
      .from('screen_ads')
      .insert({
        title: adTitle.trim(),
        subtitle: adSubtitle.trim() || null,
        badge_text: adBadge.trim() || 'PROMO',
        price_tag: adPriceTag.trim() || null,
        ad_type: adType,
        duration_seconds: Math.min(60, Math.max(3, Number(adDuration) || 8)),
        sort_order: screenAds.length + 1,
        is_active: true,
      })
      .select()
      .single();
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setScreenAds((prev) => [...prev, data as ScreenAd]);
      setAdTitle('');
      setAdSubtitle('');
      setAdPriceTag('');
      showToast('Big Screen TV slide added');
    }
  };

  const handleDeleteTvAd = async (id: string) => {
    setBusyId(id);
    const { error } = await supabase.from('screen_ads').delete().eq('id', id);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setScreenAds((prev) => prev.filter((a) => a.id !== id));
      showToast('TV slide removed');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusyId('save-settings');
    const { error } = await supabase
      .from('salon_settings')
      .update({
        salon_name: settings.salon_name,
        tagline: settings.tagline,
        phone: settings.phone,
        whatsapp_number: settings.whatsapp_number,
        address: settings.address,
        open_time: settings.open_time,
        close_time: settings.close_time,
        total_chairs: Number(settings.total_chairs) || 2,
        is_emergency_closed: Boolean(settings.is_emergency_closed),
        closure_reason: settings.closure_reason || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
    } else {
      showToast('Salon settings saved');
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar className="h-4 w-4" /> },
    { id: 'services', label: 'Services & Rates', icon: <Scissors className="h-4 w-4" /> },
    { id: 'staff', label: 'Barbers / Staff', icon: <Users className="h-4 w-4" /> },
    { id: 'offers', label: 'Offers & Coupons', icon: <Tag className="h-4 w-4" /> },
    { id: 'tv-ads', label: 'Big Screen TV Ads', icon: <Tv className="h-4 w-4" /> },
    { id: 'settings', label: 'Salon Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      <header className="border-b border-champagne/20 bg-charcoal px-4 py-4">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-[0.22em] text-champagne font-bold">
              REGAL MANE COMMAND CENTER
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ivory">
              Admin Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAllData}
              className="outline-gold-btn inline-flex items-center gap-1.5 text-xs px-3 py-2 min-h-[40px]"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link href="/tv" className="outline-gold-btn inline-flex items-center gap-1.5 text-xs px-3 py-2 min-h-[40px]">
              <Tv className="h-4 w-4" />
              View TV
            </Link>
            <Link href="/" className="gold-btn inline-flex items-center gap-1.5 text-xs px-3.5 py-2 min-h-[40px]">
              <Home className="h-4 w-4" />
              Customer Site
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {notice && (
          <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-4 py-3 text-sm text-emerald-200 font-semibold">
            {notice}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-500/50 bg-red-950/70 px-4 py-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider border transition ${
                  active
                    ? 'border-champagne bg-champagne text-obsidian'
                    : 'border-champagne/25 bg-charcoal text-ivory hover:border-champagne'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW KPIs */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="luxury-card p-5">
                <div className="text-xs text-ivory-muted uppercase">Total Bookings</div>
                <div className="font-serif text-3xl font-bold text-champagne mt-1">
                  {stats.totalAppointments}
                </div>
              </div>
              <div className="luxury-card p-5">
                <div className="text-xs text-ivory-muted uppercase">Today’s Bookings</div>
                <div className="font-serif text-3xl font-bold text-ivory mt-1">
                  {stats.todayCount}
                </div>
              </div>
              <div className="luxury-card p-5">
                <div className="text-xs text-ivory-muted uppercase">Unique Clients</div>
                <div className="font-serif text-3xl font-bold text-champagne-light mt-1">
                  {stats.totalCustomers}
                </div>
              </div>
              <div className="luxury-card p-5">
                <div className="text-xs text-ivory-muted uppercase">Total Revenue</div>
                <div className="font-serif text-3xl font-bold text-emerald-400 mt-1">
                  ₹{stats.totalRevenue}
                </div>
              </div>
              <div className="luxury-card p-5">
                <div className="text-xs text-ivory-muted uppercase">Pending Dues</div>
                <div className="font-serif text-3xl font-bold text-amber-300 mt-1">
                  ₹{stats.pendingPayments}
                </div>
              </div>
            </div>

            <div className="luxury-card p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-champagne">
                Recent Appointments
              </h2>
              {appointments.length === 0 ? (
                <p className="text-sm text-ivory-muted">
                  No appointments recorded yet. Bookings made on the customer page will appear here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {appointments.slice(0, 8).map((appt) => (
                    <div
                      key={appt.id}
                      className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-ivory">
                          {appt.customer_name}{' '}
                          <span className="text-xs text-champagne">({appt.booking_code})</span>
                        </div>
                        <div className="text-xs text-ivory-muted">
                          {appt.customer_phone} · {appt.booking_date} ·{' '}
                          {appt.start_time.slice(0, 5)} · ₹{appt.final_amount}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded-full border border-champagne/40 bg-burgundy/60 px-3 py-1 font-bold uppercase text-champagne-light">
                          {appt.status}
                        </span>
                        <span className="rounded-full border border-white/15 bg-charcoal px-3 py-1 font-semibold uppercase text-ivory-muted">
                          {appt.payment_status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

         {/* APPOINTMENTS MANAGEMENT */}
        {activeTab === 'appointments' && (
          <div className="luxury-card p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-champagne">
              All Appointments & Payments
            </h2>
            {appointments.length === 0 ? (
              <p className="text-sm text-ivory-muted">No appointments found.</p>
            ) : (
              <div className="space-y-3">
                {appointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-ivory text-base">
                        {appt.customer_name} ·{' '}
                        <span className="text-champagne">{appt.booking_code}</span>
                      </div>
                      <div className="text-xs text-ivory-muted">
                        Phone: {appt.customer_phone} · Date: {appt.booking_date} · Time:{' '}
                        {appt.start_time.slice(0, 5)} – {appt.end_time.slice(0, 5)}
                      </div>
                      <div className="text-xs font-semibold text-champagne-light">
                        Amount: ₹{appt.final_amount} · Source: {appt.booking_source}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        disabled={busyId === appt.id}
                        value={appt.status}
                        onChange={(e) =>
                          handleAppointmentStatus(appt.id, e.target.value as AppointmentStatus)
                        }
                        className="luxury-input min-h-[40px] py-1.5 text-xs w-auto"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="in_chair">In Chair</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no_show">No Show</option>
                      </select>

                      <select
                        disabled={busyId === appt.id}
                        value={appt.payment_status}
                        onChange={(e) =>
                          handlePaymentStatus(appt.id, e.target.value as PaymentStatus)
                        }
                        className="luxury-input min-h-[40px] py-1.5 text-xs w-auto"
                      >
                        <option value="unpaid">Unpaid</option>
                        <option value="paid">Paid</option>
                        <option value="refunded">Refunded</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SERVICES MANAGEMENT */}
        {activeTab === 'services' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddService} className="lg:col-span-5 luxury-card p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-champagne flex items-center gap-2">
                <Plus className="h-5 w-5" /> Add Service
              </h2>
              <input
                type="text"
                required
                value={srvName}
                onChange={(e) => setSrvName(e.target.value)}
                placeholder="Service Name (e.g. Beard Spa)"
                className="luxury-input"
              />
              <input
                type="text"
                value={srvNameGu}
                onChange={(e) => setSrvNameGu(e.target.value)}
                placeholder="Gujarati Name (e.g. દાઢી સ્પા)"
                className="luxury-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  value={srvPrice}
                  onChange={(e) => setSrvPrice(e.target.value)}
                  placeholder="Price ₹"
                  className="luxury-input"
                />
                <input
                  type="number"
                  required
                  value={srvDuration}
                  onChange={(e) => setSrvDuration(e.target.value)}
                  placeholder="Minutes"
                  className="luxury-input"
                />
              </div>
              <input
                type="text"
                value={srvCategory}
                onChange={(e) => setSrvCategory(e.target.value)}
                placeholder="Category (Hair, Beard, Facial, Wedding)"
                className="luxury-input"
              />
              <textarea
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
                placeholder="Short description..."
                className="luxury-input min-h-[80px]"
              />
              <button type="submit" disabled={busyId === 'add-service'} className="gold-btn w-full">
                Save Service
              </button>
            </form>

            <div className="lg:col-span-7 luxury-card p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-champagne">
                Active Services ({services.length})
              </h2>
              {services.map((srv) => (
                <div
                  key={srv.id}
                  className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-ivory">
                      {srv.name} {srv.name_gu ? `· ${srv.name_gu}` : ''}
                    </div>
                    <div className="text-xs text-champagne">
                      ₹{srv.price} · {srv.duration_minutes} mins · {srv.category}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === srv.id}
                    onClick={() => handleDeleteService(srv.id)}
                    className="rounded-xl border border-red-500/40 bg-red-950/40 p-2.5 text-red-300 hover:bg-red-900/50"
                    aria-label="Delete service"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STAFF MANAGEMENT */}
        {activeTab === 'staff' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddStaff} className="lg:col-span-5 luxury-card p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-champagne">Add Barber / Staff</h2>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Barber Name"
                className="luxury-input"
              />
              <input
                type="text"
                value={staffSpecialty}
                onChange={(e) => setStaffSpecialty(e.target.value)}
                placeholder="Specialty"
                className="luxury-input"
              />
              <input
                type="number"
                value={staffExp}
                onChange={(e) => setStaffExp(e.target.value)}
                placeholder="Experience (years)"
                className="luxury-input"
              />
              <button type="submit" disabled={busyId === 'add-staff'} className="gold-btn w-full">
                Add Staff Member
              </button>
            </form>

            <div className="lg:col-span-7 luxury-card p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-champagne">
                Team ({staffList.length})
              </h2>
              {staffList.map((st) => (
                <div
                  key={st.id}
                  className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-ivory">{st.name}</div>
                    <div className="text-xs text-ivory-muted">
                      {st.specialty} · {st.experience_years} yrs
                    </div>
                  </div>
                  <span className="rounded-full border border-champagne/40 px-3 py-1 text-xs font-bold text-champagne">
                    ACTIVE
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* OFFERS & COUPONS */}
        {activeTab === 'offers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddCoupon} className="lg:col-span-5 luxury-card p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-champagne">Create Offer Coupon</h2>
              <input
                type="text"
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Code (e.g. ROYAL100)"
                className="luxury-input uppercase"
              />
              <input
                type="text"
                required
                value={couponTitle}
                onChange={(e) => setCouponTitle(e.target.value)}
                placeholder="Offer Title"
                className="luxury-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'flat' | 'percent')}
                  className="luxury-input"
                >
                  <option value="flat">Flat ₹ Off</option>
                  <option value="percent">Percentage % Off</option>
                </select>
                <input
                  type="number"
                  required
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  placeholder="Value"
                  className="luxury-input"
                />
              </div>
              <button type="submit" disabled={busyId === 'add-coupon'} className="gold-btn w-full">
                Create Coupon
              </button>
            </form>

            <div className="lg:col-span-7 luxury-card p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-champagne">
                Active Coupons ({coupons.length})
              </h2>
              {coupons.length === 0 ? (
                <p className="text-sm text-ivory-muted">No coupons created yet.</p>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-champagne">{c.code}</div>
                      <div className="text-xs text-ivory">{c.title}</div>
                    </div>
                    <div className="text-sm font-bold text-emerald-400">
                      {c.discount_type === 'flat' ? `₹${c.discount_value} OFF` : `${c.discount_value}% OFF`}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* BIG SCREEN TV ADS CONTROL */}
        {activeTab === 'tv-ads' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddTvAd} className="lg:col-span-5 luxury-card p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-champagne">Add TV Slide / Ad</h2>
              <input
                type="text"
                required
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder="Slide Headline (e.g. Royal Groom Combo)"
                className="luxury-input"
              />
              <input
                type="text"
                value={adSubtitle}
                onChange={(e) => setAdSubtitle(e.target.value)}
                placeholder="Subtitle / Offer Details"
                className="luxury-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={adBadge}
                  onChange={(e) => setAdBadge(e.target.value)}
                  placeholder="Badge (e.g. WEDDING OFFER)"
                  className="luxury-input"
                />
                <input
                  type="text"
                  value={adPriceTag}
                  onChange={(e) => setAdPriceTag(e.target.value)}
                  placeholder="Price Tag (e.g. ₹1,999)"
                  className="luxury-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={adType}
                  onChange={(e) => setAdType(e.target.value as ScreenAd['ad_type'])}
                  className="luxury-input"
                >
                  <option value="promo">Promotional Offer</option>
                  <option value="service">Service Showcase</option>
                  <option value="wedding">Wedding Package</option>
                  <option value="video">Video Slide</option>
                  <option value="live_queue">Live Queue Highlight</option>
                </select>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={adDuration}
                  onChange={(e) => setAdDuration(e.target.value)}
                  placeholder="Seconds (e.g. 8)"
                  className="luxury-input"
                />
              </div>
              <button type="submit" disabled={busyId === 'add-ad'} className="gold-btn w-full">
                Publish to Big Screen TV
              </button>
            </form>

            <div className="lg:col-span-7 luxury-card p-6 space-y-3">
              <h2 className="font-serif text-2xl font-bold text-champagne">
                Big Screen Slides ({screenAds.length})
              </h2>
              {screenAds.length === 0 ? (
                <p className="text-sm text-ivory-muted">
                  No custom TV slides added yet. TV automatically showcases active services until you add slides here.
                </p>
              ) : (
                screenAds.map((ad) => (
                  <div
                    key={ad.id}
                    className="rounded-xl border border-champagne/20 bg-obsidian/70 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-ivory">
                        {ad.title}{' '}
                        {ad.price_tag && (
                          <span className="text-champagne">· {ad.price_tag}</span>
                        )}
                      </div>
                      <div className="text-xs text-ivory-muted">
                        {ad.ad_type.toUpperCase()} · {ad.duration_seconds}s duration
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === ad.id}
                      onClick={() => handleDeleteTvAd(ad.id)}
                      className="rounded-xl border border-red-500/40 bg-red-950/40 p-2.5 text-red-300 hover:bg-red-900/50"
                      aria-label="Delete slide"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

          {/* SALON SETTINGS */}
        {activeTab === 'settings' && settings && (
          <form onSubmit={handleSaveSettings} className="luxury-card p-6 max-w-2xl space-y-4">
            <h2 className="font-serif text-2xl font-bold text-champagne">
              Salon Settings & Timings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-ivory-muted mb-1">Salon Name</label>
                <input
                  type="text"
                  value={settings.salon_name}
                  onChange={(e) => setSettings({ ...settings, salon_name: e.target.value })}
                  className="luxury-input"
                />
              </div>
              <div>
                <label className="block text-xs text-ivory-muted mb-1">Total Chairs</label>
                <input
                  type="number"
                  min={1}
                  value={settings.total_chairs}
                  onChange={(e) =>
                    setSettings({ ...settings, total_chairs: Number(e.target.value) || 1 })
                  }
                  className="luxury-input"
                />
              </div>
              <div>
                <label className="block text-xs text-ivory-muted mb-1">Open Time</label>
                <input
                  type="time"
                  value={String(settings.open_time).slice(0, 5)}
                  onChange={(e) => setSettings({ ...settings, open_time: e.target.value })}
                  className="luxury-input"
                />
              </div>
              <div>
                <label className="block text-xs text-ivory-muted mb-1">Close Time</label>
                <input
                  type="time"
                  value={String(settings.close_time).slice(0, 5)}
                  onChange={(e) => setSettings({ ...settings, close_time: e.target.value })}
                  className="luxury-input"
                />
              </div>
              <div>
                <label className="block text-xs text-ivory-muted mb-1">Phone</label>
                <input
                  type="text"
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                  className="luxury-input"
                />
              </div>
              <div>
                <label className="block text-xs text-ivory-muted mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={settings.whatsapp_number}
                  onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                  className="luxury-input"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-ivory-muted mb-1">Address</label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="luxury-input"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-ivory pt-1">
              <input
                type="checkbox"
                checked={Boolean(settings.is_emergency_closed)}
                onChange={(e) =>
                  setSettings({ ...settings, is_emergency_closed: e.target.checked })
                }
              />
              Emergency / Temporary Salon Closure
            </label>
            <button type="submit" disabled={busyId === 'save-settings'} className="gold-btn">
              Save Salon Settings
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
