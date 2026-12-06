import React from 'react';
import Link from 'next/link';
import {
  MapPin,
  Phone,
  Sparkles,
  Star,
  Tag,
  Tv,
  ShieldCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import GuidedBookingWizard from '@/components/booking/GuidedBookingWizard';
import type {
  Coupon,
  ReviewItem,
  SalonSettings,
  ServiceItem,
  StaffMember,
} from '@/types/database';

export const dynamic = 'force-dynamic';

const FALLBACK_SETTINGS: SalonSettings = {
  id: 1,
  salon_name: 'REGAL MANE',
  tagline: 'Ultra-Luxury Men’s Grooming Lounge',
  phone: '+91 98765 43210',
  whatsapp_number: '919876543210',
  address: 'Royal Arcade, Ring Road, Rajkot, Gujarat',
  map_embed_url: null,
  open_time: '09:30',
  close_time: '21:30',
  weekly_off_day: null,
  total_chairs: 2,
  slot_interval_minutes: 15,
  is_emergency_closed: false,
  closure_reason: null,
  updated_at: new Date().toISOString(),
};

export default async function HomePage() {
  const supabase = createClient();

  const [servicesRes, staffRes, settingsRes, reviewsRes, couponsRes] = await Promise.all([
    supabase.from('services').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('staff').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('salon_settings').select('*').eq('id', 1).single(),
    supabase.from('reviews').select('*').eq('is_featured', true).order('created_at', { ascending: false }),
    supabase.from('coupons').select('*').eq('is_active', true).order('created_at', { ascending: false }),
  ]);

  const services: ServiceItem[] = servicesRes.data || [];
  const staffList: StaffMember[] = staffRes.data || [];
  const settings: SalonSettings = (settingsRes.data as SalonSettings) || FALLBACK_SETTINGS;
  const reviews: ReviewItem[] = reviewsRes.data || [];
  const coupons: Coupon[] = couponsRes.data || [];

  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      {/* Top Luxury Header */}
      <header className="sticky top-0 z-40 border-b border-champagne/20 bg-obsidian/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-champagne bg-burgundy text-champagne font-serif text-xl font-bold">
              R
            </div>
            <div>
              <span className="font-serif text-xl font-bold tracking-wider text-champagne">
                {settings.salon_name || 'REGAL MANE'}
              </span>
              <p className="text-[11px] uppercase tracking-widest text-ivory-muted">
                Men’s Grooming Lounge
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-ivory-muted">
            <a href="#booking-hub" className="hover:text-champagne transition">
              Book Chair
            </a>
            <a href="#services" className="hover:text-champagne transition">
              Services
            </a>
            <a href="#barbers" className="hover:text-champagne transition">
              Master Barbers
            </a>
            <a href="#reviews" className="hover:text-champagne transition">
              Reviews
            </a>
            <a href="#location" className="hover:text-champagne transition">
              Location
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/tv" className="outline-gold-btn inline-flex items-center gap-1.5 text-xs px-3 py-2 min-h-[40px]">
              <Tv className="h-4 w-4" />
              TV Mode
            </Link>
            <Link href="/admin" className="gold-btn inline-flex items-center gap-1.5 text-xs px-3.5 py-2 min-h-[40px]">
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 space-y-16">
        {/* Hero & About Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-champagne/40 bg-burgundy/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-champagne">
              <Sparkles className="h-3.5 w-3.5" />
              {settings.tagline}
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-bold leading-tight text-ivory">
              Crafted for Gentlemen.{' '}
              <span className="text-champagne">Defined by Precision.</span>
            </h1>
            <p className="text-base text-ivory-muted max-w-2xl leading-relaxed">
              Experience bespoke scissor work, royal beard sculpting, hot-towel rituals,
              detan facials, and complete wedding groom styling in a calm, hygienic
              black-and-gold sanctuary.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a href="#booking-hub" className="gold-btn inline-flex items-center justify-center">
                Reserve Your Chair
              </a>
              <a href="#services" className="outline-gold-btn inline-flex items-center justify-center">
                Explore Services & Rates
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 luxury-card p-6 space-y-4 bg-gradient-to-br from-charcoal via-charcoal to-burgundy/30">
            <div className="flex items-center justify-between border-b border-champagne/20 pb-3">
              <span className="text-xs uppercase tracking-widest text-champagne font-bold">
                Salon Timings
              </span>
              <span className="text-xs text-ivory-muted">
                {String(settings.open_time).slice(0, 5)} – {String(settings.close_time).slice(0, 5)}
              </span>
            </div>
            <p className="text-sm text-ivory-muted leading-relaxed">
              Every session uses sanitized tools, premium grooming formulations, and
              real-time chair scheduling so you never wait unnecessarily.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl border border-champagne/20 bg-obsidian/70 p-3.5">
                <div className="font-serif text-2xl font-bold text-champagne">
                  {settings.total_chairs || 2}
                </div>
                <div className="text-xs text-ivory-muted">Luxury Grooming Chairs</div>
              </div>
              <div className="rounded-xl border border-champagne/20 bg-obsidian/70 p-3.5">
                <div className="font-serif text-2xl font-bold text-champagne">
                  {services.length}
                </div>
                <div className="text-xs text-ivory-muted">Signature Services</div>
              </div>
            </div>
          </div>
        </section>

        {/* Active Offers / Coupons */}
        {coupons.length > 0 && (
          <section className="luxury-card p-6 flex flex-wrap items-center justify-between gap-4 border-champagne/40 bg-burgundy/25">
            <div className="flex items-center gap-3">
              <Tag className="h-5 w-5 text-champagne shrink-0" />
              <div>
                <h2 className="font-serif text-xl font-bold text-champagne">
                  Exclusive Offers & Coupons
                </h2>
                <p className="text-xs text-ivory-muted">
                  Apply code during step-by-step booking for instant savings.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {coupons.map((c) => (
                <span
                  key={c.id}
                  className="rounded-xl border border-champagne/50 bg-obsidian px-3.5 py-2 text-xs font-bold text-champagne-light"
                >
                  {c.code} ·{' '}
                  {c.discount_type === 'flat' ? `₹${c.discount_value} OFF` : `${c.discount_value}% OFF`}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Main Menu + Step-by-Step Booking Hub */}
        <section id="booking-hub" className="scroll-mt-24">
          <GuidedBookingWizard
            services={services}
            staffList={staffList}
            settings={settings}
            coupons={coupons}
            initialMode="menu"
          />
        </section>

        {/* Services & Pricing */}
        <section id="services" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-champagne font-semibold">
              MENU & PRICING
            </p>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ivory mt-1">
              Signature Services
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((srv) => (
              <div key={srv.id} className="luxury-card p-5 flex flex-col justify-between gap-4">
                {srv.image_url && (
                  <img
                    src={srv.image_url}
                    alt={srv.name}
                    className="h-40 w-full rounded-xl object-cover border border-champagne/15"
                  />
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-wider text-champagne font-semibold">
                      {srv.category}
                    </span>
                    <span className="text-xs text-ivory-muted">{srv.duration_minutes} mins</span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-ivory">
                    {srv.name} {srv.name_gu ? `· ${srv.name_gu}` : ''}
                  </h3>
                  {srv.description && (
                    <p className="text-sm text-ivory-muted">{srv.description}</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-champagne/15">
                  <span className="font-serif text-2xl font-bold text-champagne">₹{srv.price}</span>
                  <a href="#booking-hub" className="outline-gold-btn text-xs px-4 py-2 min-h-[38px]">
                    Book Now
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Barbers / Staff */}
        <section id="barbers" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-champagne font-semibold">
              THE ARTISANS
            </p>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ivory mt-1">
              Master Barbers & Stylists
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {staffList.map((member) => (
              <div key={member.id} className="luxury-card p-5 space-y-2">
                {member.avatar_url && (
                  <img
                    src={member.avatar_url}
                    alt={member.name}
                    className="h-44 w-full rounded-xl object-cover border border-champagne/15 mb-2"
                  />
                )}
                <h3 className="font-serif text-2xl font-bold text-champagne">{member.name}</h3>
                <p className="text-sm font-semibold text-ivory">{member.specialty}</p>
                <p className="text-xs text-ivory-muted">{member.experience_years} Years Experience</p>
                {member.bio && <p className="text-xs text-ivory-muted pt-1">{member.bio}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials / Reviews */}
        <section id="reviews" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-champagne font-semibold">
              CLIENT EXPERIENCES
            </p>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ivory mt-1">
              What Gentlemen Say
            </h2>
          </div>

          {reviews.length === 0 ? (
            <div className="luxury-card p-6 text-sm text-ivory-muted">
              Verified client reviews will appear here as visits are completed.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="luxury-card p-5 space-y-3">
                  <div className="flex items-center gap-1 text-champagne">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-champagne text-champagne" />
                    ))}
                  </div>
                  <p className="text-sm text-ivory leading-relaxed">“{rev.comment}”</p>
                  <div className="text-xs font-semibold text-champagne-light">
                    {rev.customer_name}
                    {rev.service_name ? ` · ${rev.service_name}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Contact & Location */}
        <section id="location" className="scroll-mt-24 luxury-card p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-[0.22em] text-champagne font-semibold">
              VISIT THE LOUNGE
            </p>
            <h2 className="font-serif text-3xl font-bold text-ivory">
              {settings.salon_name || 'REGAL MANE'}
            </h2>
            <div className="flex items-start gap-3 text-sm text-ivory-muted">
              <MapPin className="h-5 w-5 text-champagne shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-ivory-muted">
              <Phone className="h-5 w-5 text-champagne shrink-0" />
              <span>{settings.phone}</span>
            </div>
          </div>

          <div className="rounded-xl border border-champagne/20 bg-obsidian/70 p-5 flex flex-col justify-between gap-4">
            <p className="text-sm text-ivory-muted">
              Scan the salon QR code at reception or use our guided booking above to lock
              your preferred chair and time slot in seconds.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="#booking-hub" className="gold-btn text-sm">
                Book Appointment
              </a>
              <Link href="/tv" className="outline-gold-btn text-sm">
                Open TV Display
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-champagne/15 py-6 text-center text-xs text-ivory-muted">
        © {new Date().getFullYear()} {settings.salon_name || 'REGAL MANE'}. All rights reserved.
      </footer>
    </div>
  );
          }

