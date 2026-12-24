import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Play,
  Pause,
  Layers,
  Crosshair,
  Upload,
  Sparkles,
  Trash2,
  MapPin,
  Droplets,
  AlertTriangle,
  ArrowLeftRight,
  Info,
} from 'lucide-react';
import { api } from '../api';
import { CROPS_AR, formatCrop, REGIONS, STATUS_META, T } from '../i18n';

function computePolygonAreaM2(latlngs) {
  if (!latlngs || latlngs.length < 3) return 0;
  const R = 6378137;
  let area = 0;
  for (let i = 0; i < latlngs.length; i++) {
    const p1 = latlngs[i];
    const p2 = latlngs[(i + 1) % latlngs.length];
    const lat1 = (p1[0] * Math.PI) / 180;
    const lat2 = (p2[0] * Math.PI) / 180;
    const dLon = ((p2[1] - p1[1]) * Math.PI) / 180;
    area += dLon * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.max(200, Math.round(Math.abs((area * R * R) / 2)));
}

function buildFieldBoundary(lat, lon, fieldId) {
  const seed = (fieldId * 9301 + 49297) % 233280;
  const r1 = (seed % 100) / 100;
  const r2 = ((seed >> 4) % 100) / 100;
  const r3 = ((seed >> 8) % 100) / 100;

  const halfLenM = 55 + r1 * 40;
  const halfWidM = 38 + r2 * 30;
  const angleRad = ((r3 * 50 - 25) * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const metersPerDegLat = 111320;
  const metersPerDegLon = 111320 * Math.cos((lat * Math.PI) / 180);

  const cornersM = [
    [-halfLenM, -halfWidM],
    [halfLenM, -halfWidM],
    [halfLenM, halfWidM],
    [-halfLenM, halfWidM],
  ];

  return cornersM.map(([dx, dy]) => {
    const rx = dx * cosA - dy * sinA;
    const ry = dx * sinA + dy * cosA;
    return [lat + ry / metersPerDegLat, lon + rx / metersPerDegLon];
  });
}

export default function StressMapView({
  lang,
  mode,
  backendMode,
  region,
  onChangeRegion,
  timelineMonths,
  onSelectField,
  overview,
}) {
  const tr = T[lang];
  const isAr = lang === 'ar';
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const parcelsLayerRef = useRef(null);
  const drawLayerRef = useRef(null);
  const tileLayerRef = useRef(null);
  const lastFittedRegionRef = useRef(null);

  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cropFilter, setCropFilter] = useState('ALL');
  const [basemap, setBasemap] = useState('satellite');

  const sliderSteps = useMemo(() => [...(timelineMonths || []), 'latest'], [timelineMonths]);
  const [stepIdx, setStepIdx] = useState(sliderSteps.length - 1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setStepIdx(sliderSteps.length - 1);
  }, [sliderSteps.length]);

  const activeMonth = sliderSteps[stepIdx] || 'latest';
  const isDatasetRegion = Boolean(REGIONS[region]?.hasDataset);

  const [drawMode, setDrawMode] = useState(!isDatasetRegion);
  const [drawnPoints, setDrawnPoints] = useState([]);
  const [customCrop, setCustomCrop] = useState('wheat');
  const [customPump, setCustomPump] = useState(4);
  const [customMethod, setCustomMethod] = useState('flood');
  const [customAreaFeddan, setCustomAreaFeddan] = useState(0);
  const [customResult, setCustomResult] = useState(null);
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState('');

  useEffect(() => {
    setDrawMode(!REGIONS[region]?.hasDataset);
    setDrawnPoints([]);
    setCustomAreaFeddan(0);
    setCustomResult(null);
    setCustomError('');
  }, [region]);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const cfg = REGIONS[region] || REGIONS.ZAN;
    const map = L.map(mapElRef.current, {
      center: cfg.center,
      zoom: cfg.zoom || 13,
      minZoom: 6,
      maxZoom: 18,
      zoomControl: true,
    });
    mapRef.current = map;
    parcelsLayerRef.current = L.layerGroup().addTo(map);
    drawLayerRef.current = L.layerGroup().addTo(map);
    setTimeout(() => map.invalidateSize(), 200);
    return () => {
      map.remove();
      mapRef.current = null;
      lastFittedRegionRef.current = null;
    };
  }, []);

  // Update basemap tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    const url =
      basemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution = basemap === 'satellite' ? 'Esri World Imagery' : '© OpenStreetMap';
    tileLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 18 }).addTo(map);
  }, [basemap]);

  // Fetch parcels or fly to Beta governorate
  useEffect(() => {
    if (!region) return;
    if (!REGIONS[region]?.hasDataset) {
      setFields([]);
      setLoading(false);
      const cfg = REGIONS[region];
      if (cfg && mapRef.current) {
        mapRef.current.invalidateSize();
        mapRef.current.flyTo(cfg.center, cfg.zoom || 13, { duration: 0.6 });
      }
      return;
    }
    let alive = true;
    setLoading(true);
    api
      .mapFields({ region, month: activeMonth, crop: cropFilter, status: statusFilter })
      .then((data) => alive && setFields(data.fields || []))
      .catch(console.error)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [region, activeMonth, cropFilter, statusFilter]);

  // Time slider animation
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % sliderSteps.length);
    }, 1400);
    return () => clearInterval(id);
  }, [playing, sliderSteps.length]);

  // Render field polygons & fit bounds cleanly on both desktop and mobile
  useEffect(() => {
    const map = mapRef.current;
    const layer = parcelsLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    if (fields.length === 0) return;

    const allLatLngs = [];

    fields.forEach((f) => {
      const key = f.harvest_guarded ? 'harvest' : f.alert_status;
      const meta = STATUS_META[key] || STATUS_META.wait;
      const boundary = buildFieldBoundary(f.lat, f.lon, f.location_id);
      allLatLngs.push([f.lat, f.lon]);

      const polygon = L.polygon(boundary, {
        color: meta.color,
        weight: f.alert_level === 3 && !f.harvest_guarded ? 2.2 : 1.6,
        opacity: 0.95,
        fillColor: meta.color,
        fillOpacity: 0.36,
      });

      const cropLabel = formatCrop(f.pred_crop, lang);
      const statusLabel = isAr ? meta.ar : meta.en;

      polygon.bindTooltip(
        `<div style="font-family:IBM Plex Sans Arabic,Inter,sans-serif;font-size:12px;line-height:1.5">
          <strong>${isAr ? 'حقل' : 'Field'} #${f.location_id}</strong> · ${cropLabel}<br/>
          <span style="color:${meta.color};font-weight:700">${statusLabel}</span><br/>
          NDMI: <b dir="ltr">${f.ndmi_t}</b> | ΔNDMI: <b dir="ltr">${f.pred_d_ndmi}</b>
        </div>`,
        { sticky: true }
      );

      polygon.on('mouseover', () => {
        polygon.setStyle({ weight: 3, fillOpacity: 0.6, color: '#ffffff' });
      });
      polygon.on('mouseout', () => {
        polygon.setStyle({
          weight: f.alert_level === 3 && !f.harvest_guarded ? 2.2 : 1.6,
          fillOpacity: 0.36,
          color: meta.color,
        });
      });
      polygon.on('click', (e) => {
        if (drawMode) {
          const pt = [Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))];
          setDrawnPoints((prev) => {
            const next = [...prev, pt];
            if (next.length >= 3) {
              setCustomAreaFeddan(Number((computePolygonAreaM2(next) / 4200).toFixed(2)));
            }
            return next;
          });
          L.DomEvent.stopPropagation(e);
        } else {
          onSelectField(f.location_id);
        }
      });

      polygon.addTo(layer);
    });

    if (lastFittedRegionRef.current !== region && allLatLngs.length > 0) {
      map.invalidateSize();
      const bounds = L.latLngBounds(allLatLngs);
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 });
      lastFittedRegionRef.current = region;
    }
  }, [fields, region, isAr, lang, drawMode, onSelectField]);

  // Handle map clicks in Draw Mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handler = (e) => {
      if (!drawMode) return;
      const pt = [Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))];
      setDrawnPoints((prev) => {
        const next = [...prev, pt];
        if (next.length >= 3) {
          setCustomAreaFeddan(Number((computePolygonAreaM2(next) / 4200).toFixed(2)));
        }
        return next;
      });
      setCustomError('');
    };
    map.on('click', handler);
    return () => map.off('click', handler);
  }, [drawMode]);

  // Render user-drawn polygon
  useEffect(() => {
    const layer = drawLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (drawnPoints.length === 0) return;

    drawnPoints.forEach((pt) => {
      L.circleMarker(pt, {
        radius: 6,
        fillColor: '#2EB6F7',
        color: '#0B1528',
        weight: 2,
        fillOpacity: 1,
      }).addTo(layer);
    });
    if (drawnPoints.length >= 3) {
      L.polygon(drawnPoints, {
        color: '#2EB6F7',
        fillColor: '#00A669',
        fillOpacity: 0.35,
        weight: 2.5,
      }).addTo(layer);
    } else if (drawnPoints.length === 2) {
      L.polyline(drawnPoints, { color: '#2EB6F7', weight: 2.5, dashArray: '5,5' }).addTo(layer);
    }
  }, [drawnPoints]);

  // Require a valid polygon (min 3 points) before running custom-field forecast
  const handleAnalyzeCustom = async () => {
    setCustomError('');
    if (drawnPoints.length < 3) {
      setCustomError(
        isAr
          ? 'يرجى رسم مضلع صالح لأرضك أولاً (اضغط 3 نقاط على الأقل على الخريطة أو ارفع ملف GeoJSON).'
          : 'Please draw a valid field polygon first (click at least 3 points on the map or upload a GeoJSON polygon).'
      );
      return;
    }

    const avgLat = drawnPoints.reduce((s, p) => s + p[0], 0) / drawnPoints.length;
    const avgLon = drawnPoints.reduce((s, p) => s + p[1], 0) / drawnPoints.length;
    const polyM2 = computePolygonAreaM2(drawnPoints);
    const areaM2 = customAreaFeddan > 0 ? Math.min(450000000, Math.max(100, customAreaFeddan * 4200)) : polyM2;

    setCustomLoading(true);
    try {
      const res = await api.customField({
        lat: avgLat,
        lon: avgLon,
        area_m2: areaM2,
        crop: customCrop,
        pump_inch: Number(customPump),
        method: customMethod,
      });
      setCustomResult(res);
    } catch (e) {
      console.error(e);
      setCustomError(
        isAr
          ? 'تعذر التحليل — تأكد أن المضلع داخل مصر وجرب مرة أخرى.'
          : 'Analysis failed — ensure the polygon is inside Egypt and try again.'
      );
    } finally {
      setCustomLoading(false);
    }
  };

  const handleGeoJsonUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const gj = JSON.parse(reader.result);
        const feat = gj.features ? gj.features[0] : gj;
        const geom = feat.geometry || feat;
        if (geom.type === 'Polygon') {
          const pts = geom.coordinates[0].map(([lon, lat]) => [lat, lon]);
          setDrawnPoints(pts);
          setCustomAreaFeddan(Number((computePolygonAreaM2(pts) / 4200).toFixed(2)));
          setCustomError('');
          mapRef.current?.flyTo(pts[0], 15);
        } else {
          setCustomError(isAr ? 'يرجى رفع ملف GeoJSON من نوع Polygon (3 نقاط على الأقل).' : 'Please upload a GeoJSON Polygon (at least 3 points).');
        }
      } catch {
        setCustomError(isAr ? 'ملف GeoJSON غير صالح.' : 'Invalid GeoJSON file.');
      }
    };
    reader.readAsText(file);
  };

  const weather = overview?.regional_weather;
  const latestDateLabel = fields[0]?.date_t ? fields[0].date_t : '2024-09';

  return (
    <div className="space-y-4">
      {/* Beta Governorate Empty-State Explanation */}
      {!isDatasetRegion && (
        <div
          className="rounded-2xl px-4 py-3 border flex items-start gap-2.5 text-xs sm:text-sm"
          style={{ borderColor: 'rgba(6, 147, 201, 0.35)', background: 'var(--bg-elevated)' }}
        >
          <Info size={18} className="text-[#0693C9] shrink-0 mt-0.5" />
          <div>
            <strong>{isAr ? 'وضع رسم الأرض التجريبي:' : 'Draw-Your-Field Beta:'}</strong>{' '}
            {isAr
              ? `لا توجد حقول مرصودة مسبقاً في ${REGIONS[region]?.ar}. اضغط 3 نقاط على الأقل على الخريطة لرسم حدود أرضك وتشغيل التقدير.`
              : `No pre-mapped parcels exist in ${REGIONS[region]?.en} yet. Click at least 3 points on the map to outline your field and run an estimate.`}
          </div>
        </div>
      )}

      {weather?.heatwave_alert && (
        <div
          className="rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border"
          style={{ borderColor: '#D97706', background: 'var(--status-monitor-bg)' }}
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <AlertTriangle size={18} className="text-amber-600 shrink-0" />
            <span>{isAr ? weather.message_ar : weather.message_en}</span>
          </div>
          <span className="text-xs font-mono opacity-75">
            {weather.source === 'open-meteo-live' ? 'Open-Meteo 7d' : 'Fallback Climatology'}
          </span>
        </div>
      )}

      {/* Clean Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {onChangeRegion && (
            <button
              type="button"
              onClick={onChangeRegion}
              className="text-xs font-semibold px-3.5 py-2 rounded-xl rayy-card flex items-center gap-1.5 hover:border-[#0693C9]"
            >
              <ArrowLeftRight size={14} />
              {isAr ? 'تغيير المنطقة' : 'Switch Region'}
            </button>
          )}

          {isDatasetRegion && (
            <>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={tr.filterStatus}
                className="text-xs font-semibold px-3.5 py-2 rounded-xl rayy-card outline-none"
              >
                <option value="ALL">{tr.filterStatus}: {tr.all}</option>
                <option value="urgent">{isAr ? STATUS_META.urgent.ar : STATUS_META.urgent.en}</option>
                <option value="monitor">{isAr ? STATUS_META.monitor.ar : STATUS_META.monitor.en}</option>
                <option value="wait">{isAr ? STATUS_META.wait.ar : STATUS_META.wait.en}</option>
                <option value="harvest">{isAr ? STATUS_META.harvest.ar : STATUS_META.harvest.en}</option>
              </select>

              <select
                value={cropFilter}
                onChange={(e) => setCropFilter(e.target.value)}
                aria-label={tr.filterCrop}
                className="text-xs font-semibold px-3.5 py-2 rounded-xl rayy-card outline-none"
              >
                <option value="ALL">{tr.filterCrop}: {tr.all}</option>
                {Object.keys(CROPS_AR).map((c) => (
                  <option key={c} value={c}>
                    {formatCrop(c, lang)}
                  </option>
                ))}
              </select>
            </>
          )}

          <button
            type="button"
            onClick={() => setBasemap((b) => (b === 'satellite' ? 'street' : 'satellite'))}
            className="text-xs font-semibold px-3.5 py-2 rounded-xl rayy-card flex items-center gap-1.5 hover:opacity-85"
          >
            <Layers size={14} />
            {basemap === 'satellite'
              ? isAr ? 'خريطة شوارع' : 'Street Map'
              : isAr ? 'أقمار صناعية' : 'Satellite'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          {isDatasetRegion && (
            <span className="text-xs font-mono opacity-70">
              {loading ? '...' : `${fields.length} ${isAr ? 'حقل (2024)' : 'parcels (2024)'}`}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setDrawMode((d) => !d);
              setCustomResult(null);
              setCustomError('');
            }}
            className={`text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 font-bold ${
              drawMode ? 'bg-sky-500 text-white' : 'rayy-btn-primary'
            }`}
          >
            <Crosshair size={14} />
            {drawMode ? tr.exitDraw : tr.drawMode}
          </button>
        </div>
      </div>

      {/* Map Canvas + Optional Draw Panel */}
      <div className={`grid gap-5 ${drawMode ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
        <div className={`${drawMode ? 'lg:col-span-2' : ''} rayy-card overflow-hidden relative`}>
          <div
            ref={mapElRef}
            style={{
              height: mode === 'farmer' ? '480px' : '560px',
              width: '100%',
              cursor: drawMode ? 'crosshair' : 'grab',
            }}
          />

          <div className="p-3.5 border-t flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              {Object.entries(STATUS_META).map(([k, m]) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span
                    className="inline-block w-3.5 h-2.5 rounded-sm border"
                    style={{ backgroundColor: `${m.color}55`, borderColor: m.color }}
                  />
                  {isAr ? m.ar : m.en}
                </span>
              ))}
            </div>

            {isDatasetRegion && (
              <div className="flex items-center gap-2.5 flex-1 max-w-sm">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="p-1.5 rounded-lg rayy-elevated"
                  aria-label={playing ? 'Pause timeline' : 'Play timeline'}
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, sliderSteps.length - 1)}
                  value={stepIdx}
                  onChange={(e) => setStepIdx(Number(e.target.value))}
                  aria-label={tr.timeSlider}
                  className="flex-1 accent-[#00A669]"
                />
                <span className="text-xs font-mono font-bold min-w-[92px] text-center px-2 py-0.5 rounded-lg rayy-elevated">
                  {activeMonth === 'latest' ? latestDateLabel : activeMonth}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Draw Your Own Field Panel */}
        {drawMode && (
          <div className="rayy-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <MapPin size={18} className="text-[#0693C9]" />
                {isAr ? 'ارسم حدود أرضك' : 'Draw Your Field Polygon'}
              </h3>
              {drawnPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawnPoints([]);
                    setCustomAreaFeddan(0);
                    setCustomResult(null);
                    setCustomError('');
                  }}
                  className="text-xs text-red-500 flex items-center gap-1"
                >
                  <Trash2 size={13} />
                  {isAr ? 'مسح' : 'Clear'}
                </button>
              )}
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {isAr
                ? 'اضغط على 3 نقاط على الأقل على الخريطة لتحديد حدود أرضك (Polygon) أو ارفع ملف GeoJSON، ثم شغّل التحليل.'
                : 'Click at least 3 points on the map to outline your field polygon (or upload GeoJSON), then run the forecast.'}
            </p>

            <div className="flex items-center justify-between">
              <label className="text-xs px-3 py-1.5 rounded-xl rayy-elevated cursor-pointer flex items-center gap-1.5 font-semibold">
                <Upload size={13} />
                {isAr ? 'رفع GeoJSON' : 'Upload GeoJSON'}
                <input type="file" accept=".geojson,.json" onChange={handleGeoJsonUpload} className="hidden" />
              </label>
              <span className={`text-xs font-mono font-bold ${drawnPoints.length >= 3 ? 'text-[#00A669]' : 'text-amber-600'}`}>
                {drawnPoints.length} / 3+ {isAr ? 'نقاط' : 'pts'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs opacity-65 block mb-1">{isAr ? 'المحصول' : 'Crop'}</label>
                <select
                  value={customCrop}
                  onChange={(e) => setCustomCrop(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl rayy-elevated text-xs font-semibold"
                >
                  {Object.keys(CROPS_AR).map((c) => (
                    <option key={c} value={c}>
                      {formatCrop(c, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs opacity-65 block mb-1">{isAr ? 'المساحة المرسومة (فدان)' : 'Drawn Area (Feddan)'}</label>
                <input
                  type="number"
                  step="0.25"
                  min="0.1"
                  value={customAreaFeddan || ''}
                  placeholder="—"
                  onChange={(e) => setCustomAreaFeddan(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl rayy-elevated text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-xs opacity-65 block mb-1">{isAr ? 'مقاس الطلمبة' : 'Pump Size'}</label>
                <select
                  value={customPump}
                  onChange={(e) => setCustomPump(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl rayy-elevated text-xs font-semibold"
                >
                  <option value={3}>3"</option>
                  <option value={4}>4"</option>
                  <option value={5}>5"</option>
                </select>
              </div>
              <div>
                <label className="text-xs opacity-65 block mb-1">{isAr ? 'نظام الري' : 'Method'}</label>
                <select
                  value={customMethod}
                  onChange={(e) => setCustomMethod(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl rayy-elevated text-xs font-semibold"
                >
                  <option value="flood">{isAr ? 'غمر' : 'Flood'}</option>
                  <option value="sprinkler">{isAr ? 'رش' : 'Sprinkler'}</option>
                  <option value="drip">{isAr ? 'تنقيط' : 'Drip'}</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={customLoading}
              onClick={handleAnalyzeCustom}
              className="w-full py-2.5 rayy-btn-primary text-xs flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Sparkles size={15} />
              {customLoading
                ? isAr ? 'جاري التحليل...' : 'Analyzing...'
                : backendMode === 'live'
                ? isAr ? 'تشغيل توقع النموذج للمضلع المرسوم' : 'Run Model Forecast for Polygon'
                : isAr ? 'حساب التقدير المحلي للمضلع المرسوم' : 'Run Local Estimate for Polygon'}
            </button>

            {customError && (
              <div className="p-2.5 rounded-xl text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] border border-red-200">
                {customError}
              </div>
            )}

            {customResult && (
              <div className="rayy-elevated p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">
                    {isAr
                      ? STATUS_META[customResult.alert.status]?.ar
                      : STATUS_META[customResult.alert.status]?.en}
                  </span>
                  <span dir="ltr" className="font-mono font-bold">ΔNDMI: {customResult.pred_d_ndmi}</span>
                </div>
                <div className="text-[11px] font-mono opacity-75">
                  {customResult._source === 'backend-live'
                    ? isAr ? 'المصدر: نموذج Rayy AI (خادم FastAPI) + طقس Open-Meteo' : 'Source: Rayy AI FastAPI Ensemble + Open-Meteo'
                    : isAr ? 'المصدر: تقدير محلي في المتصفح (بيانات 2024 + طقس Open-Meteo)' : 'Source: Local browser estimate (2024 anchor + Open-Meteo)'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-card)' }}>
                    <div className="opacity-65">{tr.daysLeft}</div>
                    <div className="font-bold font-mono text-base mt-0.5">
                      {customResult.days_to_thirst.days_to_urgent === 0
                        ? tr.now
                        : customResult.days_to_thirst.days_to_urgent
                        ? `${customResult.days_to_thirst.days_to_urgent} ${tr.days}`
                        : isAr ? 'آمن' : 'Safe'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-card)' }}>
                    <div className="opacity-65 flex items-center gap-1">
                      <Droplets size={11} /> {tr.pumpTime}
                    </div>
                    <div className="font-bold font-mono text-base mt-0.5 text-[#0277BD]">
                      {customResult.irrigation_comparison.methods[customMethod].minutes_per_event}{' '}
                      {tr.minutes}
                    </div>
                  </div>
                </div>
                <div className="opacity-75 leading-relaxed">
                  {isAr ? customResult.heatwave_overlay.message_ar : customResult.heatwave_overlay.message_en}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
