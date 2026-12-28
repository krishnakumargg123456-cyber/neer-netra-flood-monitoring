import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Square, X, AlertTriangle, Navigation, PhoneCall, ShieldAlert } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT } from '../data/i18n';

/**
 * Full-screen Emergency Siren TEST interface.
 * Clearly labeled TEST MODE — never autoplays audio and never sends real notifications.
 */
export const EmergencySirenOverlay: React.FC = () => {
  const { sirenActive, setSirenActive, sirenAlertTitle, setActiveModule, language } = usePlatform();
  const t = UI_TEXT[language];
  const [audioOn, setAudioOn] = useState(false);
  const [volume, setVolume] = useState(0.5); // 0 to 1
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const intervalRef = useRef<number | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const stopAudio = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    gainRef.current = null;
    setAudioOn(false);
  };

  useEffect(() => {
    if (!sirenActive) {
      stopAudio();
    }
    return () => stopAudio();
  }, [sirenActive]);

  useEffect(() => {
    if (!sirenActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAudio();
        setSirenActive(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sirenActive, setSirenActive]);

  useEffect(() => {
    if (gainRef.current && audioCtxRef.current) {
      gainRef.current.gain.setValueAtTime(
        Math.max(0.01, volume * 0.25),
        audioCtxRef.current.currentTime
      );
    }
  }, [volume]);

  const startTestSiren = () => {
    if (audioOn) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(Math.max(0.01, volumeRef.current * 0.25), ctx.currentTime);
      masterGain.connect(ctx.destination);
      gainRef.current = masterGain;

      const playSweep = () => {
        if (!audioCtxRef.current || !gainRef.current) return;
        const t = audioCtxRef.current.currentTime;
        const osc = audioCtxRef.current.createOscillator();
        const env = audioCtxRef.current.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(580, t);
        osc.frequency.linearRampToValueAtTime(860, t + 0.42);
        osc.frequency.linearRampToValueAtTime(580, t + 0.85);
        env.gain.setValueAtTime(0.01, t);
        env.gain.linearRampToValueAtTime(1, t + 0.08);
        env.gain.linearRampToValueAtTime(0.01, t + 0.9);
        osc.connect(env);
        env.connect(gainRef.current);
        osc.start(t);
        osc.stop(t + 0.92);
      };

      playSweep();
      intervalRef.current = window.setInterval(playSweep, 1050);
      setAudioOn(true);
    } catch {
      setAudioOn(false);
    }
  };

  if (!sirenActive) return null;

  return (
    <div
      className="fixed inset-0 z-[2200] bg-[#7A1B1B] text-white flex flex-col justify-between p-5 sm:p-10 overflow-y-auto"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="emergency-siren-title"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/20 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="px-3 py-1 rounded bg-white text-[#7A1B1B] text-xs font-extrabold tracking-wider uppercase">
            TEST MODE
          </span>
          <span className="text-xs sm:text-sm font-medium text-red-100">
            Simulated Audio Warning — Not a Real Emergency Alert
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            stopAudio();
            setSirenActive(false);
          }}
          className="px-4 py-2 text-xs sm:text-sm font-medium bg-white/15 hover:bg-white/25 rounded-md transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <X className="w-4 h-4" />
          Close Test
        </button>
      </div>

      {/* Main Content */}
      <div className="max-w-2xl mx-auto text-center py-6 sm:py-10 space-y-5">
        <div className="w-20 h-20 rounded-full bg-white/12 border-2 border-white/30 mx-auto flex items-center justify-center">
          <AlertTriangle className="w-10 h-10 text-white" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-red-200">
            NeerNetra Public Warning System · DND-Bypass Lock Alert (APK Target)
          </p>
          <h2
            id="emergency-siren-title"
            className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight"
          >
            {t.sirenHeading}
          </h2>
          <p className="text-sm sm:text-base text-red-100 font-medium">
            {sirenAlertTitle}
          </p>
        </div>

        <p className="text-sm text-red-50/90 leading-relaxed max-w-xl mx-auto">
          Test the NeerNetra emergency audio notification system. Audio does not play automatically
          and no external alerts, SMS messages, or emergency dispatches are sent during this test.
        </p>

        {/* Playback Controls */}
        <div className="bg-black/20 border border-white/15 rounded-xl p-5 space-y-4 max-w-md mx-auto">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startTestSiren}
              disabled={audioOn}
              className="px-5 py-2.5 text-sm font-semibold bg-white text-[#7A1B1B] rounded-md hover:bg-red-50 disabled:opacity-60 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              {audioOn ? 'Siren Playing…' : 'Play Test Siren'}
            </button>
            <button
              type="button"
              onClick={stopAudio}
              disabled={!audioOn}
              className="px-5 py-2.5 text-sm font-semibold border border-white/40 text-white rounded-md hover:bg-white/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop Siren
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-red-100">
            <label htmlFor="siren-volume" className="font-medium whitespace-nowrap">
              Volume ({Math.round(volume * 100)}%)
            </label>
            <input
              id="siren-volume"
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="flex-1 accent-white cursor-pointer"
            />
          </div>
        </div>

        {/* Notice & Quick Navigation */}
        <div className="flex items-center justify-center gap-1.5 text-xs text-red-200 pt-1">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>In a real flood emergency, follow verified local authority orders immediately.</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setSirenActive(false);
              setActiveModule('sos');
            }}
            className="px-5 py-2.5 text-xs font-semibold bg-[#183D32] text-white rounded-md hover:bg-[#112D24] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Emergency SOS
          </button>
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setSirenActive(false);
              setActiveModule('routing');
            }}
            className="px-5 py-2.5 text-xs font-semibold border border-white/40 text-white rounded-md hover:bg-white/10 transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5" />
            Safe Shelters
          </button>
        </div>
      </div>

      {/* Footer Emergency Helplines */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-red-100 border-t border-white/20 pt-4">
        <span>National Emergency: 112 · Disaster Helpline: 1070 / 1077 · NDRF Control: +91-11-24363260</span>
        <span>NeerNetra TEST MODE · No real broadcast transmitted</span>
      </div>
    </div>
  );
};
