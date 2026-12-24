import React, { useEffect, useState } from 'react';
import { Droplets, Fuel, Sprout, TrendingDown, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { api } from '../api';
import { CROPS_AR, formatCrop } from '../i18n';

export default function IrrigationCalculatorView({ lang, overview }) {
  const isAr = lang === 'ar';
  const [unit, setUnit] = useState('feddan');
  const [areaInput, setAreaInput] = useState('2');
  const [areaError, setAreaError] = useState('');
  const [crop, setCrop] = useState('wheat');
  const [pumpInch, setPumpInch] = useState(4);
  const [method, setMethod] = useState('flood');
  const [et0, setEt0] = useState(5.5);
  const [result, setResult] = useState(null);

  const parsedArea = Number(areaInput);
  const isValidArea = areaInput.trim() !== '' && Number.isFinite(parsedArea) && parsedArea > 0;
  const areaM2 = isValidArea
    ? unit === 'feddan'
      ? parsedArea * 4200
      : unit === 'qirat'
      ? parsedArea * 175
      : parsedArea
    : null;

  useEffect(() => {
    if (!isValidArea) {
      setAreaError(
        isAr
          ? 'يرجى إدخال مساحة موجبة أكبر من صفر.'
          : 'Please enter a valid positive area greater than 0.'
      );
      return;
    }
    if (areaM2 < 50) {
      setAreaError(
        isAr
          ? 'الحد الأدنى للمساحة هو 50 متر مربع (أو 0.02 فدان).'
          : 'Minimum supported area is 50 m² (approx. 0.02 feddan).'
      );
      return;
    }
    setAreaError('');
    let alive = true;
    api
      .calculator({
        area_m2: areaM2,
        crop,
        et0_mm: Number(et0),
        precip_mm: 0,
        pump_inch: Number(pumpInch),
        current_method: method,
      })
      .then((res) => alive && setResult(res))
      .catch(console.error);
    return () => {
      alive = false;
    };
  }, [areaInput, areaM2, isValidArea, crop, pumpInch, method, et0, isAr]);

  const chartData = result
    ? [
        {
          name: isAr ? 'غمر (55%)' : 'Flood (55%)',
          m3: result.methods.flood.volume_m3_per_event,
          color: '#D97706',
        },
        {
          name: isAr ? 'رش (75%)' : 'Sprinkler (75%)',
          m3: result.methods.sprinkler.volume_m3_per_event,
          color: '#0693C9',
        },
        {
          name: isAr ? 'تنقيط (90%)' : 'Drip (90%)',
          m3: result.methods.drip.volume_m3_per_event,
          color: '#00A669',
        },
      ]
    : [];

  const kpi = overview?.kpi;

  return (
    <div className="space-y-5">
      {/* Regional Smart Scheduling Estimate (honestly labelled with assumptions) */}
      {kpi && (
        <div className="rayy-card p-5 space-y-3" style={{ background: 'var(--grad-rayy-tint)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold opacity-80">
              {isAr
                ? 'تقدير توضيحي لتوفير المياه (بناءً على بيانات 2024 لـ 1,525 حقل)'
                : 'Illustrative Regional Water-Savings Estimate (2024 Snapshot · 1,525 Fields)'}
            </span>
            <span className="font-mono opacity-65">
              {isAr ? 'افتراض: 1 فدان/حقل · 220 م³/رية · 32% معامل تأجيل' : 'Assumes: 1 feddan avg · 220 m³ flood · 32% skip factor'}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl text-white shrink-0" style={{ background: 'var(--grad-rayy-drop)' }}>
                <TrendingDown size={20} />
              </div>
              <div>
                <div className="text-xs opacity-75">
                  {isAr ? 'تقدير توفير المياه (مقابل الري الثابت)' : 'Est. Smart-Schedule Savings vs Fixed Calendar'}
                </div>
                <div className="text-2xl font-extrabold font-mono text-[#00A669]">
                  ~{kpi.smart_scheduling_water_savings_pct}%
                </div>
                <div className="text-xs opacity-70 font-mono">
                  ~{kpi.est_water_saved_m3_cycle.toLocaleString()} m³ / {isAr ? 'دورة ري' : 'cycle'}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl text-white shrink-0" style={{ background: '#0277BD' }}>
                <Fuel size={20} />
              </div>
              <div>
                <div className="text-xs opacity-75">
                  {isAr ? 'تقدير وفر السولار (سعر 13.5 ج.م/لتر)' : 'Est. Diesel Savings (13.5 EGP/L)'}
                </div>
                <div className="text-2xl font-extrabold font-mono text-[#0277BD]">
                  ~{kpi.est_fuel_saved_egp_cycle.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                </div>
                <div className="text-xs opacity-70">
                  {isAr
                    ? `${kpi.harvest_false_alarms_prevented} حقل محمي بحارس الحصاد`
                    : `${kpi.harvest_false_alarms_prevented} fields protected by Harvest Guard`}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl text-white shrink-0" style={{ background: '#7C3AED' }}>
                <Sprout size={20} />
              </div>
              <div>
                <div className="text-xs opacity-75">
                  {isAr ? 'معدل التقاط الإجهاد الحاد (OOF Recall)' : 'Sharp-Drying Capture Rate (OOF Recall)'}
                </div>
                <div className="text-2xl font-extrabold font-mono text-[#7C3AED]">
                  {kpi.early_stress_capture_rate_pct}%
                </div>
                <div className="text-xs opacity-70">
                  {isAr ? 'مصنّف Stage-2 (ΔNDMI < -0.10)' : 'Stage-2 Event Classifier (ΔNDMI < -0.10)'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Field Calculator */}
      <div className="grid lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 rayy-card p-5 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Droplets size={20} className="text-[#0693C9]" />
            {isAr ? 'حاسبة الري وتكلفة السولار (FAO-56)' : 'FAO-56 Irrigation & Fuel Calculator'}
          </h2>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'وحدة المساحة' : 'Area Unit'}
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                <option value="feddan">{isAr ? 'فدان (4200 م²)' : 'Feddan (4200 m²)'}</option>
                <option value="qirat">{isAr ? 'قيراط (175 م²)' : 'Qirat (175 m²)'}</option>
                <option value="m2">{isAr ? 'متر مربع (م²)' : 'Square Meters (m²)'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'المساحة' : 'Area Value'}
              </label>
              <input
                type="number"
                min="0"
                step="0.25"
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl rayy-elevated font-mono ${
                  areaError ? 'border border-red-500' : ''
                }`}
              />
            </div>

            {areaError && (
              <div className="col-span-2 text-xs text-[#DC2626] flex items-center gap-1.5 font-semibold">
                <AlertCircle size={14} />
                <span>{areaError}</span>
              </div>
            )}

            <div>
              <label className="text-xs opacity-70 block mb-1">{isAr ? 'المحصول' : 'Crop'}</label>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                {Object.keys(CROPS_AR).map((c) => (
                  <option key={c} value={c}>
                    {formatCrop(c, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'مقاس الطلمبة' : 'Pump Diameter'}
              </label>
              <select
                value={pumpInch}
                onChange={(e) => setPumpInch(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                <option value={3}>3" (60 m³/h)</option>
                <option value={4}>4" (110 m³/h)</option>
                <option value={5}>5" (170 m³/h)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs opacity-70 block mb-1">
              {isAr ? 'نظام الري الحالي' : 'Current Irrigation System'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['flood', 'sprinkler', 'drip'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    method === m ? 'rayy-btn-primary border-transparent' : 'rayy-elevated'
                  }`}
                >
                  {m === 'flood'
                    ? isAr ? 'غمر' : 'Flood'
                    : m === 'sprinkler'
                    ? isAr ? 'رش' : 'Sprinkler'
                    : isAr ? 'تنقيط' : 'Drip'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="opacity-70">{isAr ? 'معدل البخر-نتح اليومي (ET0)' : 'Daily ET0 Demand'}</span>
              <span className="font-mono font-bold">{et0} mm/day</span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              step={0.5}
              value={et0}
              onChange={(e) => setEt0(Number(e.target.value))}
              className="w-full accent-[#00A669]"
            />
          </div>

          <p className="text-[11px] opacity-70 leading-relaxed">
            {isAr
              ? 'الافتراضات: دورة ري كل 5 أيام، 9 ريات في الموسم، كفاءة (غمر 55% · رش 75% · تنقيط 90%)، سعر السولار 13.5 ج.م/لتر. حسابات إرشادية وليست قياساً حقلياً.'
              : 'Assumptions: 5-day irrigation cycle, 9 irrigations/season, efficiency (Flood 55% · Sprinkler 75% · Drip 90%), diesel 13.5 EGP/L. Advisory arithmetic.'}
          </p>
        </div>

        {/* Comparison Results */}
        <div className="lg:col-span-3 rayy-card p-5 space-y-4">
          {result && !areaError ? (
            <>
              <div
                className="p-4 rounded-2xl border"
                style={{
                  background: 'var(--status-healthy-bg)',
                  borderColor: '#00A669',
                }}
              >
                <div className="text-sm font-bold text-[#00A669]">
                  {isAr
                    ? `التحول إلى التنقيط يوفر تقديرياً ${result.upgrade_to_drip_savings.water_saved_pct}% مياه (${result.upgrade_to_drip_savings.water_saved_m3_per_event} م³/رية ≈ ${result.upgrade_to_drip_savings.season_water_saved_m3.toLocaleString()} م³ خلال 9 ريات بالموسم) وحوالي ${result.upgrade_to_drip_savings.season_fuel_saved_egp.toLocaleString()} ج.م سولار.`
                    : `Switching to Drip saves an est. ${result.upgrade_to_drip_savings.water_saved_pct}% water (${result.upgrade_to_drip_savings.water_saved_m3_per_event} m³/event ≈ ${result.upgrade_to_drip_savings.season_water_saved_m3.toLocaleString()} m³ over 9 events/season) and ~${result.upgrade_to_drip_savings.season_fuel_saved_egp.toLocaleString()} EGP in diesel.`}
                </div>
                <div className="text-xs opacity-75 mt-1">
                  {isAr
                    ? `المساحة: ${result.area_feddan} فدان (${result.area_qirat} قيراط) · عمق الاحتياج الصافي: ${result.cycle_net_mm || Math.round(result.kc * et0 * 5)} مم/دورة · وفر ${result.upgrade_to_drip_savings.season_pump_hours_saved} ساعة طلمبة/موسم`
                    : `Area: ${result.area_feddan} Feddan (${result.area_qirat} Qirat) · Net cycle depth: ${result.cycle_net_mm || Math.round(result.kc * et0 * 5)} mm · Saves ${result.upgrade_to_drip_savings.season_pump_hours_saved} pump hrs/season`}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-center">
                {['flood', 'sprinkler', 'drip'].map((m) => {
                  const d = result.methods[m];
                  return (
                    <div key={m} className="rayy-elevated p-3.5 space-y-1">
                      <div className="text-xs font-bold uppercase opacity-75">
                        {m === 'flood'
                          ? isAr ? 'غمر (55%)' : 'Flood (55%)'
                          : m === 'sprinkler'
                          ? isAr ? 'رش (75%)' : 'Sprinkler (75%)'
                          : isAr ? 'تنقيط (90%)' : 'Drip (90%)'}
                      </div>
                      <div className="text-xl font-extrabold font-mono">
                        {d.minutes_per_event} <span className="text-xs font-normal">{isAr ? 'دقيقة' : 'min'}</span>
                      </div>
                      <div className="text-xs font-mono opacity-80">
                        {d.volume_m3_per_event} m³ / {isAr ? 'رية' : 'event'}
                      </div>
                      <div className="text-xs font-mono text-[#0277BD]">
                        {d.season_fuel_egp.toLocaleString()} {isAr ? 'ج.م (9 ريات)' : 'EGP (9 events)'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ height: 210 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} unit=" m³" />
                    <Tooltip formatter={(v) => [`${v} m³`, isAr ? 'حجم المياه للرية' : 'Water volume / event']} />
                    <Bar dataKey="m3" radius={[8, 8, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="py-20 text-center text-sm opacity-70">
              {areaError || (isAr ? 'جاري الحساب...' : 'Calculating...')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
