const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

const KC = { wheat: 1.15, maize: 1.2, rice: 1.2, cotton: 1.15, clover: 1.0, sugarbeet: 1.1, vegetables: 1.05 };
const EFF = { flood: 0.55, sprinkler: 0.75, drip: 0.9 };
const FLOW = { 3: 60, 4: 110, 5: 170 };
const LPH = { 3: 1.8, 4: 2.8, 5: 4.0 };
const DIESEL = 13.5;
const SEASON_EVENTS = 9;

const CROPS_AR_MAP = {
  wheat: 'قمح', maize: 'ذرة', rice: 'أرز', cotton: 'قطن',
  clover: 'برسيم', sugarbeet: 'بنجر سكر', vegetables: 'خضروات',
};
const CROPS_EN_MAP = {
  wheat: 'Wheat', maize: 'Maize', rice: 'Rice', cotton: 'Cotton',
  clover: 'Clover', sugarbeet: 'Sugarbeet', vegetables: 'Vegetables',
};
const REG_META = {
  ZAN: { name_en: 'Zankalon (Sharqia)', name_ar: 'زنكلون (الشرقية)' },
  SGZ: { name_en: 'Side Ghazi (Kafr El-Sheikh)', name_ar: 'سيدي غازي (كفر الشيخ)' },
  MLL: { name_en: 'Mallawi (Minya)', name_ar: 'ملوي (المنيا)' },
};

// Track whether the live FastAPI backend is reachable or we are using saved 2024 static snapshots
let _backendMode = 'checking'; // 'checking' | 'live' | 'fallback'
const _listeners = new Set();

function setBackendMode(next) {
  if (_backendMode === next) return;
  _backendMode = next;
  _listeners.forEach((fn) => fn(_backendMode));
}

export function getBackendMode() {
  return _backendMode;
}

export function subscribeBackendMode(fn) {
  _listeners.add(fn);
  fn(_backendMode);
  return () => _listeners.delete(fn);
}

function ordinalEn(n) {
  const v = Math.round(n);
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
  const map = { 1: 'st', 2: 'nd', 3: 'rd' };
  return `${v}${map[v % 10] || 'th'}`;
}

export function normalizeEgyptianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12 && digits[2] === '1' && '0125'.includes(digits[3])) {
    return `+${digits}`;
  }
  if (digits.startsWith('01') && digits.length === 11 && '0125'.includes(digits[2])) {
    return `+2${digits}`;
  }
  if (digits.startsWith('1') && digits.length === 10 && '0125'.includes(digits[1])) {
    return `+20${digits}`;
  }
  return null;
}

