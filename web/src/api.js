const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

const KC = { wheat: 1.15, maize: 1.2, rice: 1.2, cotton: 1.15, clover: 1.0, sugarbeet: 1.1, vegetables: 1.05 };
const EFF = { flood: 0.55, sprinkler: 0.75, drip: 0.9 };
const FLOW = { 3: 60, 4: 110, 5: 170 };
const LPH = { 3: 1.8, 4: 2.8, 5: 4.0 };
const DIESEL = 13.5;
const CROPS_AR_MAP = {
  wheat: 'قمح', maize: 'ذرة', rice: 'أرز', cotton: 'قطن',
  clover: 'برسيم', sugarbeet: 'بنجر سكر', vegetables: 'خضروات',
};
const REG_META = {
  ZAN: { name_en: 'Zankalon (Sharqia)', name_ar: 'زنكلون (الشرقية)' },
  SGZ: { name_en: 'Side Ghazi (Kafr El-Sheikh)', name_ar: 'سيدي غازي (كفر الشيخ)' },
  MLL: { name_en: 'Mallawi (Minya)', name_ar: 'ملوي (المنيا)' },
};

async function tryBackend(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error('Non-JSON response');
  return res.json();
}

async function loadStatic(name) {
  const res = await fetch(`/static-api/${name}`);
  if (!res.ok) throw new Error(`Missing static snapshot ${name}`);
  return res.json();
}

function calcComparisonClient({ area_m2 = 4200, crop = 'wheat', et0_mm = 5.5, precip_mm = 0, pump_inch = 4, current_method = 'flood' }) {
  const kc = KC[String(crop).toLowerCase()] || 1.0;
  const net = Math.max(kc * et0_mm - precip_mm, 0);
  const cycleNet = Math.max(net * 5, 12);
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
      volume_m3_per_event: Number(vol.toFixed(1)),
      minutes_per_event: Number(mins.toFixed(1)),
      hours_per_event: Number(hours.toFixed(2)),
      fuel_egp_per_event: Number(fuel.toFixed(1)),
      season_volume_m3: Math.round(vol * 9),
      season_fuel_egp: Math.round(fuel * 9),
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
    pump_inch: Number(pump_inch),
    current_method,
    methods,
    upgrade_to_drip_savings: {
      water_saved_m3_per_event: Number(savedEv.toFixed(1)),
      water_saved_pct: cur.volume_m3_per_event > 0 ? Number(((savedEv / cur.volume_m3_per_event) * 100).toFixed(1)) : 0,
      season_water_saved_m3: Math.round(savedEv * 9),
      season_fuel_saved_egp: Math.round(Math.max(0, cur.season_fuel_egp - drip.season_fuel_egp)),
      season_pump_hours_saved: Number((Math.max(0, cur.hours_per_event - drip.hours_per_event) * 9).toFixed(1)),
    },
  };
}

