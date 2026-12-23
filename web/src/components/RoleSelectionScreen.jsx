import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Globe } from 'lucide-react';
import { AgronomistIconSvg, FarmerIconSvg } from './RoleWatermarks';

/**
 * Rich, Modern Role Selection Screen with brand depth & subtle satellite backdrop.
 */
export default function RoleSelectionScreen({ lang, setLang, theme, onSelectRole }) {
  const isAr = lang === 'ar';
  const isDark = theme === 'dark';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const roles = [
    {
      id: 'farmer',
      accent: '#00A669',
      grad: 'linear-gradient(135deg, #00A669 0%, #008F7A 100%)',
      softBg: isDark ? 'rgba(0, 166, 105, 0.16)' : 'rgba(0, 166, 105, 0.10)',
      title: isAr ? 'مزارع / صاحب أرض' : 'Farmer / Field Owner',
      subtitle: isAr
        ? 'تجربة عملية وسهلة تعطيك قرار الري الصحيح ومدة تشغيل الطلمبة في ثوانٍ.'
        : 'Practical, clear experience giving you exact irrigation timing and pump runtime.',
      bullets: isAr
        ? [
            'قرار فوري واضح: اروي الآن / راقب / انتظر',
            'حاسبة الفدان وتوفير المياه والسولار',
            'تنبيهات واتساب بالعربي وتوقعات الطقس 7 أيام',
          ]
        : [
            'Clear action call: Irrigate / Monitor / Wait',
            'Feddan & Flood-vs-Drip fuel savings calculator',
            'Arabic WhatsApp alerts & 7-day weather',
          ],
      cta: isAr ? 'الدخول كـ مزارع' : 'Continue as Farmer',
      Icon: FarmerIconSvg,
    },
    {
      id: 'pro',
      accent: '#0277BD',
      grad: 'linear-gradient(135deg, #0693C9 0%, #0277BD 100%)',
      softBg: isDark ? 'rgba(6, 147, 201, 0.16)' : 'rgba(2, 119, 189, 0.10)',
      title: isAr ? 'مهندس زراعي / باحث' : 'Agronomist / Engineer',
      subtitle: isAr
        ? 'بيئة تحليلية متكاملة لمراقبة حدود الحقول والتنبؤ بالإجهاد المائي بالذكاء الاصطناعي.'
        : 'Complete geospatial & ML analytics workspace for regional parcel monitoring.',
      bullets: isAr
        ? [
            'منحنيات الأيام حتى العطش + نطاق ثقة Conformal 90%',
            'محاكي «ماذا لو؟» + أسباب TreeSHAP + تصدير Excel',
            'مقارنة الجيران، سجل الريات التلقائي، ومعايرة FEDA',
          ]
        : [
            'Days-to-Thirst curves + 90% Conformal bands',
            'What-If simulator + TreeSHAP + Excel export',
            'Peer benchmarking, irrigation history & FEDA',
          ],
      cta: isAr ? 'الدخول كـ مهندس زراعي' : 'Continue as Agronomist',
      Icon: AgronomistIconSvg,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] overflow-y-auto flex flex-col justify-between p-6 sm:p-8"
      style={{
        backgroundColor: 'var(--bg-app)',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 18% 18%, rgba(0, 166, 105, 0.14), transparent 42%), radial-gradient(circle at 82% 82%, rgba(6, 147, 201, 0.16), transparent 44%)'
          : 'radial-gradient(circle at 18% 18%, rgba(0, 166, 105, 0.09), transparent 42%), radial-gradient(circle at 82% 82%, rgba(6, 147, 201, 0.11), transparent 44%)',
      }}
    >
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <img
          src={isDark ? '/logo/rayy_ai_logo_white.svg' : '/logo/rayy_ai_logo_dark.svg'}
          alt="Rayy AI"
          className="h-11 sm:h-12 w-auto"
        />
        <button
          onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          className="text-xs font-bold px-4 py-2 rounded-xl rayy-card flex items-center gap-1.5 hover:opacity-85"
        >
          <Globe size={14} />
          {isAr ? 'English' : 'عربي'}
        </button>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl w-full mx-auto my-auto py-8 space-y-9">
        <div className="text-center space-y-2.5 max-w-2xl mx-auto">
          <h1 className="text-3xl sm:text-4xl font-bold">
            {isAr ? 'أهلاً بك في Rayy AI — اختر وضع الاستخدام' : 'Welcome to Rayy AI — Choose Your Mode'}
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            {isAr
              ? 'سنضبط الواجهة والأدوات والخلفية البصرية حسب دورك، ويمكنك التبديل في أي وقت.'
              : 'We adapt the interface, tools, and visual workspace to your role — switch anytime.'}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {roles.map((r) => {
            const IconComp = r.Icon;
            return (
              <button
                key={r.id}
                onClick={() => onSelectRole(r.id)}
                className="rayy-card p-7 sm:p-8 text-start relative overflow-hidden group transition-all duration-200 hover:-translate-y-1 flex flex-col justify-between gap-7"
                style={{ borderWidth: '1.5px' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = r.accent;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-subtle)';
                }}
              >
                <div
                  className="absolute -bottom-8 -left-6 w-48 h-48 pointer-events-none transition-transform duration-300 group-hover:scale-105"
                  style={{ opacity: isDark ? 0.11 : 0.07 }}
                >
                  <IconComp className="w-full h-full" strokeColor={r.accent} />
                </div>

                <div className="relative z-10 space-y-4">
                  <div
                    className="w-20 h-20 rounded-2xl flex items-center justify-center p-2.5"
                    style={{ backgroundColor: r.softBg }}
                  >
                    <IconComp className="w-full h-full" strokeColor={r.accent} />
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold">{r.title}</h2>
                    <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {r.subtitle}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-1">
                    {r.bullets.map((b, idx) => (
                      <li key={idx} className="text-xs sm:text-sm flex items-start gap-2.5">
                        <CheckCircle2 size={16} className="shrink-0 mt-0.5" style={{ color: r.accent }} />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className="relative z-10 w-full py-3.5 px-4 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 shadow-md"
                  style={{ background: r.grad }}
                >
                  {r.cta}
                  <ArrowIcon size={16} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        Rayy AI · Sentinel-2 L2A · Open-Meteo
      </div>
    </div>
  );
}
