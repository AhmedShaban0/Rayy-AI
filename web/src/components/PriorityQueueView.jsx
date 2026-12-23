import React, { useEffect, useState } from 'react';
import { Download, Search, MessageCircle, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { CROPS_AR, STATUS_META, T } from '../i18n';

export default function PriorityQueueView({ lang, region, onSelectField }) {
  const tr = T[lang];
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .priorityQueue({ region, status, top: 100 })
      .then((res) => alive && setItems(res.items || []))
      .catch(console.error)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [region, status]);

  const filtered = items.filter((it) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      String(it.location_id).includes(q) ||
      String(it.pred_crop).toLowerCase().includes(q) ||
      String(it.area).toLowerCase().includes(q)
    );
  });

  const handleQuickWhatsApp = async (e, fieldId) => {
    e.stopPropagation();
    try {
      const res = await api.dispatchAlert({ field_id: fieldId });
      window.open(res.whatsapp_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rayy-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={15} className="absolute top-2.5 start-3 opacity-50" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث برقم الحقل أو المحصول...' : 'Search by Field ID or crop...'}
              className="w-full ps-9 pe-3 py-1.5 rounded-xl rayy-elevated text-sm outline-none"
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="text-sm px-3 py-1.5 rounded-xl rayy-elevated outline-none"
          >
            <option value="ALL">{tr.filterStatus}: {tr.all}</option>
            <option value="urgent">{lang === 'ar' ? STATUS_META.urgent.ar : STATUS_META.urgent.en}</option>
            <option value="monitor">{lang === 'ar' ? STATUS_META.monitor.ar : STATUS_META.monitor.en}</option>
            <option value="harvest">{lang === 'ar' ? STATUS_META.harvest.ar : STATUS_META.harvest.en}</option>
            <option value="wait">{lang === 'ar' ? STATUS_META.wait.ar : STATUS_META.wait.en}</option>
          </select>
        </div>

        <a
          href={api.exportQueueUrl(region)}
          download
          className="px-4 py-2 rayy-btn-primary text-sm flex items-center gap-2"
        >
          <Download size={15} />
          {tr.exportCsv}
        </a>
      </div>

      <div className="rayy-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead>
              <tr className="border-b text-xs opacity-70" style={{ borderColor: 'var(--border-subtle)' }}>
                <th className="p-3 text-start">#</th>
                <th className="p-3 text-start">{lang === 'ar' ? 'الحقل' : 'Field'}</th>
                <th className="p-3 text-start">{lang === 'ar' ? 'المنطقة' : 'Region'}</th>
                <th className="p-3 text-start">{lang === 'ar' ? 'المحصول' : 'Crop'}</th>
                <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="p-3 text-start font-mono">NDMI</th>
                <th className="p-3 text-start font-mono">ΔNDMI</th>
                <th className="p-3 text-start font-mono">P(Stress)</th>
                <th className="p-3 text-start">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center opacity-60">
                    {lang === 'ar' ? 'جاري التحميل...' : 'Loading priority queue...'}
                  </td>
                </tr>
              ) : (
                filtered.map((row, idx) => {
                  const skey = row.harvest_guarded ? 'harvest' : row.alert_status;
                  const meta = STATUS_META[skey] || STATUS_META.wait;
                  return (
                    <tr
                      key={row.location_id}
                      onClick={() => onSelectField(row.location_id)}
                      className="border-b cursor-pointer hover:bg-sky-500/5 transition-colors"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="p-3 font-mono opacity-60">{idx + 1}</td>
                      <td className="p-3 font-mono font-bold">#{row.location_id}</td>
                      <td className="p-3 font-mono">{row.area}</td>
                      <td className="p-3">
                        {lang === 'ar' ? CROPS_AR[row.pred_crop] || row.pred_crop : row.pred_crop}
                        <span className="text-[11px] opacity-60 ms-1 font-mono">
                          ({Math.round(row.crop_confidence * 100)}%)
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          {lang === 'ar' ? meta.ar : meta.en}
                        </span>
                      </td>
                      <td className="p-3 font-mono tabular-nums">{row.ndmi_t}</td>
                      <td className="p-3 font-mono tabular-nums font-semibold">{row.pred_d_ndmi}</td>
                      <td className="p-3 font-mono tabular-nums">{Math.round(row.p_stress * 100)}%</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => handleQuickWhatsApp(e, row.location_id)}
                            className="p-1.5 rounded-lg text-white"
                            style={{ backgroundColor: '#16A34A' }}
                            title={tr.whatsappSend}
                          >
                            <MessageCircle size={14} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectField(row.location_id);
                            }}
                            className="p-1.5 rounded-lg rayy-elevated"
                            title="Inspect"
                          >
                            <ExternalLink size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