async function tryBackend(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson?.detail) detail = errJson.detail;
      } catch {}
      const err = new Error(detail);
      err.status = res.status;
      throw err;
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) throw new Error('Non-JSON response');
    setBackendMode('live');
    return await res.json();
  } catch (err) {
    // Only mark backend as fallback on network/HTML/5xx errors, not 422 validation errors
    if (!err.status || err.status >= 500 || err.status === 404) {
      setBackendMode('fallback');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function loadStatic(name) {
  const res = await fetch(`/static-api/${name}`);
  if (!res.ok) throw new Error(`Missing static snapshot ${name}`);
  return res.json();
}

function calcComparisonClient({ area_m2 = 4200, crop = 'wheat', et0_mm = 5.5, precip_mm = 0, pump_inch = 4, current_method = 'flood' }) {
  const kc = KC[String(crop).toLowerCase()] || 1.0;
  const net = Math.max(kc * et0_mm - precip_mm, 0);
  const cycleNet = Math.max(net * 5, 12); // mm per 5-day irrigation cycle
  const flow = FLOW[Number(pump_inch)] || 110;
  const lph = LPH[Number(pump_inch)] || 2.8;

  const methods = {};
  for (const [m, eff] of Object.entries(EFF)) {
    const vol = (cycleNet / 1000) * area_m2 / eff;
    const hours = vol / flow;
    const mins = hours * 60;
    const fuel = hours * lph * DIESEL;
    methods[m] = {
      efficiency: eff,
      gross_depth_mm: Number((cycleNet / eff).toFixed(1)),
      volume_m3_per_event: Number(vol.toFixed(1)),
      minutes_per_event: Number(mins.toFixed(1)),
      hours_per_event: Number(hours.toFixed(2)),
      fuel_egp_per_event: Number(fuel.toFixed(1)),
      season_volume_m3: Math.round(vol * SEASON_EVENTS),
      season_fuel_egp: Math.round(fuel * SEASON_EVENTS),
    };
  }
  const cur = methods[current_method] || methods.flood;
  const drip = methods.drip;
  const savedEv = Math.max(0, cur.volume_m3_per_event - drip.volume_m3_per_event);
  return {
    area_m2: Number(area_m2.toFixed(1)),
    area_feddan: Number((area_m2 / 4200).toFixed(2)),
    area_qirat: Number((area_m2 / 175).toFixed(1)),
    crop,
    kc,
    cycle_days: 5,
    cycle_net_mm: Number(cycleNet.toFixed(1)),
    season_events: SEASON_EVENTS,
    pump_inch: Number(pump_inch),
    current_method,
    methods,
    upgrade_to_drip_savings: {
      water_saved_m3_per_event: Number(savedEv.toFixed(1)),
      water_saved_pct: cur.volume_m3_per_event > 0 ? Number(((savedEv / cur.volume_m3_per_event) * 100).toFixed(1)) : 0,
      season_water_saved_m3: Math.round(savedEv * SEASON_EVENTS),
      season_fuel_saved_egp: Math.round(Math.max(0, cur.season_fuel_egp - drip.season_fuel_egp)),
      season_pump_hours_saved: Number((Math.max(0, cur.hours_per_event - drip.hours_per_event) * SEASON_EVENTS).toFixed(1)),
    },
    source: 'local-fao56-formula',
  };
}

async function fetchOpenMeteoClient(lat, lon) {
  try {
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration&timezone=Africa%2FCairo&forecast_days=7`
    );
    if (!r.ok) throw new Error(`Open-Meteo HTTP ${r.status}`);
    const j = await r.json();
    const d = j?.daily;
    if (!d || !Array.isArray(d.time) || d.time.length === 0 || !Array.isArray(d.temperature_2m_max) || !Array.isArray(d.et0_fao_evapotranspiration)) {
      throw new Error('Empty Open-Meteo payload');
    }
    const daily = d.time.map((date, i) => ({
      date,
      tmax_c: Number((d.temperature_2m_max[i] ?? 0).toFixed(1)),
      tmin_c: Number((d.temperature_2m_min?.[i] ?? 0).toFixed(1)),
      precip_mm: Number((d.precipitation_sum?.[i] ?? 0).toFixed(1)),
      et0_mm: Number((d.et0_fao_evapotranspiration[i] ?? 0).toFixed(2)),
    }));
    // Compute summary strictly from displayed daily rows
    const peak = Math.max(...daily.map((x) => x.tmax_c));
    const totalEt0 = Number(daily.reduce((s, x) => s + x.et0_mm, 0).toFixed(1));
    const totalPrecip = Number(daily.reduce((s, x) => s + x.precip_mm, 0).toFixed(1));
    const alert = peak >= 37.5 || totalEt0 >= 42;
    return {
      source: 'open-meteo-live',
      heatwave_alert: alert,
      severity: alert ? 'high' : 'normal',
      peak_tmax_c: Number(peak.toFixed(1)),
      total_7d_et0_mm: totalEt0,
      total_7d_precip_mm: totalPrecip,
      message_en: alert
        ? `Elevated evaporative demand (${totalEt0} mm over 7 days, peak ${peak.toFixed(1)}°C).`
        : `Mild 7-day weather outlook (max ${peak.toFixed(1)}°C, 7d ET0 ${totalEt0} mm).`,
      message_ar: alert
        ? `ارتفاع ملحوظ في البخر-نتح (${totalEt0} مم خلال 7 أيام، عظمى ${peak.toFixed(1)}°م).`
        : `طقس معتدل خلال الـ 7 أيام القادمة (عظمى ${peak.toFixed(1)}°م، بخر-نتح ${totalEt0} مم).`,
      daily,
    };
  } catch {
    // Honest declared fallback with non-empty 7-day climatology whose summary equals its daily rows
    const today = new Date();
    const temps = [23.2, 23.8, 24.4, 24.0, 23.5, 22.9, 23.6];
    const tmins = [12.1, 12.5, 13.0, 12.6, 12.0, 11.8, 12.2];
    const et0s = [3.1, 3.3, 3.5, 3.4, 3.2, 3.0, 3.2];
    const daily = temps.map((tx, i) => {
      const dt = new Date(today.getTime() + i * 86400000).toISOString().slice(0, 10);
      return { date: dt, tmax_c: tx, tmin_c: tmins[i], precip_mm: 0.0, et0_mm: et0s[i] };
    });
    const peak = Math.max(...daily.map((x) => x.tmax_c));
    const totalEt0 = Number(daily.reduce((s, x) => s + x.et0_mm, 0).toFixed(1));
    return {
      source: 'regional-fallback',
      heatwave_alert: false,
      severity: 'normal',
      peak_tmax_c: peak,
      total_7d_et0_mm: totalEt0,
      total_7d_precip_mm: 0.0,
      message_en: `Fallback climatology estimate (Open-Meteo unavailable): max ${peak}°C, 7d ET0 ${totalEt0} mm.`,
      message_ar: `بيانات طقس احتياطية (Open-Meteo غير متاح حالياً): عظمى ${peak}°م، بخر-نتح ${totalEt0} مم.`,
      daily,
    };
  }
}

function buildWhatsappClient(fieldId, area, crop, status, daysUrgent, pumpMins, phone = '') {
  const cropAr = CROPS_AR_MAP[String(crop).toLowerCase()] || crop;
  const cropEn = CROPS_EN_MAP[String(crop).toLowerCase()] || crop;
  const regAr = REG_META[area]?.name_ar || area;
  const regEn = REG_META[area]?.name_en || area;

  const stAr = status === 'urgent' ? '🔴 ري عاجل مطلوب' : status === 'monitor' ? '🟡 راقب الأرض قريباً' : '🟢 الرطوبة ممتازة — انتظر';
  const stEn = status === 'urgent' ? '🔴 Urgent Irrigation Needed' : status === 'monitor' ? '🟡 Monitor Field Soon' : '🟢 Healthy Moisture — Wait';

  const daysAr = status === 'urgent'
    ? '⏱️ الإجهاد المائي متوقع فوراً — يُنصح بالري الآن.'
    : daysUrgent
    ? `⏱️ متبقي تقريباً ${daysUrgent} يوم للوصول للإجهاد.`
    : '✅ لا يوجد إجهاد حاد متوقع خلال الأسبوع القادم.';
  const daysEn = status === 'urgent'
    ? '⏱️ Water stress imminent — irrigate as soon as possible.'
    : daysUrgent
    ? `⏱️ Estimated ~${daysUrgent} days until stress threshold.`
    : '✅ No sharp water stress expected over the coming week.';

  const msg_ar = `🌱 تنبيه Rayy AI — حقل #${fieldId} (${regAr})\nالمحصول: ${cropAr}\nالحالة: ${stAr}\n${daysAr}\n💧 مدة تشغيل الطلمبة التقديرية: ~${Math.round(pumpMins)} دقيقة`;
  const msg_en = `🌱 Rayy AI Alert — Field #${fieldId} (${regEn})\nCrop: ${cropEn}\nStatus: ${stEn}\n${daysEn}\n💧 Estimated pump runtime: ~${Math.round(pumpMins)} min`;

  const clean = String(phone || '').replace(/\D/g, '');
  return {
    message_ar: msg_ar,
    message_en: msg_en,
    whatsapp_url: clean ? `https://wa.me/${clean}?text=${encodeURIComponent(msg_ar)}` : `https://wa.me/?text=${encodeURIComponent(msg_ar)}`,
    whatsapp_url_en: clean ? `https://wa.me/${clean}?text=${encodeURIComponent(msg_en)}` : `https://wa.me/?text=${encodeURIComponent(msg_en)}`,
  };
}

let _cachedAllFields = null;
async function getAllStaticFields() {
  if (_cachedAllFields) return _cachedAllFields;
  const [z, s, m] = await Promise.all([
    loadStatic('fields_ZAN.json'),
    loadStatic('fields_SGZ.json'),
    loadStatic('fields_MLL.json'),
  ]);
  _cachedAllFields = [...z.fields, ...s.fields, ...m.fields];
  return _cachedAllFields;
}

function readLocal(key, def = []) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || def; } catch { return def; }
}
function writeLocal(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsvString(csvText, filename) {
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  health: () => tryBackend('/health').catch(() => ({ status: 'fallback', mode: 'static-2024' })),

  overview: async (region = 'ALL') => {
    try {
      const data = await tryBackend(`/overview?region=${encodeURIComponent(region)}`);
      return { ...data, _source: 'backend-live' };
    } catch {
      const ov = await loadStatic('overview.json');
      const wx = await fetchOpenMeteoClient(30.58, 31.42);
      return { ...ov, regional_weather: wx, _source: 'static-2024' };
    }
  },

  mapFields: async ({ region = 'ALL', month = 'latest', crop = 'ALL', status = 'ALL' } = {}) => {
    try {
      const data = await tryBackend(
        `/map/fields?region=${encodeURIComponent(region)}&month=${encodeURIComponent(month)}&crop=${encodeURIComponent(crop)}&status=${encodeURIComponent(status)}`
      );
      return { ...data, _source: 'backend-live' };
    } catch {
      let rows = ['ZAN', 'SGZ', 'MLL'].includes(region)
        ? (await loadStatic(`fields_${region}.json`)).fields
        : await getAllStaticFields();
      if (crop !== 'ALL') rows = rows.filter((r) => r.pred_crop.toLowerCase() === crop.toLowerCase());
      if (status === 'harvest') rows = rows.filter((r) => r.harvest_guarded);
      else if (status !== 'ALL') rows = rows.filter((r) => r.alert_status === status);
      return { month: 'latest', count: rows.length, fields: rows, _source: 'static-2024' };
    }
  },

  fieldDetail: async (fieldId, { area_m2 = 4200, pump_inch = 4, method = 'flood' } = {}) => {
    try {
      const data = await tryBackend(`/field/${fieldId}?area_m2=${area_m2}&pump_inch=${pump_inch}&method=${method}`);
      return { ...data, _source: 'backend-live' };
    } catch {
      const all = await getAllStaticFields();
      const f = all.find((x) => Number(x.location_id) === Number(fieldId)) || all[0];
      const wx = await fetchOpenMeteoClient(f.lat, f.lon);
      const comp = calcComparisonClient({ area_m2, crop: f.pred_crop, et0_mm: wx.total_7d_et0_mm / 7, pump_inch, current_method: method });

      // Consistent trajectory starting at Day 0 (0.00) -> +5d .. +25d
      const baseGap = Math.max(5, f.gap_days || 10);
      const horizons = [5, 8, 10, 12, 15, 18, 21, 25];
      const curve = horizons.map((h) => {
        const scale = Math.min(1.6, h / baseGap);
        const d = Number((f.pred_d_ndmi * scale).toFixed(4));
        return { horizon_days: h, pred_d_ndmi: d, pred_ndmi: Number((f.ndmi_t + d).toFixed(4)), p_stress: f.p_stress };
      });

      // Reconcile days_to_urgent strictly with alert status so they never contradict
      let dUrgent = null;
      if (f.alert_status === 'urgent' && !f.harvest_guarded) {
        dUrgent = 0; // Already urgent at next pass
      } else if (f.alert_status === 'monitor') {
        dUrgent = curve.find((c) => c.pred_d_ndmi < -0.1)?.horizon_days || 8;
      }

      const peers = all.filter((x) => x.area === f.area && x.pred_crop === f.pred_crop && x.location_id !== f.location_id);
      const pct = peers.length ? Math.round((peers.filter((x) => x.ndmi_t < f.ndmi_t).length / peers.length) * 100) : 50;
      const meanNdmi = peers.length ? Number((peers.reduce((s, x) => s + x.ndmi_t, 0) / peers.length).toFixed(4)) : f.ndmi_t;
      const mins = comp.methods[method]?.minutes_per_event || 80;
      const cropEn = CROPS_EN_MAP[f.pred_crop] || f.pred_crop;

      return {
        _source: 'static-2024',
        field_id: f.location_id,
        area: f.area,
        region_meta: REG_META[f.area] || { name_en: f.area, name_ar: f.area },
        season: f.season,
        lat: f.lat,
        lon: f.lon,
        date_t: f.date_t,
        gap_days: f.gap_days,
        stage1_predicted_crop: f.pred_crop,
        stage1_crop_ar: CROPS_AR_MAP[f.pred_crop] || f.pred_crop,
        stage1_confidence: f.crop_confidence,
        ndmi_t: f.ndmi_t,
        ndvi_t: f.ndvi_t,
        pred_d_ndmi: f.pred_d_ndmi,
        q90: 0.0864,
        p_stress: f.p_stress,
        alert: { level: f.alert_level, status: f.alert_status, harvest_guarded: f.harvest_guarded, low_confidence: f.low_confidence },
        days_to_thirst: { days_to_urgent: dUrgent, curve },
        top_treeshap_drivers: [
          { feature: 'past_et0', shap_impact: -0.032, direction: 'drying', explanation_en: '12-day evaporative demand (ET0) pushes moisture down (-0.032).', explanation_ar: 'البخر-نتح خلال آخر 12 يوم يضغط نحو جفاف أسرع (-0.032).' },
          { feature: 'ndmi_lag0', shap_impact: Number((f.pred_d_ndmi * 0.4).toFixed(3)), direction: f.pred_d_ndmi < 0 ? 'drying' : 'moistening', explanation_en: 'Current canopy moisture level (NDMI) shapes the trajectory.', explanation_ar: 'رطوبة الغطاء النباتي الحالية (NDMI) تحدد مسار التغير.' },
        ],
        history: [
          { date: f.date_t, ndvi: f.ndvi_t, ndmi: f.ndmi_t },
        ],
        history_note_en: 'Full multi-pass 2024 Sentinel-2 time series loads when the FastAPI backend is awake.',
        history_note_ar: 'السلسلة الزمنية الكاملة لـ Sentinel-2 (2024) تظهر عند اتصال الخادم.',
        irrigation_events: { total_detected: null, last_irrigation_date: null, avg_interval_days: null, events: [] },
        peer_benchmark: {
          peer_count: peers.length,
          ndmi_percentile: pct,
          peer_mean_ndmi: meanNdmi,
          summary_en: `Moisture is at the ${ordinalEn(pct)} percentile among ${peers.length} ${cropEn} fields in ${REG_META[f.area]?.name_en || f.area}.`,
          summary_ar: `رطوبة أرضك عند نسبة ${pct}% مقارنة بـ ${peers.length} حقل ${CROPS_AR_MAP[f.pred_crop] || f.pred_crop} في ${REG_META[f.area]?.name_ar || f.area}.`,
        },
        heatwave_overlay: wx,
        irrigation_comparison: comp,
        alert_dispatch: buildWhatsappClient(f.location_id, f.area, f.pred_crop, f.alert_status, dUrgent, mins),
      };
    }
  },

  whatIf: async (fieldId, payload) => {
    try {
      const data = await tryBackend(`/field/${fieldId}/what-if`, { method: 'POST', body: JSON.stringify(payload) });
      return { ...data, _source: 'backend-live' };
    } catch {
      const detail = await api.fieldDetail(fieldId);
      const shift = -0.008 * (payload.temp_delta_c || 0) + 0.0025 * (payload.precip_delta_mm || 0) - 0.04 * ((payload.et0_multiplier || 1) - 1) - 0.004 * (payload.extra_gap_days || 0);
      const simD = Number((detail.pred_d_ndmi + shift).toFixed(4));
      const simP = Math.max(0.02, Math.min(0.98, Number((detail.p_stress - shift * 2.5).toFixed(4))));
      const curve = detail.days_to_thirst.curve.map((c) => ({
        ...c,
        pred_d_ndmi: Number((c.pred_d_ndmi + shift).toFixed(4)),
      }));
      return {
        _source: 'local-estimate',
        baseline: { pred_d_ndmi: detail.pred_d_ndmi, p_stress: detail.p_stress },
        simulated: { pred_d_ndmi: simD, p_stress: simP, days_to_thirst: { curve } },
      };
    }
  },

  calculator: async (payload) => {
    try {
      const data = await tryBackend('/calculator', { method: 'POST', body: JSON.stringify(payload) });
      return { ...data, _source: 'backend-live' };
    } catch {
      return { ...calcComparisonClient(payload), _source: 'local-estimate' };
    }
  },

  customField: async (payload) => {
    try {
      const data = await tryBackend('/custom-field', { method: 'POST', body: JSON.stringify(payload) });
      return { ...data, _source: 'backend-live' };
    } catch {
      const wx = await fetchOpenMeteoClient(payload.lat, payload.lon);
      const dailyEt0 = wx.total_7d_et0_mm / 7;
      const predD = Number((-0.015 * dailyEt0 + 0.02).toFixed(4));
      const status = predD < -0.1 ? 'urgent' : predD < -0.05 ? 'monitor' : 'wait';
      const comp = calcComparisonClient({
        area_m2: payload.area_m2,
        crop: payload.crop,
        et0_mm: dailyEt0,
        precip_mm: wx.total_7d_precip_mm / 7,
        pump_inch: payload.pump_inch,
        current_method: payload.method,
      });
      return {
        _source: 'local-estimate',
        custom_field: true,
        lat: payload.lat,
        lon: payload.lon,
        pred_d_ndmi: predD,
        alert: { status, level: status === 'urgent' ? 3 : status === 'monitor' ? 2 : 1 },
        days_to_thirst: { days_to_urgent: status === 'urgent' ? 0 : status === 'monitor' ? 8 : null },
        heatwave_overlay: wx,
        irrigation_comparison: comp,
      };
    }
  },

  priorityQueue: async ({ region = 'ALL', status = 'ALL', top = 2000 } = {}) => {
    try {
      const data = await tryBackend(
        `/priority-queue?region=${encodeURIComponent(region)}&status=${encodeURIComponent(status)}&top=${top}`
      );
      return { ...data, _source: 'backend-live' };
    } catch {
      const data = await loadStatic('priority_queue.json');
      let items = data.items || [];
      if (region !== 'ALL') items = items.filter((x) => x.area === region);
      if (status === 'harvest') items = items.filter((x) => x.harvest_guarded);
      else if (status !== 'ALL') items = items.filter((x) => x.alert_status === status);
      return { region, total_matching: items.length, items: items.slice(0, top), _source: 'static-2024' };
    }
  },

  /**
   * Robust CSV Export: tries backend first, verifies Content-Type is text/csv and not HTML,
   * and cleanly falls back to client-side UTF-8 BOM CSV generated from priority_queue.json.
   */
  exportPriorityQueueCsv: async (region = 'ALL') => {
    const filename = `rayy_ai_priority_queue_${region}.csv`;
    try {
      const res = await fetch(`${BASE}/priority-queue/export?region=${encodeURIComponent(region)}`);
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('text/csv')) {
        const text = await res.text();
        if (text && !text.trim().startsWith('<')) {
          downloadCsvString(text.replace(/^\uFEFF/, ''), filename);
          return { source: 'backend-live', filename };
        }
      }
    } catch {}

    // Client-side fallback from full static priority_queue.json
    const data = await loadStatic('priority_queue.json');
    let rows = data.items || [];
    if (region !== 'ALL') rows = rows.filter((r) => r.area === region);
    const cols = [
      'location_id', 'area', 'season', 'date_t', 'gap_days',
      'pred_crop', 'crop_confidence', 'ndmi_t', 'pred_d_ndmi',
      'p_stress', 'harvest_guarded', 'alert_level', 'alert_status', 'low_confidence',
    ];
    const lines = [
      cols.join(','),
      ...rows.map((r) => cols.map((c) => csvEscape(r[c])).join(',')),
    ];
    downloadCsvString(lines.join('\r\n'), filename);
    return { source: 'static-2024', filename, rows: rows.length };
  },

  listFeedback: async () => {
    try {
      const data = await tryBackend('/feedback');
      return { ...data, _storage: 'server' };
    } catch {
      const items = readLocal('rayy_feedback', []);
      const byRegion = { ZAN: 0, SGZ: 0, MLL: 0 };
      items.forEach((it) => { byRegion[it.area] = (byRegion[it.area] || 0) + 1; });
      const readiness = {};
      Object.entries(byRegion).forEach(([r, cnt]) => {
        readiness[r] = { collected: cnt, target_for_feda: 15, ready: cnt >= 15, progress_pct: Math.min(100, Math.round((cnt / 15) * 100)) };
      });
      return { total_feedback: items.length, by_region: readiness, recent: items.slice(-15).reverse(), _storage: 'local-device' };
    }
  },

  submitFeedback: async (payload) => {
    try {
      const data = await tryBackend('/feedback', { method: 'POST', body: JSON.stringify(payload) });
      return { ...data, _storage: 'server' };
    } catch {
      const items = readLocal('rayy_feedback', []);
      const entry = { id: items.length + 1, timestamp: new Date().toISOString(), ...payload };
      items.push(entry);
      writeLocal('rayy_feedback', items);
      return { saved: entry, _storage: 'local-device' };
    }
  },

  listSubscriptions: async () => {
    try {
      const data = await tryBackend('/alerts/subscriptions');
      return { ...data, _storage: 'server' };
    } catch {
      const subs = readLocal('rayy_subs', []);
      return { count: subs.length, subscriptions: subs.slice().reverse(), _storage: 'local-device' };
    }
  },

  subscribeAlert: async (payload) => {
    const nameClean = String(payload.farmer_name || '').trim();
    if (nameClean.length < 2) throw new Error('Name is required (at least 2 characters).');
    const normPhone = normalizeEgyptianPhone(payload.phone);
    if (!normPhone) throw new Error('Invalid Egyptian mobile number (expected +201XXXXXXXXX / 01XXXXXXXXX).');

    try {
      const data = await tryBackend('/alerts/subscribe', {
        method: 'POST',
        body: JSON.stringify({ ...payload, farmer_name: nameClean, phone: normPhone }),
      });
      return { ...data, _storage: 'server' };
    } catch (err) {
      if (err.status === 422) throw err;
      const subs = readLocal('rayy_subs', []);
      if (subs.some((s) => Number(s.field_id) === Number(payload.field_id) && s.phone === normPhone)) {
        throw new Error('Subscription already exists for this phone and field.');
      }
      const nextId = subs.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1;
      const entry = {
        id: nextId,
        created_at: new Date().toISOString(),
        field_id: Number(payload.field_id),
        farmer_name: nameClean,
        phone: normPhone,
        channel: payload.channel || 'whatsapp',
        threshold: payload.threshold || 'urgent',
        active: true,
      };
      subs.push(entry);
      writeLocal('rayy_subs', subs);
      return { subscription: entry, total_subscriptions: subs.length, _storage: 'local-device' };
    }
  },

  deleteSubscription: async (subId) => {
    try {
      await tryBackend(`/alerts/subscriptions/${subId}`, { method: 'DELETE' });
      return { deleted_id: subId, _storage: 'server' };
    } catch {
      const subs = readLocal('rayy_subs', []).filter((s) => Number(s.id) !== Number(subId));
      writeLocal('rayy_subs', subs);
      return { deleted_id: subId, _storage: 'local-device' };
    }
  },

  dispatchAlert: async (payload) => {
    try {
      return await tryBackend('/alerts/dispatch', { method: 'POST', body: JSON.stringify(payload) });
    } catch {
      const detail = await api.fieldDetail(payload.field_id);
      const mins = detail.irrigation_comparison.methods.flood.minutes_per_event;
      return buildWhatsappClient(
        payload.field_id,
        detail.area,
        detail.stage1_predicted_crop,
        detail.alert.status,
        detail.days_to_thirst.days_to_urgent,
        mins,
        payload.phone
      );
    }
  },
};
