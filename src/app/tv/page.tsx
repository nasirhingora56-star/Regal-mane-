'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Clock, CalendarCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Appointment, ScreenAd, ServiceItem } from '@/types/database';

interface TvSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  priceTag?: string | null;
  mediaUrl?: string | null;
  adType: ScreenAd['ad_type'];
  durationSeconds: number;
}

export default function TvDisplayPage() {
  const supabase = useMemo(() => createClient(), []);
  const [slides, setSlides] = useState<TvSlide[]>([]);
  const [todayQueue, setTodayQueue] = useState<Appointment[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [nowClock, setNowClock] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setNowClock(
        d.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadTvContent() {
      const todayIso = new Date().toISOString().split('T')[0];

      const [adsRes, servicesRes, apptRes] = await Promise.all([
        supabase
          .from('screen_ads')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('services')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('appointments')
          .select('*')
          .eq('booking_date', todayIso)
          .in('status', ['confirmed', 'in_chair'])
          .order('start_time', { ascending: true })
          .limit(6),
      ]);

      if (!active) return;

      const builtSlides: TvSlide[] = [];
      const ads: ScreenAd[] = adsRes.data || [];
      const services: ServiceItem[] = servicesRes.data || [];

      for (const ad of ads) {
        builtSlides.push({
          id: ad.id,
          badge: ad.badge_text || ad.ad_type.toUpperCase(),
          title: ad.title,
          subtitle: ad.subtitle || 'REGAL MANE · Luxury Men’s Grooming Lounge',
          priceTag: ad.price_tag,
          mediaUrl: ad.media_url,
          adType: ad.ad_type,
          durationSeconds: ad.duration_seconds || 8,
        });
      }

      if (builtSlides.length === 0) {
        for (const srv of services) {
          builtSlides.push({
            id: srv.id,
            badge: `${srv.category.toUpperCase()} · ${srv.duration_minutes} MINS`,
            title: srv.name_gu ? `${srv.name} · ${srv.name_gu}` : srv.name,
            subtitle:
              srv.description ||
              'Precision grooming crafted with sanitized tools & royal care.',
            priceTag: `₹${srv.price}`,
            mediaUrl: srv.image_url,
            adType: 'service',
            durationSeconds: 7,
          });
        }
      }

      if (builtSlides.length === 0) {
        builtSlides.push({
          id: 'default-regal',
          badge: 'REGAL MANE',
          title: 'Royal Grooming Experience',
          subtitle: 'Scan QR or visit reception to reserve your grooming chair.',
          priceTag: 'OPEN NOW',
          adType: 'promo',
          durationSeconds: 8,
        });
      }

      setSlides(builtSlides);
      setActiveIndex(0);
      setTodayQueue(apptRes.data || []);
    }

    loadTvContent();

    const channel = supabase
      .channel('regal-tv-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'screen_ads' },
        () => loadTvContent()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'services' },
        () => loadTvContent()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments' },
        () => loadTvContent()
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const currentSlide = slides[activeIndex] || slides[0];
    const ms = Math.max(3, currentSlide.durationSeconds || 8) * 1000;
    const timeout = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => clearTimeout(timeout);
  }, [slides, activeIndex]);

  const current = slides[activeIndex];

  return (
    <div className="min-h-screen w-full bg-obsidian text-ivory flex flex-col justify-between overflow-hidden select-none">
      {/* Top TV Header (Display only, zero admin controls) */}
      <header className="flex items-center justify-between border-b border-champagne/25 bg-charcoal/90 px-8 py-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-champagne bg-burgundy font-serif text-2xl font-bold text-champagne">
            R
          </div>
          <div>
            <div className="font-serif text-2xl font-bold tracking-widest text-champagne">
              REGAL MANE
            </div>
            <div className="text-xs uppercase tracking-[0.22em] text-ivory-muted">
              Luxury Men’s Grooming Showcase
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-champagne font-semibold text-lg">
            <Clock className="h-5 w-5" />
            <span>{nowClock}</span>
          </div>
          <span className="rounded-full border border-emerald-400/40 bg-emerald-950 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
            LIVE DISPLAY
          </span>
        </div>
      </header>

      {/* Main Landscape TV Content */}
      <main className="flex-1 grid grid-cols-12 gap-6 p-8 items-stretch">
        {/* Left 8 Columns: Active Slide / Promo / Video / Service */}
        <div className="col-span-12 lg:col-span-8 luxury-card p-8 flex flex-col justify-between bg-gradient-to-br from-charcoal via-charcoal to-burgundy/40 relative overflow-hidden">
          {current ? (
            <>
              <div className="space-y-4 z-10">
                <span className="inline-flex items-center gap-2 rounded-full border border-champagne/50 bg-burgundy/80 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-champagne">
                  <Sparkles className="h-4 w-4" />
                  {current.badge}
                </span>

                <h1 className="font-serif text-5xl xl:text-6xl font-bold text-ivory leading-tight">
                  {current.title}
                </h1>

                <p className="text-xl text-ivory-muted max-w-3xl leading-relaxed">
                  {current.subtitle}
                </p>
              </div>

              {current.mediaUrl && current.adType === 'video' ? (
                <div className="my-6 rounded-2xl overflow-hidden border border-champagne/30 max-h-[340px]">
                  <video
                    src={current.mediaUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : current.mediaUrl ? (
                <div className="my-6 rounded-2xl overflow-hidden border border-champagne/30 max-h-[340px]">
                  <img
                    src={current.mediaUrl}
                    alt={current.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : null}

              <div className="flex items-center justify-between pt-6 border-t border-champagne/20 z-10">
                <div className="flex items-center gap-2">
                  {slides.map((s, idx) => (
                    <span
                      key={s.id}
                      className={`h-2.5 rounded-full transition-all ${
                        idx === activeIndex ? 'w-10 bg-champagne' : 'w-2.5 bg-champagne/25'
                      }`}
                    />
                  ))}
                </div>

                {current.priceTag && (
                  <div className="rounded-2xl border border-champagne bg-champagne/15 px-6 py-2.5 font-serif text-3xl font-bold text-champagne">
                    {current.priceTag}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="m-auto text-xl text-ivory-muted">Loading showcase...</div>
          )}
        </div>

        {/* Right 4 Columns: Live Chair Queue + Quick QR Booking Info */}
        <aside className="col-span-12 lg:col-span-4 flex flex-col justify-between gap-6">
          <div className="luxury-card p-6 flex-1 space-y-4">
            <div className="flex items-center justify-between border-b border-champagne/20 pb-3">
              <div className="flex items-center gap-2 text-champagne font-bold uppercase tracking-wider text-sm">
                <CalendarCheck className="h-5 w-5" />
                Today’s Active Queue
              </div>
              <span className="text-xs text-ivory-muted">{todayQueue.length} slots</span>
            </div>

            {todayQueue.length === 0 ? (
              <p className="text-sm text-ivory-muted py-6">
                Chairs open — walk in or scan QR to book your slot right away.
              </p>
            ) : (
              <div className="space-y-3">
                {todayQueue.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-champagne/20 bg-obsidian/80 px-4 py-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-ivory text-base">{item.customer_name}</div>
                      <div className="text-xs text-champagne font-semibold">
                        {item.start_time.slice(0, 5)} – {item.end_time.slice(0, 5)} ·{' '}
                        {item.booking_code}
                      </div>
                    </div>
                    <span className="rounded-full border border-champagne/40 bg-burgundy/60 px-3 py-1 text-[11px] font-bold uppercase text-champagne-light">
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="luxury-card p-6 border-champagne/50 bg-gradient-to-r from-burgundy/60 to-charcoal flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-widest text-champagne font-bold">
                INSTANT BOOKING
              </div>
              <div className="font-serif text-2xl font-bold text-ivory">
                Reserve Your Chair
              </div>
              <p className="text-xs text-ivory-muted">
                Open <span className="text-champagne-light font-semibold">regal-mane.vercel.app</span> on your phone
              </p>
            </div>
            <div className="h-20 w-20 rounded-2xl border-2 border-champagne bg-obsidian flex items-center justify-center text-center p-2 shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-champagne leading-tight">
                SCAN & BOOK
              </span>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
      }
