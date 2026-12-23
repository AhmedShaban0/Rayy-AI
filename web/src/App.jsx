import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { MapPin, ArrowLeft, ArrowRight } from 'lucide-react';
import { api } from './api';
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

const MAP_REGIONS = Object.keys(REGIONS).filter((k) => k !== 'ALL');
const DATASET_REGIONS = ['ZAN', 'SGZ', 'MLL'];
const LIVE_EGYPT_REGIONS = MAP_REGIONS.filter((k) => !DATASET_REGIONS.includes(k));

function RegionPicker({ lang, overview, onSelect }) {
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
    <div className="py-6 space-y-6">
      <div className="rayy-card p-6 sm:p-8 text-center space-y-2" style={{ background: 'var(--grad-rayy-tint)' }}>
        <h2 className="text-xl sm:text-2xl font-extrabold">
          {isAr ? 'اختر المنطقة الزراعية لعرض حدود الحقول' : 'Select an Agricultural Region to Inspect Field Boundaries'}
        </h2>
        <p className="text-sm max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
          {isAr
            ? 'اختر واحدة من المناطق الثلاث لعرض خريطة الأقمار الصناعية الخاصة بها فقط بحدود كل حقل على حدة.'
            : 'Choose one of the three monitored regions to zoom directly into its satellite parcels and field boundaries.'}
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {cards.map((c) => {
          const info = regions[c.code];
          return (
            <button
              key={c.code}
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
                <h3 className="text-lg font-extrabold group-hover:text-[#0277BD] transition-colors">
                  {isAr ? c.titleAr : c.titleEn}
                </h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {isAr ? c.subAr : c.subEn}
                </p>
              </div>

              {info && (
                <div className="pt-3 border-t flex items-center justify-between text-xs font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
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

      {/* Live AI Inference for ANY other Agricultural Region in Egypt */}
      <div className="rayy-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold">
              {isAr
                ? 'أو توقّع لأي محافظة زراعية أخرى في مصر (تشغيل النموذج لايف)'
                : 'Or Run Live AI Forecast for Any Other Region in Egypt'}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {isAr
                ? 'اختر محافظتك وسنفتح لك صور الأقمار الصناعية مباشرة لتحديد أرضك وتشغيل نموذج Rayy AI مع طقس Open-Meteo الحي.'
                : 'Pick your governorate to open satellite imagery directly in Draw-Your-Field mode with live Open-Meteo + Rayy AI inference.'}
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-[#00A669]/12 text-[#00A669]">
            Live AI Transfer
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {LIVE_EGYPT_REGIONS.map((code) => {
            const meta = REGIONS[code];
            return (
              <button
                key={code}
                onClick={() => onSelect(code)}
                className="px-3.5 py-3 rounded-xl rayy-elevated text-start hover:border-[#00A669] hover:bg-[#00A669]/5 transition-all group"
              >
                <div className="text-xs font-bold group-hover:text-[#00A669] transition-colors">
                  {isAr ? meta.ar : meta.en}
                </div>
                <div className="text-[10px] opacity-65 mt-0.5">
                  {isAr ? 'ارسم أرضك وحلل لايف' : 'Pin & forecast live'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PageShell({ title, subtitle, lang, region, setRegion, showRegion = true, allowAll = true, children }) {
  const entries = allowAll
    ? Object.entries(REGIONS)
    : Object.entries(REGIONS).filter(([code]) => MAP_REGIONS.includes(code));

  return (
    <main className="max-w-7xl w-full mx-auto px-5 py-10 space-y-6 flex-1">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {showRegion && region && (
          <div className="flex items-center gap-2">
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="text-sm font-semibold px-4 py-2 rounded-xl rayy-card outline-none cursor-pointer"
            >
              {entries.map(([code, meta]) => (
                <option key={code} value={code}>
                  {lang === 'ar' ? meta.ar : meta.en}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {children}
    </main>
  );
}

function AppContent() {
  const navigate = useNavigate();
  const [lang, setLang] = useState('ar');
  const [theme, setTheme] = useState('light');
  const [mode, setMode] = useState('pro');
  const [roleChosen, setRoleChosen] = useState(false);
  const [loaderConfig, setLoaderConfig] = useState({
    id: 1,
    active: true,
    durationMs: 2200,
    subtitle: null,
  });
  const [queueRegion, setQueueRegion] = useState('ALL');
  const [mapRegion, setMapRegion] = useState(null); // User must pick a region first (or via Landing Page)
  const [overview, setOverview] = useState(null);
  const [selectedFieldId, setSelectedFieldId] = useState(null);

  const triggerRoleSwitch = (nextMode, goHome = false) => {
    if (nextMode === mode && roleChosen && !goHome) return;
    setMode(nextMode);
    setRoleChosen(true);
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
      durationMs: 1950,
      subtitle: sub,
    });
  };

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const apiReg = DATASET_REGIONS.includes(mapRegion) ? mapRegion : 'ALL';
    api.overview(apiReg).then(setOverview).catch(console.error);
  }, [mapRegion]);

  const isAr = lang === 'ar';

  return (
    <>
      {/* Full-Screen Animated Splash Loader (initial open + role switch) */}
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

      {/* Role Selection sits directly under initial splash -> ZERO Landing Page flash */}
      {!roleChosen ? (
        <RoleSelectionScreen
          lang={lang}
          setLang={setLang}
          theme={theme}
          onSelectRole={(chosen) => triggerRoleSwitch(chosen, true)}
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

        <Routes>
          <Route
            path="/"
            element={
              <LandingPage
                lang={lang}
                theme={theme}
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
                      ? `عرض حدود الحقول في ${REGIONS[mapRegion]?.ar} — اضغط على أي حقل للتشخيص الفوري.`
                      : `Showing parcel boundaries in ${REGIONS[mapRegion]?.en} — click any field to inspect.`
                    : isAr
                    ? 'اختر المنطقة الزراعية أولاً لاستعراض حقولها وحدودها على صور الأقمار الصناعية.'
                    : 'Choose a region first to load its satellite field boundaries.'
                }
                lang={lang}
                region={mapRegion}
                setRegion={setMapRegion}
                showRegion={Boolean(mapRegion)}
                allowAll={false}
              >
                {!mapRegion ? (
                  <RegionPicker lang={lang} overview={overview} onSelect={setMapRegion} />
                ) : (
                  <StressMapView
                    lang={lang}
                    mode={mode}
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
                    ? 'ترتيب الحقول الأكثر احتياجاً للري مع تصدير فوري وإرسال تنبيهات واتساب.'
                    : 'Ranked list of thirstiest fields with CSV export and 1-click WhatsApp dispatch.'
                }
                lang={lang}
                region={queueRegion}
                setRegion={setQueueRegion}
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
                    ? 'قارن بين الغمر والرش والتنقيط واعرف وفر المياه والسولار لمساحة أرضك.'
                    : 'Compare Flood, Sprinkler, and Drip water volume, pump runtime, and seasonal fuel savings.'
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
                title={isAr ? 'تنبيهات المزارعين ومعايرة النموذج' : 'Farmer Alerts & FEDA Calibration'}
                subtitle={
                  isAr
                    ? 'إدارة تنبيهات واتساب وتليجرام ومتابعة عينات تصحيح المحاصيل لإعادة المعايرة.'
                    : 'Manage WhatsApp/Telegram farmer alerts and track Human-in-the-Loop FEDA crop labels.'
                }
                lang={lang}
                region={queueRegion}
                setRegion={setQueueRegion}
                showRegion={false}
              >
                <AlertsAndCalibrationView lang={lang} />
              </PageShell>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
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
