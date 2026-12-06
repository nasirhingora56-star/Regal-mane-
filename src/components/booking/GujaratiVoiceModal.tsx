'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, X, CheckCircle2 } from 'lucide-react';
import type { ServiceItem } from '@/types/database';

interface GujaratiVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  services: ServiceItem[];
  onSelectService: (service: ServiceItem) => void;
}

export default function GujaratiVoiceModal({
  isOpen,
  onClose,
  services,
  onSelectService,
}: GujaratiVoiceModalProps) {
  const [statusText, setStatusText] = useState(
    'બટન દબાવીને તમારી સેવા બોલો (જેમ કે: હેરકટ, દાઢી, મસાજ)'
  );
  const [heardText, setHeardText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const speak = (msg: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(msg);
      utter.lang = 'gu-IN';
      window.speechSynthesis.speak(utter);
    }
  };

  const matchServiceFromSpeech = (transcript: string): ServiceItem | undefined => {
    const q = transcript.toLowerCase();
    return services.find((s) => {
      const en = s.name.toLowerCase();
      const gu = (s.name_gu || '').toLowerCase();
      if (q.includes('haircut') || q.includes('hair cut') || q.includes('હેરકટ') || q.includes('હેર કટ')) {
        return en.includes('haircut') || gu.includes('હેરકટ');
      }
      if (q.includes('beard') || q.includes('દાઢી')) {
        return en.includes('beard') || gu.includes('દાઢી');
      }
      if (q.includes('shave') || q.includes('શેવ')) {
        return en.includes('shave') || gu.includes('શેવ');
      }
      if (q.includes('facial') || q.includes('ફેશિયલ')) {
        return en.includes('facial') || gu.includes('ફેશિયલ');
      }
      if (q.includes('wedding') || q.includes('વેડિંગ') || q.includes('ગ્રૂમ')) {
        return en.includes('wedding') || gu.includes('વેડિંગ');
      }
      if (q.includes('colour') || q.includes('color') || q.includes('કલર')) {
        return en.includes('colour') || en.includes('color') || gu.includes('કલર');
      }
      return false;
    });
  };

  const startListening = () => {
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setStatusText('આ બ્રાઉઝરમાં વોઇસ સપોર્ટ નથી. નીચેથી સીધી સેવા પસંદ કરો.');
      setListening(false);
      return;
    }

    try {
      recognitionRef.current?.abort();
      const rec = new SpeechRecognition();
      rec.lang = 'gu-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      setListening(true);
      setHeardText('');
      setStatusText('સાંભળી રહ્યો છું... તમારી સેવા બોલો');

      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setHeardText(transcript);
        const matched = matchServiceFromSpeech(transcript);
        if (matched) {
          setStatusText(`મળી ગઈ: ${matched.name} (${matched.name_gu || ''})`);
          speak(`${matched.name} પસંદ થઈ છે.`);
          setTimeout(() => {
            setListening(false);
            onSelectService(matched);
            onClose();
          }, 700);
        } else {
          setStatusText('સેવા સમજાઈ નથી. ફરી બોલો અથવા નીચેથી પસંદ કરો.');
          setListening(false);
        }
      };

      rec.onerror = () => {
        setListening(false);
        setStatusText('બટન દબાવીને ફરી બોલો અથવા નીચેથી સેવા પસંદ કરો.');
      };

      rec.onend = () => {
        setListening(false);
      };

      rec.start();
    } catch {
      setListening(false);
      setStatusText('વોઇસ શરૂ કરવામાં તકલીફ આવી. નીચેથી સેવા પસંદ કરો.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      startListening();
    } else {
      recognitionRef.current?.abort();
      setListening(false);
    }
    return () => {
      recognitionRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="luxury-card w-full max-w-lg p-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Voice Modal"
          className="absolute right-4 top-4 rounded-xl border border-champagne/30 p-2 text-ivory hover:bg-champagne/10"
        >
          <X className="h-5 w-5 text-champagne" />
        </button>

        <div className="text-center space-y-2 mb-5">
          <span className="inline-block rounded-full border border-champagne/40 bg-burgundy px-3 py-1 text-xs font-semibold tracking-wider text-champagne">
            VOICE ASSISTED BOOKING
          </span>
          <h3 className="font-serif text-2xl font-bold text-champagne">
            Gujarati & English Voice Assistant
          </h3>
          <p className="text-sm text-ivory font-semibold">{statusText}</p>
          {heardText && (
            <p className="text-xs text-ivory-muted">
              Heard: <span className="text-champagne-light">“{heardText}”</span>
            </p>
          )}
        </div>

        <div className="flex justify-center mb-5">
          <button
            type="button"
            onClick={listening ? () => recognitionRef.current?.stop() : startListening}
            className={`flex items-center gap-2 rounded-full px-6 py-3 font-bold transition ${
              listening
                ? 'bg-burgundy text-ivory border border-champagne animate-pulse'
                : 'gold-btn'
            }`}
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            {listening ? 'Stop Listening' : 'Speak Service Now'}
          </button>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          <p className="text-xs uppercase tracking-wider text-ivory-muted">
            Or tap a service directly:
          </p>
          {services.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => {
                onSelectService(srv);
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-xl border border-champagne/25 bg-obsidian/80 px-4 py-3 text-left hover:border-champagne transition"
            >
              <div>
                <div className="font-semibold text-ivory">
                  {srv.name} {srv.name_gu ? `· ${srv.name_gu}` : ''}
                </div>
                <div className="text-xs text-ivory-muted">
                  ₹{srv.price} · {srv.duration_minutes} mins
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 text-champagne shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
    }
