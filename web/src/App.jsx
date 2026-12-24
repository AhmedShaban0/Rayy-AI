import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { MapPin, ArrowLeft, ArrowRight, CloudOff, CheckCircle2, Home } from 'lucide-react';
import { api, subscribeBackendMode } from './api';
import { REGIONS } from './i18n';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import StressMapView from './components/StressMapView';
import PriorityQueueView from './components/PriorityQueueView';
import IrrigationCalculatorView from './components/IrrigationCalculatorView';
import AlertsAndCalibrationView from './components/AlertsAndCalibrationView';
import FieldDrawer from './components/FieldDrawer';
import SplashLoader from './components/SplashLoader';
import RoleSelectionScreen from './components/RoleSelectionScreen';
import { RoleBackgroundWatermark } from './components/RoleWatermarks';

const DATASET_REGIONS = ['ZAN', 'SGZ', 'MLL'];
const LIVE_EGYPT_REGIONS = Object.keys(REGIONS).filter(
  (k) => k !== 'ALL' && !DATASET_REGIONS.includes(k)
);

function readStored(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function ScrollAndTitle({ lang }) {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const titles = {
      '/': lang === 'ar' ? 'Rayy AI — منصة الري الذكي بالأقمار الصناعية' : 'Rayy AI — Smart Satellite Irrigation Platform',
      '/map': lang === 'ar' ? 'خريطة حدود الحقول — Rayy AI' : 'Field Boundaries Map — Rayy AI',
      '/queue': lang === 'ar' ? 'جدول أولويات الري — Rayy AI' : 'Irrigation Priority Queue — Rayy AI',
      '/calculator': lang === 'ar' ? 'حاسبة الري وتوفير المياه — Rayy AI' : 'Irrigation & Water Savings Calculator — Rayy AI',
      '/alerts': lang === 'ar' ? 'تنبيهات واتساب والمعايرة — Rayy AI' : 'WhatsApp Alerts & FEDA — Rayy AI',
    };
    document.title = titles[pathname] || (lang === 'ar' ? 'الصفحة غير موجودة — Rayy AI' : 'Page Not Found — Rayy AI');
  }, [pathname, lang]);
  return null;
}

