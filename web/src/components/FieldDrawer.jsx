import React, { useEffect, useState } from 'react';
import {
  X,
  ThermometerSun,
  MessageCircle,
  Sliders,
  Users,
  CalendarClock,
  CheckCircle2,
  Sparkles,
  Droplets,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Legend,
} from 'recharts';
import { api } from '../api';
import { CROPS_AR, formatCrop, STATUS_META, T } from '../i18n';

export default function FieldDrawer({ fieldId, lang, mode, onClose }) {
  const tr = T[lang];
  const isAr = lang === 'ar';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drawerTab, setDrawerTab] = useState('summary');

  const [feddan, setFeddan] = useState(1.0);
  const [pumpInch, setPumpInch] = useState(4);
  const [method, setMethod] = useState('flood');

  const [tempDelta, setTempDelta] = useState(0);
  const [precipDelta, setPrecipDelta] = useState(0);
  const [et0Mult, setEt0Mult] = useState(1.0);
  const [extraGap, setExtraGap] = useState(0);
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const [correctedCrop, setCorrectedCrop] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState('');

  useEffect(() => {
    if (fieldId == null) return;
    let alive = true;
    setLoading(true);
    setDrawerTab('summary');
    setSimResult(null);
    setFeedbackSaved('');
    setTempDelta(0);
    setPrecipDelta(0);
    setEt0Mult(1.0);
    setExtraGap(0);

    api
      .fieldDetail(fieldId, { area_m2: feddan * 4200, pump_inch: pumpInch, method })
      .then((res) => {
        if (alive) {
          setData(res);
          setCorrectedCrop(res.stage1_predicted_crop);
        }
      })
      .catch(console.error)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [fieldId, feddan, pumpInch, method]);

  const runWhatIf = async () => {
    setSimLoading(true);
    try {
      const res = await api.whatIf(fieldId, {
        temp_delta_c: Number(tempDelta),
        precip_delta_mm: Number(precipDelta),
        et0_multiplier: Number(et0Mult),
        extra_gap_days: Number(extraGap),
      });
      setSimResult(res);
    } catch (e) {
      console.error(e);
    } finally {
      setSimLoading(false);
    }
  };

  const submitCropFeedback = async () => {
    if (!data || !correctedCrop) return;
    const res = await api.submitFeedback({
      field_id: data.field_id,
      area: data.area,
      predicted_crop: data.stage1_predicted_crop,
      corrected_crop: correctedCrop,
      notes: 'Submitted from Field Drawer',
    });
    setFeedbackSaved(
      res._storage === 'server'
        ? isAr ? 'تم حفظ التصحيح على الخادم لدفعة معايرة FEDA.' : 'Saved on server for Few-Shot FEDA calibration.'
        : isAr ? 'تم حفظ التصحيح محلياً على هذا الجهاز فقط (الخادم غير متصل).' : 'Saved locally on this device only (backend unreachable).'
    );
  };

  if (fieldId == null) return null;

  const statusKey = data?.alert?.harvest_guarded ? 'harvest' : data?.alert?.status || 'wait';
  const meta = STATUS_META[statusKey] || STATUS_META.wait;

  // Start Days-to-Thirst chart cleanly at Today (0d -> ΔNDMI = 0.0) so there is no abrupt jump
  const rawCurve = simResult?.simulated?.days_to_thirst?.curve || data?.days_to_thirst?.curve || [];
  const q90 = data?.q90 || 0.086;
  const dttChartData = [
    { day: '0d', pred: 0, band: [0, 0] },
    ...rawCurve.map((pt) => ({
      day: `+${pt.horizon_days}d`,
      pred: pt.pred_d_ndmi,
      band: [Number((pt.pred_d_ndmi - q90).toFixed(4)), Number((pt.pred_d_ndmi + q90).toFixed(4))],
    })),
  ];

  // Consistent Days-to-Thirst label matching status
  const daysUrgent = data?.days_to_thirst?.days_to_urgent;
  const daysDisplay =
    statusKey === 'urgent' || daysUrgent === 0
      ? tr.now
      : daysUrgent
      ? `${daysUrgent} ${tr.days}`
      : isAr ? 'آمن' : 'Safe';

  const waUrl = isAr
    ? data?.alert_dispatch?.whatsapp_url
    : data?.alert_dispatch?.whatsapp_url_en || data?.alert_dispatch?.whatsapp_url;

  const tabs =
    mode === 'farmer'
      ? [
          { id: 'summary', label: isAr ? 'القرار والري' : 'Decision' },
          { id: 'weather', label: isAr ? 'الطقس والجيران' : 'Weather & Peers' },
        ]
      : [
          { id: 'summary', label: isAr ? 'القرار والري' : 'Decision' },
          { id: 'analytics', label: isAr ? 'المنحنيات والمحاكاة' : 'Forecast & What-If' },
          { id: 'weather', label: isAr ? 'الطقس والجيران' : 'Weather & Peers' },
        ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="w-full max-w-xl h-full overflow-y-auto p-6 space-y-5 shadow-2xl"
        style={{ backgroundColor: 'var(--bg-app)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold">
                {isAr ? `حقل #${fieldId}` : `Field #${fieldId}`}
              </h2>
              {data && (
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold rayy-elevated">
                  {isAr ? data.region_meta.name_ar : data.region_meta.name_en}
                </span>
              )}
            </div>
            {data && (
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {isAr
                  ? `المحصول: ${formatCrop(data.stage1_predicted_crop, 'ar')} (${Math.round(data.stage1_confidence * 100)}%) · آخر رصد: ${data.date_t}`
                  : `Crop: ${formatCrop(data.stage1_predicted_crop, 'en')} (${Math.round(data.stage1_confidence * 100)}%) · Snapshot: ${data.date_t}`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close field drawer"
            className="p-2 rounded-xl rayy-elevated hover:opacity-80"
          >
            <X size={18} />
          </button>
        </div>

        {/* Pill Tabs */}
        <div className="flex p-1 rounded-2xl rayy-elevated gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDrawerTab(t.id)}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                drawerTab === t.id ? 'rayy-btn-primary shadow-none' : 'opacity-70 hover:opacity-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading || !data ? (
          <div className="py-24 text-center text-sm opacity-65">
            {isAr ? 'جاري تحميل تشخيص الحقل...' : 'Loading field diagnostics...'}
          </div>
        ) : (
          <>
            {/* TAB 1: DECISION & IRRIGATION */}
            {drawerTab === 'summary' && (
              <div className="space-y-4">
                <div className="rayy-card p-5 space-y-4" style={{ borderColor: meta.color, borderWidth: '1.5px' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-3 py-1 rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      {isAr ? meta.ar : meta.en}
                    </span>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
                      style={{ backgroundColor: '#16A34A' }}
                    >
                      <MessageCircle size={14} />
                      {tr.whatsappSend}
                    </a>
                  </div>

                  <div className="text-xl font-bold">{isAr ? meta.actionAr : meta.actionEn}</div>

                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rayy-elevated p-3">
                      <div className="text-[11px] opacity-65">{tr.daysLeft}</div>
                      <div className="font-mono font-extrabold text-lg mt-0.5">{daysDisplay}</div>
                    </div>
                    <div className="rayy-elevated p-3">
                      <div className="text-[11px] opacity-65 flex items-center justify-center gap-1">
                        <Droplets size={11} /> {tr.pumpTime}
                      </div>
                      <div className="font-mono font-extrabold text-lg mt-0.5 text-[#0277BD]">
                        {data.irrigation_comparison.methods[method].minutes_per_event} {tr.minutes}
                      </div>
                    </div>
                    <div className="rayy-elevated p-3">
                      <div className="text-[11px] opacity-65">P(Stress)</div>
                      <div className="font-mono font-extrabold text-lg mt-0.5">
                        {Math.round(data.p_stress * 100)}%
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-1 text-xs">
                    <label>
                      <span className="opacity-65">{isAr ? 'فدان' : 'Feddan'}</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0.25"
                        value={feddan}
                        onChange={(e) => setFeddan(Math.max(0.25, Number(e.target.value)))}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-xl rayy-elevated font-mono"
                      />
                    </label>
                    <label>
                      <span className="opacity-65">{isAr ? 'طلمبة' : 'Pump'}</span>
                      <select
                        value={pumpInch}
                        onChange={(e) => setPumpInch(Number(e.target.value))}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-xl rayy-elevated"
                      >
                        <option value={3}>3"</option>
                        <option value={4}>4"</option>
                        <option value={5}>5"</option>
                      </select>
                    </label>
                    <label>
                      <span className="opacity-65">{isAr ? 'نظام الري' : 'Method'}</span>
                      <select
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-xl rayy-elevated"
                      >
                        <option value="flood">{isAr ? 'غمر' : 'Flood'}</option>
                        <option value="sprinkler">{isAr ? 'رش' : 'Sprinkler'}</option>
                        <option value="drip">{isAr ? 'تنقيط' : 'Drip'}</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* Plain-Language TreeSHAP */}
                <div className="rayy-card p-5 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Sparkles size={15} className="text-[#0693C9]" />
                    {tr.shapTitle}
                  </h3>
                  <div className="space-y-2">
                    {data.top_treeshap_drivers.slice(0, 4).map((d, i) => (
                      <div key={i} className="rayy-elevated px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <span>{isAr ? d.explanation_ar : d.explanation_en}</span>
                        <span
                          dir="ltr"
                          className="font-mono font-bold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            color: d.direction === 'drying' ? '#DC2626' : '#00A669',
                            background:
                              d.direction === 'drying' ? 'var(--status-urgent-bg)' : 'var(--status-healthy-bg)',
                          }}
                        >
                          {d.shap_impact > 0 ? '+' : ''}
                          {d.shap_impact}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Crop Feedback (Engineer Mode only) */}
                {mode === 'pro' && (
                  <div className="rayy-card p-5 space-y-3">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <CheckCircle2 size={15} className="text-[#7C3AED]" />
                      {tr.feedbackTitle}
                    </h3>
                    <div className="flex items-center gap-2">
                      <select
                        value={correctedCrop}
                        onChange={(e) => setCorrectedCrop(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl rayy-elevated text-sm"
                      >
                        {Object.keys(CROPS_AR).map((c) => (
                          <option key={c} value={c}>
                            {formatCrop(c, lang)}
                          </option>
                        ))}
                      </select>
                      <button type="button" onClick={submitCropFeedback} className="px-4 py-2 rayy-btn-primary text-xs">
                        {isAr ? 'حفظ التصحيح' : 'Save Label'}
                      </button>
                    </div>
                    {feedbackSaved && (
                      <p className="text-xs text-[#00A669] font-semibold">{feedbackSaved}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: FORECAST CURVES & WHAT-IF SIMULATOR */}
            {drawerTab === 'analytics' && (
              <div className="space-y-4">
                <div className="rayy-card p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-sm">
                      {isAr ? 'منحنى الأيام حتى العطش (ΔNDMI · نطاق ثقة 90%)' : 'Days-to-Thirst Curve (ΔNDMI · 90% Conformal)'}
                    </h3>
                    {simResult && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-600 font-bold">
                        {simResult._source === 'backend-live'
                          ? isAr ? 'محاكاة النموذج (خادم)' : 'Server Simulation'
                          : isAr ? 'تقدير محلي (2024)' : 'Local Estimate'}
                      </span>
                    )}
                  </div>
                  <div style={{ height: 245 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={dttChartData} margin={{ top: 8, right: 12, bottom: 4, left: 6 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          domain={[-0.28, 0.12]}
                          label={{ value: 'ΔNDMI', angle: -90, position: 'insideLeft', style: { fontSize: 11, fill: '#64748B' } }}
                        />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <ReferenceLine y={-0.05} stroke="#D97706" strokeDasharray="4 4" label={{ value: 'Monitor (-0.05)', position: 'insideTopRight', fontSize: 10, fill: '#D97706' }} />
                        <ReferenceLine y={-0.1} stroke="#DC2626" strokeDasharray="4 4" label={{ value: 'Urgent (-0.10)', position: 'insideBottomRight', fontSize: 10, fill: '#DC2626' }} />
                        <Area dataKey="band" name={isAr ? 'نطاق Conformal 90%' : '90% Conformal Band'} fill="#2EB6F7" fillOpacity={0.22} stroke="none" />
                        <Line type="monotone" dataKey="pred" name={isAr ? 'توقع ΔNDMI' : 'Predicted ΔNDMI'} stroke="#0277BD" strokeWidth={2.5} dot={{ r: 3.5 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* What-If Simulator */}
                <div className="rayy-card p-5 space-y-3.5">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Sliders size={15} className="text-[#0277BD]" />
                    {tr.whatIfTitle}
                  </h3>
                  <div className="grid grid-cols-2 gap-3.5 text-xs">
                    <label>
                      <div className="flex justify-between mb-1">
                        <span>{isAr ? 'تغيّر الحرارة' : 'Temp Delta'}</span>
                        <span dir="ltr" className="font-mono font-bold">{tempDelta > 0 ? `+${tempDelta}` : tempDelta}°C</span>
                      </div>
                      <input type="range" min={-4} max={8} step={0.5} value={tempDelta} onChange={(e) => setTempDelta(Number(e.target.value))} className="w-full accent-[#0277BD]" />
                    </label>
                    <label>
                      <div className="flex justify-between mb-1">
                        <span>{isAr ? 'أمطار إضافية' : 'Extra Rain'}</span>
                        <span dir="ltr" className="font-mono font-bold">+{precipDelta} mm</span>
                      </div>
                      <input type="range" min={0} max={30} step={2} value={precipDelta} onChange={(e) => setPrecipDelta(Number(e.target.value))} className="w-full accent-[#00A669]" />
                    </label>
                    <label>
                      <div className="flex justify-between mb-1">
                        <span>{isAr ? 'معامل البخر ET0' : 'ET0 Multiplier'}</span>
                        <span dir="ltr" className="font-mono font-bold">{et0Mult}x</span>
                      </div>
                      <input type="range" min={0.7} max={1.6} step={0.05} value={et0Mult} onChange={(e) => setEt0Mult(Number(e.target.value))} className="w-full accent-[#D97706]" />
                    </label>
                    <label>
                      <div className="flex justify-between mb-1">
                        <span>{isAr ? 'تأخر القمر الصناعي' : 'Pass Delay'}</span>
                        <span dir="ltr" className="font-mono font-bold">+{extraGap}d</span>
                      </div>
                      <input type="range" min={0} max={12} step={1} value={extraGap} onChange={(e) => setExtraGap(Number(e.target.value))} className="w-full accent-[#7C3AED]" />
                    </label>
                  </div>
                  <button type="button" onClick={runWhatIf} disabled={simLoading} className="w-full py-2.5 rayy-btn-primary text-xs">
                    {simLoading
                      ? isAr ? 'جاري الحساب...' : 'Running...'
                      : isAr ? 'تشغيل محاكاة السيناريو' : 'Run Scenario Simulation'}
                  </button>
                  {simResult && (
                    <div className="rayy-elevated p-3 space-y-1 text-xs">
                      <div className="flex flex-wrap justify-between gap-2 font-mono">
                        <span>Base ΔNDMI: <b dir="ltr">{simResult.baseline.pred_d_ndmi}</b></span>
                        <span>Sim ΔNDMI: <b dir="ltr" className="text-[#DC2626]">{simResult.simulated.pred_d_ndmi}</b></span>
                        <span>P(Stress): <b>{Math.round(simResult.simulated.p_stress * 100)}%</b></span>
                      </div>
                      <div className="text-[11px] opacity-70">
                        {simResult._source === 'backend-live'
                          ? isAr ? 'محسوبة مباشرة عبر نموذج Rayy AI على الخادم.' : 'Computed live by the Rayy AI server ensemble.'
                          : isAr ? 'تقدير محلي مبني على بيانات 2024 (الخادم غير متصل).' : 'Local browser estimate based on 2024 snapshot (backend unreachable).'}
                      </div>
                    </div>
                  )}
                </div>

                {/* Historical Sentinel-2 Series */}
                <div className="rayy-card p-5 space-y-2">
                  <h3 className="font-bold text-sm">
                    {isAr ? 'السلسلة الزمنية Sentinel-2 (2024 · NDMI / NDVI)' : 'Sentinel-2 Historical Series (2024 · NDMI / NDVI)'}
                  </h3>
                  {data.history.length <= 2 ? (
                    <div className="rayy-elevated p-3 text-xs opacity-80">
                      {isAr ? data.history_note_ar : data.history_note_en}
                    </div>
                  ) : (
                    <div style={{ height: 195 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={data.history.slice(-24)}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                          <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Line type="monotone" dataKey="ndvi" name="NDVI" stroke="#00A669" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="ndmi" name="NDMI" stroke="#0693C9" strokeWidth={2} dot={{ r: 2 }} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: WEATHER, PEERS & IRRIGATION HISTORY */}
            {drawerTab === 'weather' && (
              <div className="space-y-4">
                <div className="rayy-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <ThermometerSun size={16} className="text-amber-500" />
                      {tr.weatherTitle}
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full rayy-elevated">
                      {data.heatwave_overlay.source === 'open-meteo-live' ? 'Open-Meteo Live' : 'Fallback'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {isAr ? data.heatwave_overlay.message_ar : data.heatwave_overlay.message_en}
                  </p>
                  <div className="grid grid-cols-7 gap-1.5 text-center text-[11px]">
                    {data.heatwave_overlay.daily.map((day) => (
                      <div key={day.date} className="rayy-elevated py-2 px-1">
                        <div className="opacity-60 font-mono">{day.date.slice(5)}</div>
                        <div className="font-bold font-mono mt-0.5">{day.tmax_c}°</div>
                        <div className="text-[10px] text-[#0693C9] font-mono">{day.et0_mm}mm</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rayy-card p-5 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Users size={16} className="text-[#00A669]" />
                    {tr.peerTitle}
                  </h3>
                  <p className="text-xs leading-relaxed">
                    {isAr ? data.peer_benchmark.summary_ar : data.peer_benchmark.summary_en}
                  </p>
                  <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${data.peer_benchmark.ndmi_percentile}%`,
                        background: 'var(--grad-rayy-ai)',
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-xs font-mono opacity-75">
                    <span dir="ltr">NDMI: {data.ndmi_t}</span>
                    <span>
                      {isAr ? 'متوسط الجيران' : 'Peer Mean'}: <b dir="ltr">{data.peer_benchmark.peer_mean_ndmi}</b> (n={data.peer_benchmark.peer_count})
                    </span>
                  </div>
                </div>

                <div className="rayy-card p-5 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <CalendarClock size={16} className="text-[#0277BD]" />
                    {tr.irrigHistoryTitle}
                  </h3>
                  {data.irrigation_events.total_detected == null ? (
                    <p className="text-xs opacity-75">
                      {isAr
                        ? 'اكتشاف سجل الريات الكامل (2024) يتطلب اتصال الخادم التحليلي.'
                        : 'Full 2024 irrigation-event history loads when the FastAPI backend is connected.'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                      <div className="rayy-elevated p-3">
                        <div className="opacity-65">{isAr ? 'ريات مكتشفة' : 'Detected'}</div>
                        <div className="font-mono font-bold text-lg mt-0.5">{data.irrigation_events.total_detected}</div>
                      </div>
                      <div className="rayy-elevated p-3">
                        <div className="opacity-65">{isAr ? 'آخر رية' : 'Last Event'}</div>
                        <div className="font-mono font-bold text-sm mt-1">{data.irrigation_events.last_irrigation_date || '—'}</div>
                      </div>
                      <div className="rayy-elevated p-3">
                        <div className="opacity-65">{isAr ? 'متوسط الفاصل' : 'Avg Interval'}</div>
                        <div className="font-mono font-bold text-lg mt-0.5">
                          {data.irrigation_events.avg_interval_days ? `${data.irrigation_events.avg_interval_days}d` : '—'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
