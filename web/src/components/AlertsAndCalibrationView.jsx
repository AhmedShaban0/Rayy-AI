import React, { useEffect, useState } from 'react';
import { Bell, MessageCircle, Cpu, CheckCircle2, Send, Trash2, Info, AlertCircle } from 'lucide-react';
import { api, normalizeEgyptianPhone } from '../api';
import { formatCrop, REGIONS } from '../i18n';

export default function AlertsAndCalibrationView({ lang, mode = 'pro' }) {
  const isAr = lang === 'ar';
  const [subs, setSubs] = useState([]);
  const [subsStorage, setSubsStorage] = useState('local-device');
  const [feedback, setFeedback] = useState(null);

  const [fieldId, setFieldId] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [phone, setPhone] = useState('');
  const [channel, setChannel] = useState('whatsapp');
  const [threshold, setThreshold] = useState('urgent');
  const [preview, setPreview] = useState(null);
  const [formError, setFormError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const refresh = () => {
    api
      .listSubscriptions()
      .then((r) => {
        setSubs(r.subscriptions || []);
        setSubsStorage(r._storage || 'local-device');
      })
      .catch(console.error);
    api.listFeedback().then(setFeedback).catch(console.error);
  };

  useEffect(() => {
    refresh();
  }, []);

  const handlePreview = async () => {
    setFormError('');
    const fid = Number(fieldId);
    if (!fieldId || !Number.isInteger(fid) || fid < 0) {
      setFormError(isAr ? 'أدخل رقم حقل صحيح أولاً للمعاينة (مثلاً 287).' : 'Enter a valid Field ID first to preview (e.g. 287).');
      return;
    }
    try {
      const res = await api.dispatchAlert({ field_id: fid, phone });
      setPreview(res);
    } catch {
      setFormError(isAr ? 'رقم الحقل غير موجود في بيانات 2024.' : 'Field ID not found in the 2024 dataset.');
    }
  };

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setFormError('');
    setSavedMsg('');

    const fid = Number(fieldId);
    if (!fieldId || !Number.isInteger(fid) || fid < 0) {
      setFormError(isAr ? 'يرجى إدخال رقم حقل صحيح.' : 'Please enter a valid Field ID.');
      return;
    }
    if (farmerName.trim().length < 2) {
      setFormError(isAr ? 'يرجى إدخال الاسم (حرفين على الأقل).' : 'Please enter a contact name (at least 2 characters).');
      return;
    }
    const normPhone = normalizeEgyptianPhone(phone);
    if (!normPhone) {
      setFormError(
        isAr
          ? 'رقم هاتف مصري غير صحيح. الصيغة المطلوبة: 010XXXXXXXX أو +2010XXXXXXXX (11 رقم محلي).'
          : 'Invalid Egyptian mobile number. Expected format: +2010XXXXXXXX or 010XXXXXXXX.'
      );
      return;
    }

    try {
      const res = await api.subscribeAlert({
        field_id: fid,
        farmer_name: farmerName.trim(),
        phone: normPhone,
        channel,
        threshold,
      });
      setSavedMsg(
        res._storage === 'server'
          ? isAr ? 'تم حفظ الاشتراك على الخادم.' : 'Subscription saved on server.'
          : isAr ? 'تم حفظ الاشتراك محلياً على هذا الجهاز فقط (الخادم غير متصل).' : 'Saved locally on this device only (backend unreachable).'
      );
      setFarmerName('');
      setPhone('');
      refresh();
      handlePreview();
    } catch (err) {
      setFormError(err.message || (isAr ? 'تعذر حفظ الاشتراك.' : 'Could not save subscription.'));
    }
  };

  const handleDelete = async (id) => {
    await api.deleteSubscription(id);
    refresh();
  };

  const previewText = preview ? (isAr ? preview.message_ar : preview.message_en || preview.message_ar) : '';
  const previewUrl = preview ? (isAr ? preview.whatsapp_url : preview.whatsapp_url_en || preview.whatsapp_url) : '';

  return (
    <div className={`grid gap-5 ${mode === 'pro' ? 'lg:grid-cols-2' : 'grid-cols-1 max-w-3xl'}`}>
      {/* Farmer Alert Subscriptions */}
      <div className="rayy-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Bell size={19} className="text-[#00A669]" />
            {isAr ? 'تنبيهات المزارعين (واتساب Click-to-Send)' : 'Farmer Alerts (WhatsApp Click-to-Send)'}
          </h2>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full rayy-elevated">
            {subsStorage === 'server'
              ? isAr ? 'محفوظ على الخادم' : 'Server Storage'
              : isAr ? 'محفوظ على هذا الجهاز فقط' : 'Local Device Only'}
          </span>
        </div>

        {/* Honest disclosure banner */}
        <div className="rayy-elevated p-3 text-xs flex items-start gap-2 leading-relaxed opacity-85">
          <Info size={15} className="text-[#0693C9] shrink-0 mt-0.5" />
          <span>
            {isAr
              ? 'إرسال رسائل واتساب يتم يدوياً عبر رابط wa.me (Click-to-Send) — لا يوجد إرسال تلقائي لرسائل SMS أو WhatsApp في هذه النسخة.'
              : 'WhatsApp alerts open via manual wa.me Click-to-Send links. Automated SMS/WhatsApp server delivery is not active in this deployment.'}
          </span>
        </div>

        <form onSubmit={handleSubscribe} className="space-y-3 text-sm" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'رقم الحقل (Field ID) *' : 'Field ID *'}
              </label>
              <input
                type="number"
                value={fieldId}
                onChange={(e) => setFieldId(e.target.value)}
                placeholder={isAr ? 'مثال: 287' : 'e.g. 287'}
                className="w-full px-3 py-2 rounded-xl rayy-elevated font-mono"
              />
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'اسم المزارع / المهندس *' : 'Contact Name *'}
              </label>
              <input
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={isAr ? 'اكتب الاسم هنا...' : 'Enter name...'}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              />
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'رقم موبايل مصري *' : 'Egyptian Mobile Number *'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+2010XXXXXXXX"
                className="w-full px-3 py-2 rounded-xl rayy-elevated font-mono"
              />
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {isAr ? 'قناة التنبيه المفضلة' : 'Preferred Channel'}
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                <option value="whatsapp">WhatsApp (Click-to-Send)</option>
                <option value="telegram">Telegram (Saved preference)</option>
                <option value="sms">SMS (Saved preference)</option>
              </select>
            </div>
          </div>

          {formError && (
            <div className="p-2.5 rounded-xl text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] border border-red-200 flex items-center gap-1.5">
              <AlertCircle size={14} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {savedMsg && (
            <p className="text-xs text-[#00A669] font-semibold">{savedMsg}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="submit" className="px-4 py-2 rayy-btn-primary text-xs flex items-center gap-1.5">
              <Send size={14} />
              {isAr ? 'حفظ الاشتراك' : 'Save Subscription'}
            </button>
            <button
              type="button"
              onClick={handlePreview}
              className="px-4 py-2 rounded-xl rayy-elevated text-xs font-semibold"
            >
              {isAr ? 'معاينة رسالة واتساب' : 'Preview WhatsApp Message'}
            </button>
          </div>
        </form>

        {preview && (
          <div className="rayy-elevated p-4 space-y-2.5">
            <pre className="whitespace-pre-wrap text-xs font-sans leading-relaxed">{previewText}</pre>
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: '#16A34A' }}
            >
              <MessageCircle size={15} />
              {isAr ? 'فتح وإرسال عبر واتساب' : 'Open & Send in WhatsApp'}
            </a>
          </div>
        )}

        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold opacity-70">
            {isAr ? `الاشتراكات المحفوظة (${subs.length})` : `Saved Subscriptions (${subs.length})`}
          </div>
          {subs.length === 0 ? (
            <p className="text-xs opacity-60">
              {isAr ? 'لا توجد اشتراكات محفوظة بعد.' : 'No saved subscriptions yet.'}
            </p>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {subs.map((s) => (
                <div key={s.id} className="rayy-elevated px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="truncate">
                    <b>{s.farmer_name}</b> · #{s.field_id} ({s.channel})
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span dir="ltr" className="font-mono opacity-75">{s.phone}</span>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      className="p-1 rounded-lg text-red-500 hover:bg-red-500/10"
                      title={isAr ? 'إلغاء الاشتراك' : 'Unsubscribe / Delete'}
                      aria-label={isAr ? 'إلغاء الاشتراك' : 'Unsubscribe'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Human-in-the-Loop Few-Shot FEDA Calibration Panel (Engineer Pro Mode only) */}
      {mode === 'pro' && (
        <div className="rayy-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Cpu size={19} className="text-[#7C3AED]" />
              {isAr ? 'معايرة المحاصيل (Few-Shot FEDA)' : 'Human-in-the-Loop Few-Shot FEDA'}
            </h2>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full rayy-elevated">
              {feedback?._storage === 'server'
                ? isAr ? 'محفوظ على الخادم' : 'Server Log'
                : isAr ? 'محفوظ على هذا الجهاز فقط' : 'Local Device Only'}
            </span>
          </div>

          <p className="text-xs opacity-75 leading-relaxed">
            {isAr
              ? 'عندما يصحح المهندس نوع المحصول من شاشة أي حقل، تُجمع العينات هنا لإعادة معايرة نموذج Shift-Aware FEDA.'
              : 'Crop label corrections submitted from any field drawer accumulate here toward the next Shift-Aware Daumé III FEDA calibration batch.'}
          </p>

          {feedback && (
            <>
              <div className="space-y-3">
                {Object.entries(feedback.by_region || {}).map(([reg, info]) => (
                  <div key={reg} className="rayy-elevated p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{isAr ? REGIONS[reg]?.ar || reg : REGIONS[reg]?.en || reg}</span>
                      <span className="font-mono">
                        {info.collected} / {info.target_for_feda} {isAr ? 'عينة' : 'labels'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-card)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, info.progress_pct)}%`,
                          background: info.ready ? '#00A669' : '#7C3AED',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-xs font-bold opacity-70">
                  {isAr ? `أحدث تصحيحات المحاصيل (${feedback.total_feedback})` : `Recent Label Corrections (${feedback.total_feedback})`}
                </div>
                {feedback.recent?.length === 0 ? (
                  <p className="text-xs opacity-60">
                    {isAr
                      ? 'افتح أي حقل من الخريطة لتسجيل أول تصحيح محصول.'
                      : 'Click any field on the map to submit your first crop correction.'}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {feedback.recent.map((fb) => (
                      <div key={fb.id} className="rayy-elevated px-3 py-2 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 size={13} className="text-[#00A669]" />
                          <b>#{fb.field_id}</b> ({fb.area}): {formatCrop(fb.predicted_crop, lang)} →{' '}
                          <b className="text-[#00A669]">{formatCrop(fb.corrected_crop, lang)}</b>
                        </span>
                        <span className="font-mono opacity-60">{String(fb.timestamp).slice(0, 10)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
