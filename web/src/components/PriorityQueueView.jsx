import React, { useEffect, useMemo, useState } from 'react';
import { Download, Search, MessageCircle, ExternalLink, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../api';
import { formatCrop, STATUS_META, T } from '../i18n';

const PAGE_SIZE = 25;

export default function PriorityQueueView({ lang, region, onSelectField }) {
  const tr = T[lang];
  const isAr = lang === 'ar';
  const [items, setItems] = useState([]);
  const [totalMatching, setTotalMatching] = useState(0);
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('priority'); // 'priority' | 'ndmi' | 'd_ndmi' | 'p_stress' | 'id'
  const [sortDir, setSortDir] = useState('asc');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setPage(1);
    api
      .priorityQueue({ region, status, top: 2000 })
      .then((res) => {
        if (!alive) return;
        setItems(res.items || []);
        setTotalMatching(res.total_matching ?? (res.items || []).length);
      })
      .catch(console.error)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [region, status]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? items
      : items.filter((it) => {
          const cropLabel = formatCrop(it.pred_crop, lang).toLowerCase();
          return (
            String(it.location_id).includes(q) ||
            String(it.pred_crop).toLowerCase().includes(q) ||
            cropLabel.includes(q) ||
            String(it.area).toLowerCase().includes(q)
          );
        });

    const sorted = [...list];
    if (sortBy === 'priority') {
      sorted.sort((a, b) => {
        if (b.alert_level !== a.alert_level) return b.alert_level - a.alert_level;
        if (Boolean(a.harvest_guarded) !== Boolean(b.harvest_guarded)) return a.harvest_guarded ? 1 : -1;
        if (b.p_stress !== a.p_stress) return b.p_stress - a.p_stress;
        return a.pred_d_ndmi - b.pred_d_ndmi;
      });
    } else if (sortBy === 'ndmi') {
      sorted.sort((a, b) => (sortDir === 'asc' ? a.ndmi_t - b.ndmi_t : b.ndmi_t - a.ndmi_t));
    } else if (sortBy === 'd_ndmi') {
      sorted.sort((a, b) => (sortDir === 'asc' ? a.pred_d_ndmi - b.pred_d_ndmi : b.pred_d_ndmi - a.pred_d_ndmi));
    } else if (sortBy === 'p_stress') {
      sorted.sort((a, b) => (sortDir === 'desc' ? b.p_stress - a.p_stress : a.p_stress - b.p_stress));
    } else if (sortBy === 'id') {
      sorted.sort((a, b) => (sortDir === 'asc' ? a.location_id - b.location_id : b.location_id - a.location_id));
    }
    return sorted;
  }, [items, query, lang, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (col) => {
    setPage(1);
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'p_stress' ? 'desc' : 'asc');
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await api.exportPriorityQueueCsv(region);
    } catch (err) {
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const handleQuickWhatsApp = async (e, fieldId) => {
    e.stopPropagation();
    try {
      const res = await api.dispatchAlert({ field_id: fieldId });
      const url = isAr ? res.whatsapp_url : res.whatsapp_url_en || res.whatsapp_url;
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error(err);
    }
  };

  const urgentCount = items.filter((x) => x.alert_level === 3 && !x.harvest_guarded).length;
  const monitorCount = items.filter((x) => x.alert_level === 2 && !x.harvest_guarded).length;
  const harvestCount = items.filter((x) => x.harvest_guarded).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rayy-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={15} className="absolute top-2.5 start-3 opacity-50" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? 'ابحث برقم الحقل أو المحصول...' : 'Search Field ID or crop...'}
              className="w-full ps-9 pe-3 py-2 rounded-xl rayy-elevated text-sm outline-none"
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label={tr.filterStatus}
            className="text-sm px-3 py-2 rounded-xl rayy-elevated outline-none"
          >
            <option value="ALL">{tr.filterStatus}: {tr.all} ({totalMatching})</option>
            <option value="urgent">{isAr ? STATUS_META.urgent.ar : STATUS_META.urgent.en}</option>
            <option value="monitor">{isAr ? STATUS_META.monitor.ar : STATUS_META.monitor.en}</option>
            <option value="harvest">{isAr ? STATUS_META.harvest.ar : STATUS_META.harvest.en}</option>
            <option value="wait">{isAr ? STATUS_META.wait.ar : STATUS_META.wait.en}</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting}
          className="px-4 py-2 rayy-btn-primary text-sm flex items-center gap-2 disabled:opacity-50"
        >
          <Download size={15} />
          {exporting ? (isAr ? 'جاري التصدير...' : 'Exporting...') : tr.exportCsv}
        </button>
      </div>

      {/* Explicit Count & Breakdown Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
        <div className="flex flex-wrap items-center gap-3 font-medium">
          <span>
            {isAr
              ? `عرض ${filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} من إجمالي ${filtered.length} حقل (بيانات 2024)`
              : `Showing ${filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length} fields (2024 data)`}
          </span>
          <span className="text-[#DC2626] font-mono font-bold">{urgentCount} {isAr ? 'عاجل' : 'Urgent'}</span>
          <span className="text-[#D97706] font-mono font-bold">{monitorCount} {isAr ? 'مراقبة' : 'Monitor'}</span>
          <span className="text-[#7C3AED] font-mono font-bold">{harvestCount} {isAr ? 'حصاد' : 'Harvest Guard'}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg rayy-card disabled:opacity-40"
            aria-label="Previous page"
          >
            {isAr ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
          <span className="font-mono px-2">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg rayy-card disabled:opacity-40"
            aria-label="Next page"
          >
            {isAr ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
          </button>
        </div>
      </div>

      {/* Empty State */}
      {!loading && filtered.length === 0 ? (
        <div className="rayy-card p-10 text-center space-y-2">
          <div className="text-base font-bold">
            {isAr ? 'لا توجد حقول مطابقة لمعايير البحث أو الفلتر' : 'No fields match your current search or filter'}
          </div>
          <p className="text-xs opacity-70">
            {isAr
              ? 'جرّب تغيير فلتر الحالة إلى «الكل» أو مسح نص البحث.'
              : 'Try resetting the status filter to "All" or clearing the search input.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Card Layout (< 768px) — zero clipped negative signs or horizontal overflow */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="rayy-card p-8 text-center text-sm opacity-65">
                {isAr ? 'جاري التحميل...' : 'Loading priority queue...'}
              </div>
            ) : (
              pageItems.map((row, idx) => {
                const skey = row.harvest_guarded ? 'harvest' : row.alert_status;
                const meta = STATUS_META[skey] || STATUS_META.wait;
                const rank = (safePage - 1) * PAGE_SIZE + idx + 1;
                return (
                  <div
                    key={row.location_id}
                    onClick={() => onSelectField(row.location_id)}
                    className="rayy-card p-4 space-y-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono opacity-60">#{rank}</span>
                        <span className="font-mono font-bold text-base">Field #{row.location_id}</span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded rayy-elevated">{row.area}</span>
                      </div>
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white whitespace-nowrap"
                        style={{ backgroundColor: meta.color }}
                      >
                        {isAr ? meta.ar : meta.en}
                      </span>
                    </div>

                    <div className="text-xs opacity-80">
                      {formatCrop(row.pred_crop, lang)} ({Math.round(row.crop_confidence * 100)}%) · {row.date_t}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rayy-elevated p-2">
                        <div className="opacity-65 text-[10px]">NDMI</div>
                        <div dir="ltr" className="font-mono font-bold tabular-nums">{Number(row.ndmi_t).toFixed(3)}</div>
                      </div>
                      <div className="rayy-elevated p-2">
                        <div className="opacity-65 text-[10px]">ΔNDMI</div>
                        <div dir="ltr" className="font-mono font-bold tabular-nums">{Number(row.pred_d_ndmi).toFixed(3)}</div>
                      </div>
                      <div className="rayy-elevated p-2">
                        <div className="opacity-65 text-[10px]">P(Stress)</div>
                        <div dir="ltr" className="font-mono font-bold tabular-nums">{Math.round(row.p_stress * 100)}%</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => handleQuickWhatsApp(e, row.location_id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1"
                        style={{ backgroundColor: '#16A34A' }}
                      >
                        <MessageCircle size={13} />
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectField(row.location_id);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold rayy-elevated"
                      >
                        {isAr ? 'التفاصيل' : 'Inspect'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (>= 768px) with Sortable Headers */}
          <div className="hidden md:block rayy-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead>
                  <tr className="border-b text-xs opacity-75" style={{ borderColor: 'var(--border-subtle)' }}>
                    <th className="p-3 text-start">
                      <button type="button" onClick={() => toggleSort('priority')} className="inline-flex items-center gap-1 font-bold">
                        # <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="p-3 text-start">
                      <button type="button" onClick={() => toggleSort('id')} className="inline-flex items-center gap-1 font-bold">
                        {isAr ? 'الحقل' : 'Field'} <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="p-3 text-start">{isAr ? 'المنطقة' : 'Region'}</th>
                    <th className="p-3 text-start">{isAr ? 'المحصول' : 'Crop'}</th>
                    <th className="p-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="p-3 text-start font-mono">
                      <button type="button" onClick={() => toggleSort('ndmi')} className="inline-flex items-center gap-1 font-bold">
                        NDMI <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="p-3 text-start font-mono">
                      <button type="button" onClick={() => toggleSort('d_ndmi')} className="inline-flex items-center gap-1 font-bold">
                        ΔNDMI <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="p-3 text-start font-mono">
                      <button type="button" onClick={() => toggleSort('p_stress')} className="inline-flex items-center gap-1 font-bold">
                        P(Stress) <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="p-3 text-start">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="p-10 text-center opacity-60">
                        {isAr ? 'جاري التحميل...' : 'Loading priority queue...'}
                      </td>
                    </tr>
                  ) : (
                    pageItems.map((row, idx) => {
                      const skey = row.harvest_guarded ? 'harvest' : row.alert_status;
                      const meta = STATUS_META[skey] || STATUS_META.wait;
                      const rank = (safePage - 1) * PAGE_SIZE + idx + 1;
                      return (
                        <tr
                          key={row.location_id}
                          onClick={() => onSelectField(row.location_id)}
                          className="border-b cursor-pointer hover:bg-sky-500/5 transition-colors"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <td className="p-3 font-mono opacity-60">{rank}</td>
                          <td className="p-3 font-mono font-bold">#{row.location_id}</td>
                          <td className="p-3 font-mono">{row.area}</td>
                          <td className="p-3">
                            {formatCrop(row.pred_crop, lang)}
                            <span className="text-[11px] opacity-60 ms-1 font-mono">
                              ({Math.round(row.crop_confidence * 100)}%)
                            </span>
                          </td>
                          <td className="p-3">
                            <span
                              className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white whitespace-nowrap"
                              style={{ backgroundColor: meta.color }}
                            >
                              {isAr ? meta.ar : meta.en}
                            </span>
                          </td>
                          <td className="p-3 font-mono tabular-nums">
                            <span dir="ltr" className="inline-block">{Number(row.ndmi_t).toFixed(4)}</span>
                          </td>
                          <td className="p-3 font-mono tabular-nums font-semibold">
                            <span dir="ltr" className="inline-block">{Number(row.pred_d_ndmi).toFixed(4)}</span>
                          </td>
                          <td className="p-3 font-mono tabular-nums">{Math.round(row.p_stress * 100)}%</td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => handleQuickWhatsApp(e, row.location_id)}
                                className="p-1.5 rounded-lg text-white"
                                style={{ backgroundColor: '#16A34A' }}
                                title={tr.whatsappSend}
                                aria-label={tr.whatsappSend}
                              >
                                <MessageCircle size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectField(row.location_id);
                                }}
                                className="p-1.5 rounded-lg rayy-elevated"
                                title="Inspect field"
                                aria-label={`Inspect field ${row.location_id}`}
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
        </>
      )}
    </div>
  );
}
