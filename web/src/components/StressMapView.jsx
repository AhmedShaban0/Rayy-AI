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
} from 'lucide-react';
import { api } from '../api';
import { CROPS_AR, REGIONS, STATUS_META, T } from '../i18n';

function computePolygonAreaM2(latlngs) {
  if (!latlngs || latlngs.length < 3) return 4200;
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

/**
 * Generate a realistic deterministic agricultural parcel boundary (rotated rectangle ~1.2–2.2 feddan)
 * centered around the field's exact Sentinel-2 GPS coordinate (lat, lon).
 */
function buildFieldBoundary(lat, lon, fieldId) {
  // Deterministic pseudo-random parcel dimensions & orientation per field_id
  const seed = (fieldId * 9301 + 49297) % 233280;
  const r1 = (seed % 100) / 100;
  const r2 = ((seed >> 4) % 100) / 100;
  const r3 = ((seed >> 8) % 100) / 100;

  // Typical Egyptian agricultural parcel half-dimensions in meters (~55m–95m x 38m–68m)
  const halfLenM = 55 + r1 * 40;
  const halfWidM = 38 + r2 * 30;
  // Subtle orientation angle aligned with Delta/Nile canal grids (-25° to +25°)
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
  const [customAreaFeddan, setCustomAreaFeddan] = useState(1.0);
  const [customResult, setCustomResult] = useState(null);
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState('');

  // Auto-enable Draw Mode when user picks a Live-Egypt governorate outside the 3 pre-mapped datasets
  useEffect(() => {
    setDrawMode(!REGIONS[region]?.hasDataset);
    setDrawnPoints([]);
    setCustomResult(null);
    setCustomError('');
  }, [region]);

  // Initialize Leaflet map scoped to the selected region (free pan across Egypt)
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

  // Fetch pre-mapped parcels for dataset regions, or fly straight to Live Egypt governorate
  useEffect(() => {
    if (!region) return;
    if (!REGIONS[region]?.hasDataset) {
      setFields([]);
      setLoading(false);
      const cfg = REGIONS[region];
      if (cfg && mapRef.current) {
        mapRef.current.flyTo(cfg.center, cfg.zoom || 13, { duration: 0.7 });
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

  // Render Field Boundary Polygons & lock map bounds to the selected region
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

      const cropLabel = isAr ? CROPS_AR[f.pred_crop] || f.pred_crop : f.pred_crop;
      const statusLabel = isAr ? meta.ar : meta.en;

      polygon.bindTooltip(
        `<div style="font-family:Cairo,Inter,sans-serif;font-size:12px;line-height:1.5">
          <strong>${isAr ? 'حقل' : 'Field'} #${f.location_id}</strong> · ${cropLabel}<br/>
          <span style="color:${meta.color};font-weight:700">${statusLabel}</span><br/>
          NDMI: <b>${f.ndmi_t}</b> | ΔNDMI: <b>${f.pred_d_ndmi}</b>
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
          // In Draw Mode, let the click create a drawn point at this location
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

    // Fit view to the chosen dataset region without locking users from panning to neighboring villages
    if (lastFittedRegionRef.current !== region && allLatLngs.length > 0) {
      const bounds = L.latLngBounds(allLatLngs);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      lastFittedRegionRef.current = region;
    }
  }, [fields, region, isAr, drawMode, onSelectField]);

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

  const handleAnalyzeCustom = async () => {
    setCustomError('');
    // If user hasn't clicked a point yet, fall back to the current region center so the button always works
    let pts = drawnPoints;
    if (pts.length === 0) {
      const cfg = REGIONS[region] || REGIONS.ZAN;
      pts = [cfg.center];
      setDrawnPoints(pts);
    }
    const avgLat = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const avgLon = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const safeFeddan = Math.max(0.1, Number(customAreaFeddan) || 1.0);
    const areaM2 = Math.min(450000000, Math.max(100, safeFeddan * 4200));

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
          ? 'تعذر التحليل — تأكد من اختيار نقطة داخل مصر وجرب مرة أخرى.'
          : 'Analysis failed — please ensure the pin is inside Egypt and try again.'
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
          mapRef.current?.flyTo(pts[0], 15);
        } else if (geom.type === 'Point') {
          const pt = [geom.coordinates[1], geom.coordinates[0]];
          setDrawnPoints([pt]);
          mapRef.current?.flyTo(pt, 15);
        }
      } catch {
        alert(isAr ? 'ملف GeoJSON غير صالح' : 'Invalid GeoJSON file');
      }
    };
    reader.readAsText(file);
  };

  const weather = overview?.regional_weather;

  return (
    <div className="space-y-4">
      {weather?.heatwave_alert && (
        <div
          className="rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border"
          style={{ borderColor: '#D97706', background: 'var(--status-monitor-bg)' }}
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <AlertTriangle size={18} className="text-amber-600 shrink-0" />
            <span>{isAr ? weather.message_ar : weather.message_en}</span>
          </div>
          <span className="text-xs font-mono opacity-75">Open-Meteo 7d</span>
        </div>
      )}

      {/* Clean Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {onChangeRegion && (
            <button
              onClick={onChangeRegion}
              className="text-xs font-semibold px-3.5 py-2 rounded-xl rayy-card flex items-center gap-1.5 hover:border-[#0693C9]"
            >
              <ArrowLeftRight size={14} />
              {isAr ? 'تغيير المنطقة' : 'Switch Region'}
            </button>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
            className="text-xs font-semibold px-3.5 py-2 rounded-xl rayy-card outline-none"
          >
            <option value="ALL">{tr.filterCrop}: {tr.all}</option>
            {Object.keys(CROPS_AR).map((c) => (
              <option key={c} value={c}>
                {isAr ? CROPS_AR[c] : c}
              </option>
            ))}
          </select>

          <button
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
          <span className="text-xs font-mono opacity-65">
            {loading ? '...' : `${fields.length} ${isAr ? 'حقل بحدوده' : 'parcels'}`}
          </span>
          <button
            onClick={() => {
              setDrawMode((d) => !d);
              setCustomResult(null);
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
              height: mode === 'farmer' ? '540px' : '600px',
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

            <div className="flex items-center gap-2.5 flex-1 max-w-sm">
              <button
                onClick={() => setPlaying((p) => !p)}
                className="p-1.5 rounded-lg rayy-elevated"
                title="Play / Pause Time Slider"
              >
                {playing ? <Pause size={13} /> : <Play size={13} />}
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(0, sliderSteps.length - 1)}
                value={stepIdx}
                onChange={(e) => setStepIdx(Number(e.target.value))}
                className="flex-1 accent-[#00A669]"
              />
              <span className="text-xs font-mono font-bold min-w-[72px] text-center px-2 py-0.5 rounded-lg rayy-elevated">
                {activeMonth === 'latest' ? (isAr ? 'الأحدث' : 'Latest') : activeMonth}
              </span>
            </div>
          </div>
        </div>

        {/* Draw Your Own Field Panel */}
        {drawMode && (
          <div className="rayy-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <MapPin size={18} className="text-[#0693C9]" />
                {isAr ? 'ارسم أرضك وحللها لايف' : 'Draw / Pin Your Field'}
              </h3>
              {drawnPoints.length > 0 && (
                <button
                  onClick={() => {
                    setDrawnPoints([]);
                    setCustomResult(null);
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
                ? 'اضغط على الخريطة لتحديد نقطة أو ارسم 3 نقاط لتكوين حدود أرضك، أو ارفع ملف GeoJSON.'
                : 'Click on the map to drop a pin or click 3+ points to outline your field, or upload GeoJSON.'}
            </p>

            <div className="flex items-center justify-between">
              <label className="text-xs px-3 py-1.5 rounded-xl rayy-elevated cursor-pointer flex items-center gap-1.5 font-semibold">
                <Upload size={13} />
                {isAr ? 'رفع GeoJSON' : 'Upload GeoJSON'}
                <input type="file" accept=".geojson,.json" onChange={handleGeoJsonUpload} className="hidden" />
              </label>
              <span className="text-xs font-mono opacity-65">
                {drawnPoints.length} {isAr ? 'نقطة' : 'pts'}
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
                      {isAr ? CROPS_AR[c] : c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs opacity-65 block mb-1">{isAr ? 'المساحة (فدان)' : 'Area (Feddan)'}</label>
                <input
                  type="number"
                  step="0.25"
                  min="0.1"
                  value={customAreaFeddan}
                  onChange={(e) => setCustomAreaFeddan(Number(e.target.value))}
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
              disabled={customLoading}
              onClick={handleAnalyzeCustom}
              className="w-full py-2.5 rayy-btn-primary text-xs flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Sparkles size={15} />
              {customLoading
                ? isAr ? 'جاري التحليل...' : 'Analyzing...'
                : isAr ? 'تحليل الأرض بالأقمار الصناعية' : 'Run Satellite Forecast'}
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
                  <span className="font-mono font-bold">ΔNDMI: {customResult.pred_d_ndmi}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-card)' }}>
                    <div className="opacity-65">{tr.daysLeft}</div>
                    <div className="font-bold font-mono text-base mt-0.5">
                      {customResult.days_to_thirst.days_to_urgent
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