function NotFoundPage({ lang }) {
  const isAr = lang === 'ar';
  return (
    <main className="max-w-3xl w-full mx-auto px-5 py-24 text-center space-y-5 flex-1">
      <div className="font-mono text-6xl font-extrabold text-[#0693C9]">404</div>
      <h1 className="text-2xl sm:text-3xl font-bold">
        {isAr ? 'الصفحة غير موجودة' : 'Page Not Found'}
      </h1>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        {isAr
          ? 'الرابط الذي طلبته غير متاح في منصة Rayy AI. يمكنك العودة للرئيسية أو فتح خريطة الحقول.'
          : 'The URL you opened does not exist in Rayy AI. Return home or open the Field Stress Map.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link to="/" className="px-5 py-2.5 rayy-btn-primary text-sm inline-flex items-center gap-2">
          <Home size={16} />
          {isAr ? 'العودة للرئيسية' : 'Back to Home'}
        </Link>
        <Link to="/map" className="px-5 py-2.5 rayy-btn-ghost text-sm">
          {isAr ? 'خريطة الحقول' : 'Stress Map'}
        </Link>
      </div>
    </main>
  );
}

function BackendStatusBanner({ lang, backendMode }) {
  const isAr = lang === 'ar';
  if (backendMode === 'checking') return null;

  if (backendMode === 'fallback') {
    return (
      <div className="max-w-7xl w-full mx-auto px-5 pt-4">
        <div
          className="rounded-2xl px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            borderColor: 'rgba(217, 119, 6, 0.35)',
            backgroundColor: 'var(--status-monitor-bg)',
          }}
        >
          <span className="flex items-center gap-2 font-semibold">
            <CloudOff size={15} className="text-amber-600 shrink-0" />
            {isAr
              ? 'الخادم التحليلي في وضع السكون أو غير متصل حالياً — يتم عرض بيانات الحقول المحفوظة (2024) + طقس Open-Meteo وتقديرات محلية.'
              : 'ML backend is asleep or unreachable — showing saved 2024 field snapshots + Open-Meteo weather & local browser estimates.'}
          </span>
          <span className="font-mono opacity-75">
            {isAr ? 'بيانات الحقول: 2024' : 'Field Data: 2024'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-5 pt-4">
      <div className="flex items-center justify-end gap-2 text-[11px] font-mono opacity-70">
        <CheckCircle2 size={13} className="text-[#00A669]" />
        <span>
          {isAr
            ? 'متصل بخادم Rayy AI (FastAPI) · بيانات الحقول: 2024'
            : 'Connected to Rayy AI FastAPI Backend · Field Data: 2024'}
        </span>
      </div>
    </div>
  );
}

function RegionPicker({ lang, overview, backendMode, onSelect }) {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const regions = overview?.regions || {};

  const cards = [
    {
      code: 'ZAN',
      titleAr: 'زنكلون — الشرقية',
      titleEn: 'Zankalon — Sharqia',
      subAr: 'دلتا النيل الشرقية · قمح، ذرة، أرز، خضروات',
      subEn: 'Eastern Nile Delta · Wheat, Maize, Rice, Vegetables',
    },
    {
      code: 'SGZ',
      titleAr: 'سيدي غازي — كفر الشيخ',
      titleEn: 'Side Ghazi — Kafr El-Sheikh',
      subAr: 'شمال الدلتا · بنجر سكر، أرز، برسيم، قطن',
      subEn: 'Northern Delta · Sugarbeet, Rice, Clover, Cotton',
    },
    {
      code: 'MLL',
      titleAr: 'ملوي — المنيا',
      titleEn: 'Mallawi — Minya',
      subAr: 'مصر الوسطى · قمح، ذرة، خضروات، محاصيل صيفية',
      subEn: 'Middle Egypt · Wheat, Maize, Summer Crops',
    },
  ];

  return (
    <div className="py-4 space-y-6">
      <div className="rayy-card p-6 sm:p-8 text-center space-y-2" style={{ background: 'var(--grad-rayy-tint)' }}>
        <h2 className="text-xl sm:text-2xl font-bold">
          {isAr ? 'اختر المنطقة الزراعية لعرض حدود الحقول (بيانات 2024)' : 'Select a Monitored Region to Inspect Field Boundaries (2024 Data)'}
        </h2>
        <p className="text-sm max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
          {isAr
            ? 'المناطق الثلاث التالية مغطاة بـ 1,525 حقل مرصود من Sentinel-2 و FAO WaPOR.'
            : 'These 3 benchmark regions include 1,525 monitored Sentinel-2 + FAO WaPOR parcels.'}
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {cards.map((c) => {
          const info = regions[c.code];
          return (
            <button
              key={c.code}
              type="button"
              onClick={() => onSelect(c.code)}
              className="rayy-card p-6 text-start space-y-4 hover:border-[#0693C9] hover:-translate-y-0.5 transition-all group"
            >
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl rayy-elevated flex items-center justify-center text-[#0277BD]">
                  <MapPin size={22} />
                </div>
                <span className="text-xs font-mono font-bold px-3 py-1 rounded-full rayy-elevated">
                  {c.code}
                </span>
              </div>

              <div>
                <h3 className="text-lg font-bold group-hover:text-[#0277BD] transition-colors">
                  {isAr ? c.titleAr : c.titleEn}
                </h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {isAr ? c.subAr : c.subEn}
                </p>
              </div>

              {info && (
                <div className="pt-3 border-t flex items-center justify-between text-xs font-mono tabular-nums" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span>{info.total} {isAr ? 'حقل' : 'fields'}</span>
                  <span className="text-[#DC2626] font-bold">{info.urgent} {isAr ? 'عاجل' : 'urgent'}</span>
                  <span className="text-[#00A669] font-semibold">NDMI {info.mean_ndmi}</span>
                </div>
              )}

              <div className="text-xs font-bold text-[#0277BD] flex items-center gap-1.5 pt-1">
                {isAr ? 'فتح خريطة المنطقة' : 'Open Region Map'}
                <ArrowIcon size={14} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Draw-Your-Own-Field Beta for other Egyptian governorates (honestly labelled) */}
      <div className="rayy-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold">
              {isAr
                ? 'محافظات أخرى في مصر — وضع رسم الأرض التجريبي (بدون حقول مرصودة مسبقاً)'
                : 'Other Egyptian Governorates — Draw-Your-Field Beta (No Pre-Mapped Parcels)'}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {backendMode === 'live'
                ? isAr
                  ? 'لا توجد حقول جاهزة لهذه المحافظات؛ ارسم مضلعاً لأرضك (3 نقاط على الأقل) لحساب التوقع من الخادم وطقس Open-Meteo.'
                  : 'No pre-mapped parcels exist here yet. Draw a 3+ point polygon to run server transfer estimation + Open-Meteo weather.'
                : isAr
                ? 'لا توجد حقول جاهزة لهذه المحافظات؛ ارسم مضلعاً لأرضك (3 نقاط على الأقل) للحصول على تقدير محلي مبني على طقس Open-Meteo وبيانات 2024.'
                : 'No pre-mapped parcels exist here yet. Draw a 3+ point polygon for a local estimate using Open-Meteo weather & 2024 anchors.'}
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-600">
            {isAr ? 'تجريبي · رسم فقط' : 'Beta · Draw Only'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {LIVE_EGYPT_REGIONS.map((code) => {
            const meta = REGIONS[code];
            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelect(code)}
                className="px-3.5 py-3 rounded-xl rayy-elevated text-start hover:border-[#00A669] hover:bg-[#00A669]/5 transition-all group"
              >
                <div className="text-xs font-bold group-hover:text-[#00A669] transition-colors">
                  {isAr ? meta.ar : meta.en}
                </div>
                <div className="text-[10px] opacity-65 mt-0.5">
                  {isAr ? 'رسم مضلع (تجريبي)' : 'Draw polygon (Beta)'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PageShell({ title, subtitle, lang, region, setRegion, showRegion = true, allowAll = true, onlyDataset = false, children }) {
  const entries = onlyDataset
    ? Object.entries(REGIONS).filter(([code]) => (allowAll && code === 'ALL') || DATASET_REGIONS.includes(code))
    : Object.entries(REGIONS).filter(([code]) => (allowAll ? true : code !== 'ALL'));

  return (
    <main className="max-w-7xl w-full mx-auto px-5 pt-8 pb-12 space-y-6 flex-1">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {showRegion && region && (
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label={lang === 'ar' ? 'اختيار المنطقة' : 'Select Region'}
            className="text-sm font-semibold px-4 py-2 rounded-xl rayy-card outline-none cursor-pointer"
          >
            {entries.map(([code, meta]) => (
              <option key={code} value={code}>
                {lang === 'ar' ? meta.ar : meta.en}
                {!meta.hasDataset && code !== 'ALL' ? (lang === 'ar' ? ' (تجريبي)' : ' (Beta)') : ''}
              </option>
            ))}
          </select>
        )}
      </div>
      {children}
    </main>
  );
}

function AppContent() {
  const navigate = useNavigate();
  const savedRole = readStored('rayy_role', '');

  const [lang, setLang] = useState(() => readStored('rayy_lang', 'ar'));
  const [theme, setTheme] = useState(() => readStored('rayy_theme', 'light'));
  const [mode, setMode] = useState(() => (savedRole === 'farmer' || savedRole === 'pro' ? savedRole : 'pro'));
  const [roleChosen, setRoleChosen] = useState(() => savedRole === 'farmer' || savedRole === 'pro');
  const [backendMode, setBackendMode] = useState('checking');

  // Show splash ONLY on first visit (before role is saved) or when explicitly switching roles
  const [loaderConfig, setLoaderConfig] = useState(() => ({
    id: 1,
    active: !(savedRole === 'farmer' || savedRole === 'pro'),
    durationMs: 2100,
    subtitle: null,
  }));

  const [queueRegion, setQueueRegion] = useState('ALL');
  const [mapRegion, setMapRegion] = useState(null);
  const [overview, setOverview] = useState(null);
  const [selectedFieldId, setSelectedFieldId] = useState(null);

  useEffect(() => subscribeBackendMode(setBackendMode), []);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    try { localStorage.setItem('rayy_lang', lang); } catch {}
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('rayy_theme', theme); } catch {}
  }, [theme]);

  useEffect(() => {
    const apiReg = DATASET_REGIONS.includes(mapRegion) ? mapRegion : 'ALL';
    api.overview(apiReg).then(setOverview).catch(console.error);
  }, [mapRegion]);

  const triggerRoleSwitch = (nextMode, goHome = false) => {
    if (nextMode === mode && roleChosen && !goHome) return;
    setMode(nextMode);
    setRoleChosen(true);
    try { localStorage.setItem('rayy_role', nextMode); } catch {}
    if (goHome) {
      navigate('/', { replace: true });
    }
    const sub =
      nextMode === 'farmer'
        ? lang === 'ar'
          ? 'جاري تجهيز وضع المزارع المبسّط...'
          : 'Switching to Farmer Mode...'
        : lang === 'ar'
        ? 'جاري تجهيز وضع المهندس الزراعي التحليلي...'
        : 'Switching to Agronomist Pro Mode...';
    setLoaderConfig({
      id: Date.now(),
      active: true,
      durationMs: 1450,
      subtitle: sub,
    });
  };

  const isAr = lang === 'ar';

  return (
    <>
      <ScrollAndTitle lang={lang} />

      {loaderConfig.active && (
        <SplashLoader
          key={loaderConfig.id}
          lang={lang}
          theme={theme}
          durationMs={loaderConfig.durationMs}
          subtitle={loaderConfig.subtitle}
          onFinish={() => setLoaderConfig((prev) => ({ ...prev, active: false }))}
        />
      )}

      {!roleChosen ? (
        <RoleSelectionScreen
          lang={lang}
          setLang={setLang}
          theme={theme}
          onSelectRole={(chosen) => triggerRoleSwitch(chosen, false)}
        />
      ) : (
        <>
          <RoleBackgroundWatermark mode={mode} theme={theme} />
          <div className="min-h-screen flex flex-col relative z-10">
            <Navbar
              lang={lang}
              setLang={setLang}
              theme={theme}
              setTheme={setTheme}
              mode={mode}
              setMode={(chosen) => triggerRoleSwitch(chosen, false)}
            />

            <BackendStatusBanner lang={lang} backendMode={backendMode} />

            <Routes>
              <Route
                path="/"
                element={
                  <LandingPage
                    lang={lang}
                    theme={theme}
                    mode={mode}
                    backendMode={backendMode}
                    overview={overview}
                    onPickRegion={(code) => setMapRegion(code)}
                  />
                }
              />

              <Route
                path="/map"
                element={
                  <PageShell
                    title={isAr ? 'خريطة حدود الحقول والإجهاد المائي' : 'Field Boundaries & Stress Map'}
                    subtitle={
                      mapRegion
                        ? isAr
                          ? `${REGIONS[mapRegion]?.ar} · بيانات الحقول المرصودة: 2024`
                          : `${REGIONS[mapRegion]?.en} · Monitored parcel snapshot: 2024`
                        : isAr
                        ? 'اختر منطقة مرصودة (2024) لاستعراض حدود حقولها، أو اختر محافظة لوضع رسم الأرض التجريبي.'
                        : 'Select a monitored 2024 region to inspect parcel boundaries, or pick another governorate for Draw-Your-Field Beta.'
                    }
                    lang={lang}
                    region={mapRegion}
                    setRegion={setMapRegion}
                    showRegion={Boolean(mapRegion)}
                    allowAll={false}
                  >
                    {!mapRegion ? (
                      <RegionPicker
                        lang={lang}
                        overview={overview}
                        backendMode={backendMode}
                        onSelect={setMapRegion}
                      />
                    ) : (
                      <StressMapView
                        lang={lang}
                        mode={mode}
                        backendMode={backendMode}
                        region={mapRegion}
                        onChangeRegion={() => setMapRegion(null)}
                        timelineMonths={overview?.timeline_months || []}
                        onSelectField={setSelectedFieldId}
                        overview={overview}
                      />
                    )}
                  </PageShell>
                }
              />

              <Route
                path="/queue"
                element={
                  <PageShell
                    title={isAr ? 'جدول أولويات الري' : 'Irrigation Priority Queue'}
                    subtitle={
                      isAr
                        ? 'ترتيب الحقول الأكثر احتياجاً للري عبر المناطق الثلاث المرصودة (بيانات 2024) مع تصدير CSV.'
                        : 'Consistent ranking of thirstiest fields across the 3 monitored regions (2024 data) with CSV export.'
                    }
                    lang={lang}
                    region={queueRegion}
                    setRegion={setQueueRegion}
                    onlyDataset={true}
                  >
                    <PriorityQueueView
                      lang={lang}
                      region={queueRegion}
                      onSelectField={setSelectedFieldId}
                    />
                  </PageShell>
                }
              />

              <Route
                path="/calculator"
                element={
                  <PageShell
                    title={isAr ? 'حاسبة الري وتوفير المياه' : 'Irrigation & Water Savings Calculator'}
                    subtitle={
                      isAr
                        ? 'حسابات FAO-56 التقديرية لمقارنة الغمر والرش والتنقيط (حجم المياه بالمتر المكعب، عمق الري بالملليمتر، ومدة الطلمبة بالدقيقة).'
                        : 'FAO-56 estimates comparing Flood, Sprinkler, and Drip (volume in m³, depth in mm, pump runtime in minutes).'
                    }
                    lang={lang}
                    region={queueRegion}
                    setRegion={setQueueRegion}
                    showRegion={false}
                  >
                    <IrrigationCalculatorView lang={lang} overview={overview} />
                  </PageShell>
                }
              />

              <Route
                path="/alerts"
                element={
                  <PageShell
                    title={
                      mode === 'farmer'
                        ? isAr ? 'تنبيهات واتساب للمزارع' : 'Farmer WhatsApp Alerts'
                        : isAr ? 'تنبيهات المزارعين ومعايرة النموذج' : 'Farmer Alerts & FEDA Calibration'
                    }
                    subtitle={
                      isAr
                        ? 'تجهيز رسائل واتساب (Click-to-Send) وحفظ اشتراكات الحقول وتصحيحات المحاصيل.'
                        : 'Generate WhatsApp Click-to-Send advisories, manage field subscriptions, and track FEDA crop labels.'
                    }
                    lang={lang}
                    region={queueRegion}
                    setRegion={setQueueRegion}
                    showRegion={false}
                  >
                    <AlertsAndCalibrationView lang={lang} mode={mode} />
                  </PageShell>
                }
              />

              <Route path="*" element={<NotFoundPage lang={lang} />} />
            </Routes>

            <FieldDrawer
              fieldId={selectedFieldId}
              lang={lang}
              mode={mode}
              onClose={() => setSelectedFieldId(null)}
            />
          </div>
        </>
      )}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
