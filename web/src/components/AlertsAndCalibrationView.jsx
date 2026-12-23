import React, { useEffect, useState } from 'react';
import { Bell, MessageCircle, Cpu, CheckCircle2, Send } from 'lucide-react';
import { api } from '../api';
import { CROPS_AR, REGIONS } from '../i18n';

export default function AlertsAndCalibrationView({ lang }) {
  const [subs, setSubs] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const [fieldId, setFieldId] = useState(287);
  const [farmerName, setFarmerName] = useState('');
  const [phone, setPhone] = useState('+2010');
  const [channel, setChannel] = useState('whatsapp');
  const [threshold, setThreshold] = useState('urgent');
  const [preview, setPreview] = useState(null);
  const [savedMsg, setSavedMsg] = useState(false);

  const refresh = () => {
    api.listSubscriptions().then((r) => setSubs(r.subscriptions || [])).catch(console.error);
    api.listFeedback().then(setFeedback).catch(console.error);
  };

  useEffect(() => {
    refresh();
  }, []);

  const handlePreview = async () => {
    try {
      const res = await api.dispatchAlert({ field_id: Number(fieldId), phone });
      setPreview(res);
    } catch (e) {
      alert(lang === 'ar' ? 'رقم الحقل غير موجود' : 'Field ID not found');
    }
  };

  const handleSubscribe = async (e) => {
    e.preventDefault();
    await api.subscribeAlert({
      field_id: Number(fieldId),
      farmer_name: farmerName,
      phone,
      channel,
      threshold,
    });
    setSavedMsg(true);
    setFarmerName('');
    refresh();
    handlePreview();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      {/* Farmer Alert Subscriptions (WhatsApp / Telegram / SMS) */}
      <div className="rayy-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Bell size={19} className="text-[#00A669]" />
            {lang === 'ar' ? 'اشتراكات تنبيهات المزارعين (واتساب / تليجرام)' : 'Farmer Alert Channels (WhatsApp / Telegram)'}
          </h2>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full rayy-elevated">
            Webhook Ready
          </span>
        </div>

        <form onSubmit={handleSubscribe} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'رقم الحقل (Field ID)' : 'Field ID'}
              </label>
              <input
                type="number"
                value={fieldId}
                onChange={(e) => setFieldId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl rayy-elevated font-mono"
              />
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'اسم المزارع / المهندس' : 'Farmer / Agronomist Name'}
              </label>
              <input
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={lang === 'ar' ? 'أحمد محمود' : 'Ahmed Mahmoud'}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              />
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'رقم الهاتف (مع كود الدولة)' : 'Phone Number'}
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl rayy-elevated font-mono"
              />
            </div>
            <div>
              <label className="text-xs opacity-70 block mb-1">
                {lang === 'ar' ? 'قناة الإرسال' : 'Channel'}
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl rayy-elevated"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="telegram">Telegram Bot</option>
                <option value="sms">SMS</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className="px-4 py-2 rayy-btn-primary text-xs flex items-center gap-1.5">
              <Send size={14} />
              {lang === 'ar' ? 'تفعيل التنبيه' : 'Activate Alert Subscription'}
            </button>
            <button
              type="button"
              onClick={handlePreview}
              className="px-4 py-2 rounded-xl rayy-elevated text-xs font-semibold"
            >
              {lang === 'ar' ? 'معاينة رسالة واتساب الآن' : 'Preview WhatsApp Message'}
            </button>
          </div>
          {savedMsg && (
            <p className="text-xs text-[#00A669] font-semibold">
              {lang === 'ar' ? 'تم تسجيل الاشتراك بنجاح.' : 'Subscription saved.'}
            </p>
          )}
        </form>

        {preview && (
          <div className="rayy-elevated p-4 space-y-2.5">
            <pre className="whitespace-pre-wrap text-xs font-sans leading-relaxed">{preview.message_ar}</pre>
            <a
              href={preview.whatsapp_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: '#16A34A' }}
            >
              <MessageCircle size={15} />
              {lang === 'ar' ? 'فتح وإرسال عبر واتساب' : 'Open & Send in WhatsApp'}
            </a>
          </div>
        )}

        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold opacity-70">
            {lang === 'ar' ? `الاشتراكات النشطة (${subs.length})` : `Active Subscriptions (${subs.length})`}
          </div>
          {subs.length === 0 ? (
            <p className="text-xs opacity-60">
              {lang === 'ar' ? 'لا توجد اشتراكات مسجلة بعد.' : 'No subscriptions yet.'}
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {subs.map((s) => (
                <div key={s.id} className="rayy-elevated px-3 py-2 flex items-center justify-between text-xs">
                  <span>
                    <b>{s.farmer_name}</b> · #{s.field_id} ({s.channel})
                  </span>
                  <span className="font-mono opacity-75">{s.phone}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Human-in-the-Loop Few-Shot FEDA Calibration Panel */}
      <div className="rayy-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Cpu size={19} className="text-[#7C3AED]" />
            {lang === 'ar' ? 'معايرة المحاصيل الذكية (Few-Shot FEDA)' : 'Human-in-the-Loop Few-Shot FEDA'}
          </h2>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full rayy-elevated">
            Shift-Aware FEDA
          </span>
        </div>

        <p className="text-xs opacity-75 leading-relaxed">
          {lang === 'ar'
            ? 'عندما يصحح المزارع أو المهندس نوع المحصول من شاشة أي حقل، يتم تجميع العينات هنا لإعادة معايرة نموذج تصنيف المحاصيل تلقائياً للمنطقة الجديدة بدقة تتخطى 87%.'
            : 'Crop label corrections submitted by farmers or agronomists accumulate here to trigger regional Shift-Aware Daumé III FEDA recalibration (>87% accuracy with just 15–20% labeled fields).'}
        </p>

        {feedback && (
          <>
            <div className="space-y-3">
              {Object.entries(feedback.by_region || {}).map(([reg, info]) => (
                <div key={reg} className="rayy-elevated p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{lang === 'ar' ? REGIONS[reg]?.ar || reg : REGIONS[reg]?.en || reg}</span>
                    <span className="font-mono">
                      {info.collected} / {info.target_for_feda} {lang === 'ar' ? 'عينة' : 'labels'}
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
                {lang === 'ar' ? `أحدث تصحيحات المزارعين (${feedback.total_feedback})` : `Recent Label Corrections (${feedback.total_feedback})`}
              </div>
              {feedback.recent?.length === 0 ? (
                <p className="text-xs opacity-60">
                  {lang === 'ar'
                    ? 'افتح أي حقل من الخريطة لتسجيل أول تصحيح محصول.'
                    : 'Click any field on the map to submit your first crop correction.'}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {feedback.recent.map((fb) => (
                    <div key={fb.id} className="rayy-elevated px-3 py-2 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[#00A669]" />
                        <b>#{fb.field_id}</b> ({fb.area}): {fb.predicted_crop} →{' '}
                        <b className="text-[#00A669]">
                          {lang === 'ar' ? CROPS_AR[fb.corrected_crop] || fb.corrected_crop : fb.corrected_crop}
                        </b>
                      </span>
                      <span className="font-mono opacity-60">{fb.timestamp.slice(0, 10)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
