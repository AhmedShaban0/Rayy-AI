import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Droplets,
  MapPin,
  Calculator,
  ShieldCheck,
  MessageCircle,
  Satellite,
  Github,
} from 'lucide-react';
import AnimatedRayyIcon from '../components/AnimatedRayyIcon';

export default function LandingPage({ lang, theme, overview, onPickRegion }) {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const kpi = overview?.kpi;
  const regions = overview?.regions || {};

  const regionCards = [
    {
      code: 'ZAN',
      titleAr: 'زنكلون — الشرقية',
      titleEn: 'Zankalon — Sharqia',
      descAr: 'دلتا النيل الشرقية · قمح، ذرة، أرز، خضروات',
      descEn: 'Eastern Nile Delta · Wheat, Maize, Rice, Vegetables',
    },
    {
      code: 'SGZ',
      titleAr: 'سيدي غازي — كفر الشيخ',
      titleEn: 'Side Ghazi — Kafr El-Sheikh',
      descAr: 'شمال الدلتا · بنجر سكر، أرز، برسيم، قطن',
      descEn: 'Northern Delta · Sugarbeet, Rice, Clover, Cotton',
    },
    {
      code: 'MLL',
      titleAr: 'ملوي — المنيا',
      titleEn: 'Mallawi — Minya',
      descAr: 'مصر الوسطى · قمح، ذرة، خضروات، محاصيل صيفية',
      descEn: 'Middle Egypt · Wheat, Maize, Summer Crops',
    },
  ];

  return (
    <div className="overflow-x-hidden">
      {/* CINEMATIC FULL-BLEED HERO BANNER */}
      <section className="max-w-7xl mx-auto px-5 pt-16 sm:pt-24 pb-10">
        <div className="relative">
          {/* Large Animated Brand Icon overlapping the seamlessly masked top corner */}
          <div
            className={`hidden md:flex absolute -top-14 ${
              isAr ? '-left-8 lg:-left-10' : '-right-8 lg:-right-10'
            } z-30 w-44 h-44 sm:w-52 sm:h-52 lg:w-60 lg:h-60 items-center justify-center pointer-events-none`}
          >
            <AnimatedRayyIcon className="relative w-full h-full drop-shadow-[0_14px_26px_rgba(2,119,189,0.22)]" />
          </div>

          <div
            className="relative rounded-[28px] overflow-hidden min-h-[500px] lg:min-h-[560px] flex items-end lg:items-center"
            style={{
              WebkitMaskImage: isAr
                ? 'radial-gradient(ellipse 340px 290px at 0% 0%, transparent 0%, transparent 34%, rgba(0,0,0,0.45) 56%, black 80%)'
                : 'radial-gradient(ellipse 340px 290px at 100% 0%, transparent 0%, transparent 34%, rgba(0,0,0,0.45) 56%, black 80%)',
              maskImage: isAr
                ? 'radial-gradient(ellipse 340px 290px at 0% 0%, transparent 0%, transparent 34%, rgba(0,0,0,0.45) 56%, black 80%)'
                : 'radial-gradient(ellipse 340px 290px at 100% 0%, transparent 0%, transparent 34%, rgba(0,0,0,0.45) 56%, black 80%)',
            }}
          >
            {/* Background Satellite Nile Delta Photography */}
            <img
              src="/images/hero-nile-fields.jpg"
              alt="Egyptian Nile Delta monitored by Rayy AI"
              className="absolute inset-0 w-full h-full object-cover"
            />

            {/* Directional Dark Gradient Overlay for crisp legibility */}
            <div
              className="absolute inset-0"
              style={{
                background: isAr
                  ? 'linear-gradient(270deg, rgba(7, 16, 32, 0.90) 0%, rgba(7, 16, 32, 0.66) 50%, rgba(7, 16, 32, 0.16) 100%)'
                  : 'linear-gradient(90deg, rgba(7, 16, 32, 0.90) 0%, rgba(7, 16, 32, 0.66) 50%, rgba(7, 16, 32, 0.16) 100%)',
              }}
            />

          {/* Hero Content */}
          <div className="relative z-20 w-full p-7 sm:p-12 lg:p-16 grid lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-6 text-white">
              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold leading-[1.22]">
                {isAr
                  ? 'اعرف متى ستعطش أرضك قبل أن يذبل المحصول.'
                  : 'Know when your field will get thirsty before stress appears.'}
              </h1>

              <p className="text-sm sm:text-lg text-slate-200/90 leading-relaxed max-w-xl">
                {isAr
                  ? 'منصة Rayy AI تدمج صور الأقمار الصناعية Sentinel-2 والطقس الحي لتصنيف المحاصيل والتنبؤ بهبوط الرطوبة قبل حدوثه، مع مدة تشغيل الطلمبة وتنبيهات فورية على واتساب.'
                  : 'Rayy AI combines Sentinel-2 imagery and live weather to classify crops, forecast moisture drops ahead of time, and deliver exact pump runtimes and WhatsApp alerts.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/map"
                  className="px-6 py-3.5 rayy-btn-primary text-sm sm:text-base inline-flex items-center gap-2"
                >
                  {isAr ? 'استكشف خريطة الحقول' : 'Explore Field Map'}
                  <ArrowIcon size={17} />
                </Link>
                <Link
                  to="/calculator"
                  className="px-6 py-3.5 rounded-xl text-sm sm:text-base font-semibold text-white border border-white/30 bg-white/10 backdrop-blur-md hover:bg-white/20 transition-colors inline-flex items-center gap-2"
                >
                  <Calculator size={17} />
                  {isAr ? 'احسب توفير المياه' : 'Water Savings Calculator'}
                </Link>
              </div>
            </div>

            {/* Live Compact Telemetry Strip inside Hero */}
            <div className="lg:col-span-5 flex lg:justify-end">
              <div className="w-full max-w-sm rounded-2xl p-4 sm:p-5 bg-white/12 backdrop-blur-xl border border-white/20 text-white space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-200">
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#24C589]" />
                    {isAr ? 'الرصد الفضائي الحي — مصر' : 'Live Satellite Feed — Egypt'}
                  </span>
                  <span className="font-mono opacity-80">Sentinel-2</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-black/25 p-2.5">
                    <div className="font-mono font-bold text-lg">
                      {kpi ? kpi.total_fields.toLocaleString() : '1,525'}
                    </div>
                    <div className="text-[11px] text-slate-300">{isAr ? 'حقل' : 'Fields'}</div>
                  </div>
                  <div className="rounded-xl bg-black/25 p-2.5">
                    <div className="font-mono font-bold text-lg text-[#24C589]">
                      {kpi ? `${kpi.smart_scheduling_water_savings_pct}%` : '28%'}
                    </div>
                    <div className="text-[11px] text-slate-300">{isAr ? 'وفر مياه' : 'Water Saved'}</div>
                  </div>
                  <div className="rounded-xl bg-black/25 p-2.5">
                    <div className="font-mono font-bold text-lg text-[#2EB6F7]">94.5%</div>
                    <div className="text-[11px] text-slate-300">{isAr ? 'دقة المحصول' : 'Crop Acc'}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* MONITORED REGIONS IN EGYPT (IMMEDIATE ACTIONABLE JUMP) */}
      <section className="max-w-7xl mx-auto px-5 py-12 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              {isAr ? 'اختر منطقتك وابدأ الرصد فوراً' : 'Select Your Region to Start Monitoring'}
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {isAr
                ? 'انتقل مباشرة إلى خريطة حدود الحقول في أي من المناطق المغطاة حالياً.'
                : 'Jump directly into satellite parcel boundaries for any monitored region.'}
            </p>
          </div>
          <Link
            to="/queue"
            className="text-sm font-bold text-[#0277BD] hover:underline inline-flex items-center gap-1"
          >
            {isAr ? 'عرض جدول أولويات الري الكامل' : 'View Full Priority Queue'}
            <ArrowIcon size={15} />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {regionCards.map((rc) => {
            const info = regions[rc.code];
            return (
              <Link
                key={rc.code}
                to="/map"
                onClick={() => onPickRegion(rc.code)}
                className="rayy-card p-6 space-y-4 hover:border-[#0693C9] transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl rayy-elevated flex items-center justify-center text-[#0277BD]">
                    <MapPin size={20} />
                  </div>
                  <span className="text-xs font-mono font-bold px-3 py-1 rounded-full rayy-elevated">
                    {rc.code}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-bold group-hover:text-[#0277BD] transition-colors">
                    {isAr ? rc.titleAr : rc.titleEn}
                  </h3>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {isAr ? rc.descAr : rc.descEn}
                  </p>
                </div>
                {info && (
                  <div
                    className="pt-3.5 border-t flex items-center justify-between text-xs font-mono tabular-nums"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span>
                      {info.total} {isAr ? 'حقل' : 'fields'}
                    </span>
                    <span className="text-[#DC2626] font-bold">
                      {info.urgent} {isAr ? 'عاجل' : 'urgent'}
                    </span>
                    <span className="text-[#00A669] font-semibold">NDMI {info.mean_ndmi}</span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* EDITORIAL FEATURE STORIES */}
      <section className="max-w-7xl mx-auto px-5 py-16 space-y-24">
        {/* Story 1 */}
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 relative">
            <div className="absolute -top-12 -right-8 sm:-top-14 sm:-right-10 z-20 w-36 h-36 sm:w-44 sm:h-44 pointer-events-none flex items-center justify-center">
              <AnimatedRayyIcon
                className="relative w-full h-full drop-shadow-[0_12px_22px_rgba(2,119,189,0.22)]"
                delaySec={1.4}
              />
            </div>

            <div
              className="relative rounded-[24px] overflow-hidden"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 260px 220px at 100% 0%, transparent 0%, transparent 32%, rgba(0,0,0,0.45) 55%, black 80%)',
                maskImage:
                  'radial-gradient(ellipse 260px 220px at 100% 0%, transparent 0%, transparent 32%, rgba(0,0,0,0.45) 55%, black 80%)',
              }}
            >
              <img
                src="/images/feature-satellite-scan.jpg"
                alt="Sentinel-2 moisture forecast"
                className="w-full h-[340px] sm:h-[380px] object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0277BD]">
              <Satellite size={16} />
              {isAr ? 'التنبؤ المبكر بالإجهاد المائي' : 'Early Moisture Stress Forecasting'}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold leading-snug">
              {isAr
                ? 'منحنى «الأيام حتى العطش» مع حماية تلقائية ضد تنبيهات الحصاد.'
                : 'Days-to-Thirst curves with built-in Harvest Guard.'}
            </h2>
            <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {isAr
                ? 'يتنبأ النموذج بهبوط الرطوبة (ΔNDMI) من 5 إلى 25 يوماً للأمام بنطاق ثقة مضمون 90%، ويميز تلقائياً بين جفاف يحتاج ري وبين مرحلة نضج الحصاد مع تفسير واضح لكل سبب.'
                : 'Projects ΔNDMI 5 to 25 days ahead with guaranteed 90% Conformal intervals, automatically suppresses harvest-stage false alarms, and explains every alert in plain language.'}
            </p>
            <div className="grid sm:grid-cols-2 gap-3 pt-1 text-sm">
              <div className="rayy-card p-3.5 flex items-center gap-2.5">
                <ShieldCheck size={18} className="text-[#7C3AED] shrink-0" />
                <span className="font-semibold text-xs sm:text-sm">
                  {isAr ? 'حارس الحصاد السببي' : 'Causal Harvest Guard'}
                </span>
              </div>
              <div className="rayy-card p-3.5 flex items-center gap-2.5">
                <Droplets size={18} className="text-[#00A669] shrink-0" />
                <span className="font-semibold text-xs sm:text-sm">
                  {isAr ? 'محاكي موجات الحر What-If' : 'What-If Heatwave Simulator'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Story 2 */}
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#00A669]">
              <MessageCircle size={16} />
              {isAr ? 'مُصممة للفلاح والمهندس معاً' : 'Built for Farmers & Agronomists'}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold leading-snug">
              {isAr
                ? 'قرار بسيط على واتساب للفلاح، وتحليل متكامل للمهندس.'
                : 'Simple WhatsApp alerts for farmers, deep analytics for engineers.'}
            </h2>
            <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {isAr
                ? 'ارسم حدود أرضك على الخريطة أو اختر حقلك لتعرف فوراً مدة تشغيل الطلمبة، وفر المياه والسولار عند التحول من الغمر للتنقيط، ومقارنة رطوبة أرضك بحقول جيرانك.'
                : 'Draw your own field polygon or select a parcel to get exact pump runtimes, Flood-vs-Drip water & fuel savings, neighbor peer benchmarking, and 1-click Arabic WhatsApp alerts.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/calculator" className="px-5 py-2.5 rayy-btn-primary text-sm">
                {isAr ? 'جرب حاسبة التوفير' : 'Try Savings Calculator'}
              </Link>
              <Link to="/alerts" className="px-5 py-2.5 rayy-btn-ghost text-sm">
                {isAr ? 'تنبيهات واتساب ومعايرة FEDA' : 'WhatsApp Alerts & FEDA'}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="rounded-[24px] overflow-hidden shadow-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
              <img
                src="/images/feature-farmer-mobile.jpg"
                alt="Egyptian farmer checking irrigation schedule on phone"
                className="w-full h-[340px] sm:h-[380px] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t py-10 mt-8" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}>
        <div className="max-w-7xl mx-auto px-5 flex flex-wrap items-center justify-between gap-4">
          <img
            src={theme === 'dark' ? '/logo/rayy_ai_logo_white.svg' : '/logo/rayy_ai_logo_dark.svg'}
            alt="Rayy AI"
            className="h-9 w-auto"
          />
          <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Sentinel-2 L2A · FAO WaPOR · Open-Meteo · LightGBM Ensemble</span>
            <a
              href="https://github.com/AhmedShaban0/Rayy-AI"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-semibold hover:opacity-85 transition-opacity"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <Github size={14} />
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
