import React, { useEffect, useState } from 'react';
import { Droplets, Fuel, Sprout, TrendingDown } from 'lucide-react';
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
import { CROPS_AR } from '../i18n';

export default function IrrigationCalculatorView({ lang, overview }) {
  const [unit, setUnit] = useState('feddan');
  const [areaVal, setAreaVal] = useState(2);
  const [crop, setCrop] = useState('wheat');
  const [pumpInch, setPumpInch] = useState(4);
  const [method, setMethod] = useState('flood');
  const [et0, setEt0] = useState(5.5);
  const [result, setResult] = useState(null);

  const areaM2 =
    unit === 'feddan' ? areaVal * 4200 : unit === 'qirat' ? areaVal * 175 : areaVal;

  useEffect(() => {
    let alive = true;
    api
      .calculator({
        area_m2: Math.max(100, Number(areaM2) || 4200),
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
  }, [areaM2, crop, pumpInch, method, et0]);

  const chartData = result
    ? [
        {
          name: lang === 'ar' ? 'ري بالغمر (55%)' : 'Flood (55%)',
          m3: result.methods.flood.volume_m3_per_event,
          egp: result.methods.flood.season_fuel_egp,
          color: '#D97706',
        },
        {
          name: lang === 'ar' ? 'ري بالرش (75%)' : 'Sprinkler (75%)',
          m3: result.methods.sprinkler.volume_m3_per_event,
          egp: result.methods.sprinkler.season_fuel_egp,
          color: '#0693C9',
        },
        {
          name: lang === 'ar' ? 'ري بالتنقيط (90%)' : 'Drip (90%)',
          m3: result.methods.drip.volume_m3_per_event,
          egp: result.methods.drip.season_fuel_egp,
          color: '#00A669',
        },
      ]
    : [];

  const kpi = overview?.kpi;

  return (
    <div className="space-y-5">
      {/* Regional Smart Scheduling Water Savings KPI */}
      {kpi && (
        <div
          className="rayy-card p-5 grid sm:grid-cols-3 gap-4"
          style={{ background: 'var(--grad-rayy-tint)' }}
        >
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl text-white" style={{ background: 'var(--grad-rayy-drop)' }}>
              <TrendingDown size={20} />
            </div>
            <div>
              <div className="text-xs opacity-75">
                {lang === 'ar' ? 'توفير المياه بالجدولة الذكية (مقابل الري الثابت)' : 'Smart Scheduling Water Savings vs Fixed Calendar'}
              </div>
              <div className="text-2xl font-extrabold font-mono text-[#00A669]">
                {kpi.smart_scheduling_water_savings_pct}%
              </div>
              <div className="text-xs opacity-70 font-mono">
                ~{kpi.est_water_saved_m3_cycle.toLocaleString()} m³ / {lang === 'ar' ? 'دورة ري' : 'cycle'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl text-white" style={{ background: '#0277BD' }}>
              <Fuel size={20} />
            </div>
            <div>
              <div className="text-xs opacity-75">
                {lang === 'ar' ? 'وفر السولار/الطاقة التقديري بالمنطقة' : 'Est. Regional Fuel Savings (This Cycle)'}
              </div>
              <div className="text-2xl font-extrabold font-mono text-[#0277BD]">
                {kpi.est_fuel_saved_egp_cycle.toLocaleString()} {lang === 'ar' ? 'ج.م' : 'EGP'}
              </div>
              <div className="text-xs opacity-70">
                {lang === 'ar' ? `بمنع ${kpi.harvest_false_alarms_prevented} تنبيه حصاد خاطئ` : `${kpi.harvest_false_alarms_prevented} harvest false alarms prevented`}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl text-white" style={{ background: '#7C3AED' }}>
              <Sprout size={20} />
            </div>
            <div>
              <div className="text-xs opacity-75">
                {lang === 'ar' ? 'نسبة اكتشاف الإجهاد الحاد مبكراً' : 'Early Sharp-Drying Capture Rate'}
              </div>
              <div className="text-2xl font-extrabold font-mono text-[#7C3AED]">
                {kpi.early_stress_capture_rate_pct}%
              </div>
              <div className="text-xs opacity-70">
                {lang === 'ar' ? 'باستخدام Stage-2 Event Classifier' : 'Verified Stage-2 Event Classifier'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Field Calculator */}
      <div className="grid lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 rayy-card p-5 space-y-4">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Droplets size={20} className="text-[#0693C9]" />
            {lang === 'ar' ? 'حاسبة الري وتكلفة السولار' : 'Smart Irrigation & Cost Calculator'}
          </h2>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'وحدة المساحة' : 'Area Unit'}
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                <option value="feddan">{lang === 'ar' ? 'فدان (4200 م²)' : 'Feddan (4200 m²)'}</option>
                <option value="qirat">{lang === 'ar' ? 'قيراط (175 م²)' : 'Qirat (175 m²)'}</option>
                <option value="m2">{lang === 'ar' ? 'متر مربع (م²)' : 'Square Meters (m²)'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'المساحة' : 'Area Value'}
              </label>
              <input
                type="number"
                min="0.25"
                step="0.5"
                value={areaVal}
                onChange={(e) => setAreaVal(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl rayy-elevated font-mono"
              />
            </div>

            <div>
              <label className="text-xs opacity-70 block mb-1">{lang === 'ar' ? 'المحصول' : 'Crop'}</label>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                {Object.keys(CROPS_AR).map((c) => (
                  <option key={c} value={c}>
                    {lang === 'ar' ? CROPS_AR[c] : c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'مقاس الطلمبة' : 'Pump Diameter'}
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
              {lang === 'ar' ? 'نظام الري الحالي' : 'Current Irrigation System'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['flood', 'sprinkler', 'drip'].map((m) => (
                <button
                  key={m}
                  onClick={() => setMethod(m)}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    method === m ? 'rayy-btn-primary border-transparent' : 'rayy-elevated'
                  }`}
                >
                  {m === 'flood'
                    ? lang === 'ar' ? 'غمر' : 'Flood'
                    : m === 'sprinkler'
                    ? lang === 'ar' ? 'رش' : 'Sprinkler'
                    : lang === 'ar' ? 'تنقيط' : 'Drip'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="opacity-70">{lang === 'ar' ? 'معدل البخر-نتح اليومي (ET0)' : 'Daily ET0 Demand'}</span>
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
        </div>

        {/* Comparison Results */}
        <div className="lg:col-span-3 rayy-card p-5 space-y-4">
          {result && (
            <>
              <div
                className="p-4 rounded-2xl border"
                style={{
                  background: 'var(--status-healthy-bg)',
                  borderColor: '#00A669',
                }}
              >
                <div className="text-sm font-extrabold text-[#00A669]">
                  {lang === 'ar'
                    ? `لو حوّلت للتنقيط هتوفر ${result.upgrade_to_drip_savings.water_saved_pct}% مياه (${result.upgrade_to_drip_savings.season_water_saved_m3.toLocaleString()} م³ في الموسم) وحوالي ${result.upgrade_to_drip_savings.season_fuel_saved_egp.toLocaleString()} ج.م سولار!`
                    : `Switching to Drip saves ${result.upgrade_to_drip_savings.water_saved_pct}% water (${result.upgrade_to_drip_savings.season_water_saved_m3.toLocaleString()} m³/season) and ~${result.upgrade_to_drip_savings.season_fuel_saved_egp.toLocaleString()} EGP in diesel!`}
                </div>
                <div className="text-xs opacity-75 mt-1">
                  {lang === 'ar'
                    ? `المساحة المحسوبة: ${result.area_feddan} فدان (${result.area_qirat} قيراط) · توفير ${result.upgrade_to_drip_savings.season_pump_hours_saved} ساعة تشغيل طلمبة بالموسم`
                    : `Area: ${result.area_feddan} Feddan (${result.area_qirat} Qirat) · Saves ${result.upgrade_to_drip_savings.season_pump_hours_saved} pump hours/season`}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-center">
                {['flood', 'sprinkler', 'drip'].map((m) => {
                  const d = result.methods[m];
                  return (
                    <div key={m} className="rayy-elevated p-3 space-y-1">
                      <div className="text-xs font-bold uppercase opacity-75">
                        {m === 'flood'
                          ? lang === 'ar' ? 'غمر' : 'Flood'
                          : m === 'sprinkler'
                          ? lang === 'ar' ? 'رش' : 'Sprinkler'
                          : lang === 'ar' ? 'تنقيط' : 'Drip'}
                      </div>
                      <div className="text-xl font-extrabold font-mono">{d.minutes_per_event}m</div>
                      <div className="text-xs font-mono opacity-80">{d.volume_m3_per_event} m³ / {lang === 'ar' ? 'رية' : 'event'}</div>
                      <div className="text-xs font-mono text-[#0277BD]">{d.season_fuel_egp} {lang === 'ar' ? 'ج.م/موسم' : 'EGP/season'}</div>
                    </div>
                  );
                })}
              </div>

              <div style={{ height: 210 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="m3" name={lang === 'ar' ? 'م³ لكل رية' : 'm³ per irrigation'} radius={[8, 8, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