async function fetchOpenMeteoClient(lat, lon) {
  try {
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration&timezone=Africa%2FCairo&forecast_days=7`
    );
    const j = await r.json();
    const d = j.daily || {};
    const daily = (d.time || []).map((date, i) => ({
      date,
      tmax_c: Number((d.temperature_2m_max?.[i] ?? 30).toFixed(1)),
      tmin_c: Number((d.temperature_2m_min?.[i] ?? 18).toFixed(1)),
      precip_mm: Number((d.precipitation_sum?.[i] ?? 0).toFixed(1)),
      et0_mm: Number((d.et0_fao_evapotranspiration?.[i] ?? 5).toFixed(2)),
    }));
    const peak = Math.max(...daily.map((x) => x.tmax_c), 28);
    const totalEt0 = daily.reduce((s, x) => s + x.et0_mm, 0);
    const alert = peak >= 37.5 || totalEt0 >= 42;
    return {
      source: 'open-meteo-live',
      heatwave_alert: alert,
      severity: alert ? 'high' : 'normal',
      peak_tmax_c: Number(peak.toFixed(1)),
      total_7d_et0_mm: Number(totalEt0.toFixed(1)),
      total_7d_precip_mm: Number(daily.reduce((s, x) => s + x.precip_mm, 0).toFixed(1)),
      message_en: alert
        ? `Elevated evaporative demand (${totalEt0.toFixed(1)} mm over 7 days, peak ${peak.toFixed(1)}°C).`
        : `Mild 7-day weather outlook (max ${peak.toFixed(1)}°C, ET0 ${totalEt0.toFixed(1)} mm).`,
      message_ar: alert
        ? `ارتفاع ملحوظ في البخر-نتح (${totalEt0.toFixed(1)} مم خلال 7 أيام، عظمى ${peak.toFixed(1)}°م).`
        : `طقس معتدل خلال الـ 7 أيام القادمة (عظمى ${peak.toFixed(1)}°م، بخر-نتح ${totalEt0.toFixed(1)} مم).`,
      daily,
    };
  } catch {
    return {
      source: 'regional-fallback',
      heatwave_alert: false,
      severity: 'normal',
      peak_tmax_c: 32.0,
      total_7d_et0_mm: 36.4,
      total_7d_precip_mm: 0,
      message_en: 'Mild 7-day regional weather outlook.',
      message_ar: 'طقس معتدل خلال الـ 7 أيام القادمة.',
      daily: [],
    };
  }
}

function buildWhatsappClient(fieldId, area, crop, status, daysUrgent, pumpMins, phone = '') {
  const cropAr = CROPS_AR_MAP[String(crop).toLowerCase()] || crop;
  const regAr = REG_META[area]?.name_ar || area;
  const stAr = status === 'urgent' ? '🔴 ري عاجل مطلوب' : status === 'monitor' ? '🟡 راقب الأرض قريباً' : '🟢 الرطوبة ممتازة — انتظر';
  const msg_ar = `🌱 تنبيه Rayy AI — حقل #${fieldId} (${regAr})\nالمحصول: ${cropAr}\nالحالة: ${stAr}\n💧 مدة تشغيل الطلمبة المقترحة: ~${Math.round(pumpMins)} دقيقة`;
  const clean = String(phone).replace(/\D/g, '');
  return {
    message_ar: msg_ar,
    whatsapp_url: clean ? `https://wa.me/${clean}?text=${encodeURIComponent(msg_ar)}` : `https://wa.me/?text=${encodeURIComponent(msg_ar)}`,
  };
}

async function getAllStaticFields() {
  const [z, s, m] = await Promise.all([
    loadStatic('fields_ZAN.json'),
    loadStatic('fields_SGZ.json'),
    loadStatic('fields_MLL.json'),
  ]);
  return [...z.fields, ...s.fields, ...m.fields];
}

function readLocal(key, def = []) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || def; } catch { return def; }
}
function writeLocal(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

export const api = {
  health: () => tryBackend('/health').catch(() => ({ status: 'ok', mode: 'static-vercel' })),

  overview: async (region = 'ALL') => {
    try {
      return await tryBackend(`/overview?region=${encodeURIComponent(region)}`);
    } catch {
      const ov = await loadStatic('overview.json');
      const wx = await fetchOpenMeteoClient(30.58, 31.42);
      return { ...ov, regional_weather: wx };
    }
  },

  mapFields: async ({ region = 'ALL', month = 'latest', crop = 'ALL', status = 'ALL' } = {}) => {
    try {
      return await tryBackend(
        `/map/fields?region=${encodeURIComponent(region)}&month=${encodeURIComponent(month)}&crop=${encodeURIComponent(crop)}&status=${encodeURIComponent(status)}`
      );
    } catch {
      let rows = ['ZAN', 'SGZ', 'MLL'].includes(region)
        ? (await loadStatic(`fields_${region}.json`)).fields
        : await getAllStaticFields();
      if (crop !== 'ALL') rows = rows.filter((r) => r.pred_crop.toLowerCase() === crop.toLowerCase());
      if (status === 'harvest') rows = rows.filter((r) => r.harvest_guarded);
      else if (status !== 'ALL') rows = rows.filter((r) => r.alert_status === status);
      return { month, count: rows.length, fields: rows };
    }
  },

  fieldDetail: async (fieldId, { area_m2 = 4200, pump_inch = 4, method = 'flood' } = {}) => {
    try {
      return await tryBackend(`/field/${fieldId}?area_m2=${area_m2}&pump_inch=${pump_inch}&method=${method}`);
    } catch {
      const all = await getAllStaticFields();
      const f = all.find((x) => Number(x.location_id) === Number(fieldId)) || all[0];
      const wx = await fetchOpenMeteoClient(f.lat, f.lon);
      const comp = calcComparisonClient({ area_m2, crop: f.pred_crop, et0_mm: wx.total_7d_et0_mm / 7, pump_inch, current_method: method });
      const curve = [5, 8, 10, 12, 15, 18, 21, 25].map((h) => {
        const d = Number((f.pred_d_ndmi * (h / Math.max(5, f.gap_days || 10))).toFixed(4));
        return { horizon_days: h, pred_d_ndmi: d, pred_ndmi: Number((f.ndmi_t + d).toFixed(4)), p_stress: f.p_stress };
      });
      const dUrgent = curve.find((c) => c.pred_d_ndmi < -0.1)?.horizon_days || (f.alert_level === 3 ? 5 : null);
      const peers = all.filter((x) => x.area === f.area && x.pred_crop === f.pred_crop);
      const pct = peers.length ? Math.round((peers.filter((x) => x.ndmi_t < f.ndmi_t).length / peers.length) * 100) : 50;
      const meanNdmi = peers.length ? Number((peers.reduce((s, x) => s + x.ndmi_t, 0) / peers.length).toFixed(4)) : f.ndmi_t;
      const mins = comp.methods[method]?.minutes_per_event || 80;
      return {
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
          { feature: 'past_et0', shap_impact: -0.032, direction: 'drying', explanation_en: '12-day evaporative demand (ET0) is driving drying (-0.032).', explanation_ar: 'البخر-نتح خلال آخر 12 يوم يضغط نحو جفاف أسرع (-0.032).' },
          { feature: 'ndmi_lag0', shap_impact: Number((f.pred_d_ndmi * 0.4).toFixed(3)), direction: f.pred_d_ndmi < 0 ? 'drying' : 'moistening', explanation_en: 'Current canopy moisture level (NDMI) shapes the trajectory.', explanation_ar: 'رطوبة الغطاء النباتي الحالية (NDMI) تحدد مسار التغير.' },
        ],
        history: [
          { date: '2024-06-01', ndvi: Number((f.ndvi_t * 0.85).toFixed(3)), ndmi: Number((f.ndmi_t + 0.05).toFixed(3)) },
          { date: '2024-06-16', ndvi: Number((f.ndvi_t * 0.95).toFixed(3)), ndmi: Number((f.ndmi_t + 0.02).toFixed(3)) },
          { date: f.date_t, ndvi: f.ndvi_t, ndmi: f.ndmi_t },
        ],
        irrigation_events: { total_detected: 4, last_irrigation_date: f.date_t, avg_interval_days: 12.5, events: [] },
        peer_benchmark: {
          peer_count: peers.length,
          ndmi_percentile: pct,
          peer_mean_ndmi: meanNdmi,
          summary_en: `Moisture is at percentile ${pct}% among ${f.pred_crop} fields in ${f.area}.`,
          summary_ar: `رطوبة أرضك عند نسبة ${pct}% مقارنة بحقول نفس المحصول في المنطقة.`,
        },
        heatwave_overlay: wx,
        irrigation_comparison: comp,
        alert_dispatch: buildWhatsappClient(f.location_id, f.area, f.pred_crop, f.alert_status, dUrgent, mins),
      };
    }
  },

  whatIf: async (fieldId, payload) => {
    try {
      return await tryBackend(`/field/${fieldId}/what-if`, { method: 'POST', body: JSON.stringify(payload) });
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
        baseline: { pred_d_ndmi: detail.pred_d_ndmi, p_stress: detail.p_stress },
        simulated: { pred_d_ndmi: simD, p_stress: simP, days_to_thirst: { curve } },
      };
    }
  },

  calculator: async (payload) => {
    try {
      return await tryBackend('/calculator', { method: 'POST', body: JSON.stringify(payload) });
    } catch {
      return calcComparisonClient(payload);
    }
  },

  customField: async (payload) => {
    try {
      return await tryBackend('/custom-field', { method: 'POST', body: JSON.stringify(payload) });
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
        custom_field: true,
        lat: payload.lat,
        lon: payload.lon,
        pred_d_ndmi: predD,
        alert: { status, level: status === 'urgent' ? 3 : status === 'monitor' ? 2 : 1 },
        days_to_thirst: { days_to_urgent: status === 'urgent' ? 5 : status === 'monitor' ? 10 : null },
        heatwave_overlay: wx,
        irrigation_comparison: comp,
      };
    }
  },

  priorityQueue: async ({ region = 'ALL', status = 'ALL', top = 60 } = {}) => {
    try {
      return await tryBackend(
        `/priority-queue?region=${encodeURIComponent(region)}&status=${encodeURIComponent(status)}&top=${top}`
      );
    } catch {
      const data = await loadStatic('priority_queue.json');
      let items = data.items || [];
      if (region !== 'ALL') items = items.filter((x) => x.area === region);
      if (status === 'harvest') items = items.filter((x) => x.harvest_guarded);
      else if (status !== 'ALL') items = items.filter((x) => x.alert_status === status);
      return { region, total_matching: items.length, items: items.slice(0, top) };
    }
  },

  exportQueueUrl: (region = 'ALL') => `${BASE}/priority-queue/export?region=${encodeURIComponent(region)}`,

  listFeedback: async () => {
    try {
      return await tryBackend('/feedback');
    } catch {
      const items = readLocal('rayy_feedback', []);
      const byRegion = { ZAN: 0, SGZ: 0, MLL: 0 };
      items.forEach((it) => { byRegion[it.area] = (byRegion[it.area] || 0) + 1; });
      const readiness = {};
      Object.entries(byRegion).forEach(([r, cnt]) => {
        readiness[r] = { collected: cnt, target_for_feda: 15, ready: cnt >= 15, progress_pct: Math.min(100, Math.round((cnt / 15) * 100)) };
      });
      return { total_feedback: items.length, by_region: readiness, recent: items.slice(-15).reverse() };
    }
  },

  submitFeedback: async (payload) => {
    try {
      return await tryBackend('/feedback', { method: 'POST', body: JSON.stringify(payload) });
    } catch {
      const items = readLocal('rayy_feedback', []);
      const entry = { id: items.length + 1, timestamp: new Date().toISOString(), ...payload };
      items.push(entry);
      writeLocal('rayy_feedback', items);
      return { saved: entry };
    }
  },

  listSubscriptions: async () => {
    try {
      return await tryBackend('/alerts/subscriptions');
    } catch {
      const subs = readLocal('rayy_subs', []);
      return { count: subs.length, subscriptions: subs.slice().reverse() };
    }
  },

  subscribeAlert: async (payload) => {
    try {
      return await tryBackend('/alerts/subscribe', { method: 'POST', body: JSON.stringify(payload) });
    } catch {
      const subs = readLocal('rayy_subs', []);
      const entry = { id: subs.length + 1, created_at: new Date().toISOString(), ...payload, active: true };
      subs.push(entry);
      writeLocal('rayy_subs', subs);
      return { subscription: entry, total_subscriptions: subs.length };
    }
  },

  dispatchAlert: async (payload) => {
    try {
      return await tryBackend('/alerts/dispatch', { method: 'POST', body: JSON.stringify(payload) });
    } catch {
      const detail = await api.fieldDetail(payload.field_id);
      const mins = detail.irrigation_comparison.methods.flood.minutes_per_event;
      return buildWhatsappClient(payload.field_id, detail.area, detail.stage1_predicted_crop, detail.alert.status, detail.days_to_thirst.days_to_urgent, mins, payload.phone);
    }
  },
};
