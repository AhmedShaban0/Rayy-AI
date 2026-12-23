import React, { useEffect, useRef, useState } from 'react';
import AnimatedRayyIcon from './AnimatedRayyIcon';

/**
 * Silky 60fps Branded Loading / Splash Screen with complete 100% Rayy AI Logo reveal.
 * Lightweight GPU-friendly gradients (no heavy multi-layer blur jank) so every frame is smooth.
 */
export default function SplashLoader({
  lang = 'ar',
  theme = 'light',
  durationMs = 2300,
  subtitle = null,
  onFinish,
}) {
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Icon finishes 100% of its draw+pixels ~400ms before the splash starts fading out
  const iconDurationSec = Math.max(1.2, (durationMs - 400) / 1000);

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), durationMs);
    const doneTimer = setTimeout(() => {
      setHidden(true);
      onFinishRef.current?.();
    }, durationMs + 420);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [durationMs]);

  if (hidden) return null;

  const isDark = theme === 'dark';
  const defaultSub =
    lang === 'ar'
      ? 'جاري تجهيز بيانات الأقمار الصناعية والري الذكي...'
      : 'Loading Sentinel-2 satellite & smart irrigation intelligence...';

  return (
    <div
      dir="ltr"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center transition-opacity duration-400 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        willChange: 'opacity',
        backgroundColor: isDark ? '#071020' : '#F8FAFC',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 30% 30%, rgba(0, 166, 105, 0.14), transparent 46%), radial-gradient(circle at 72% 68%, rgba(46, 182, 247, 0.16), transparent 48%)'
          : 'radial-gradient(circle at 30% 30%, rgba(0, 166, 105, 0.10), transparent 46%), radial-gradient(circle at 72% 68%, rgba(46, 182, 247, 0.12), transparent 48%)',
      }}
    >
      <style>{`
        @keyframes rayyWordReveal {
          0%, 30% { opacity: 0; transform: translateX(-14px); }
          58%     { opacity: 1; transform: translateX(0); }
          100%    { opacity: 1; transform: translateX(0); }
        }
        @keyframes rayyAiPop {
          0%, 52% { opacity: 0; transform: scale(0.45); }
          72%     { opacity: 1; transform: scale(1.1); }
          82%     { opacity: 1; transform: scale(1); }
          100%    { opacity: 1; transform: scale(1); }
        }
        @keyframes rayyBarFill {
          0%   { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
        .splash-word {
          will-change: transform, opacity;
          animation: rayyWordReveal ${iconDurationSec}s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .splash-ai {
          will-change: transform, opacity;
          animation: rayyAiPop ${iconDurationSec}s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .splash-bar {
          transform-origin: left center;
          will-change: transform;
          animation: rayyBarFill ${Math.max(1.0, (durationMs - 120) / 1000)}s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
      `}</style>

      {/* Center Lockup */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="flex items-center gap-4 sm:gap-5 px-6">
          <div className="relative w-24 h-28 sm:w-28 sm:h-32 flex items-center justify-center">
            <AnimatedRayyIcon
              className="w-full h-full"
              durationSec={iconDurationSec}
              loop={false}
            />
          </div>

          <div className="flex items-center gap-3">
            <span
              className="splash-word text-5xl sm:text-6xl font-extrabold"
              style={{
                fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
                color: isDark ? '#FFFFFF' : '#0B1528',
                letterSpacing: '-0.03em',
              }}
            >
              Rayy
            </span>
            <span
              className="splash-ai px-3.5 py-1 rounded-full text-xl sm:text-2xl font-extrabold text-white shadow-md"
              style={{
                background: 'var(--grad-rayy-ai)',
                fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
              }}
            >
              AI
            </span>
          </div>
        </div>

        <p
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="mt-5 text-xs sm:text-sm font-semibold"
          style={{ color: isDark ? '#CBD5E1' : '#475569' }}
        >
          {subtitle || defaultSub}
        </p>

        <div
          className="mt-5 w-52 sm:w-60 h-1.5 rounded-full overflow-hidden"
          style={{ backgroundColor: isDark ? 'rgba(182, 227, 250, 0.16)' : 'rgba(11, 21, 40, 0.08)' }}
        >
          <div
            className="splash-bar w-full h-full rounded-full"
            style={{ background: 'var(--grad-rayy-ai)' }}
          />
        </div>
      </div>
    </div>
  );
}
