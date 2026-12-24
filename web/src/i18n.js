export const CROPS_AR = {
  wheat: 'قمح',
  maize: 'ذرة',
  rice: 'أرز',
  cotton: 'قطن',
  clover: 'برسيم',
  sugarbeet: 'بنجر سكر',
  vegetables: 'خضروات',
};

export const CROPS_EN = {
  wheat: 'Wheat',
  maize: 'Maize',
  rice: 'Rice',
  cotton: 'Cotton',
  clover: 'Clover',
  sugarbeet: 'Sugarbeet',
  vegetables: 'Vegetables',
};

export function formatCrop(crop, lang) {
  const key = String(crop || '').toLowerCase();
  if (lang === 'ar') return CROPS_AR[key] || crop;
  return CROPS_EN[key] || (crop ? crop.charAt(0).toUpperCase() + crop.slice(1) : '');
}

export const REGIONS = {
  ALL: { en: 'All Monitored Regions (3)', ar: 'كل المناطق المرصودة (3)', center: [29.6, 31.1], zoom: 7, hasDataset: true },
  ZAN: { en: 'Zankalon (Sharqia)', ar: 'زنكلون (الشرقية)', center: [30.58, 31.42], zoom: 13, hasDataset: true },
  SGZ: { en: 'Side Ghazi (Kafr El-Sheikh)', ar: 'سيدي غازي (كفر الشيخ)', center: [31.19, 30.89], zoom: 13, hasDataset: true },
  MLL: { en: 'Mallawi (Minya)', ar: 'ملوي (المنيا)', center: [27.73, 30.84], zoom: 13, hasDataset: true },
  DAK: { en: 'Dakahlia (Mansoura)', ar: 'الدقهلية (المنصورة)', center: [31.04, 31.38], zoom: 13, hasDataset: false },
  BEH: { en: 'Beheira (Nubaria)', ar: 'البحيرة (النوبارية)', center: [30.67, 30.07], zoom: 13, hasDataset: false },
  FAY: { en: 'Fayoum Oasis', ar: 'الفيوم', center: [29.31, 30.84], zoom: 13, hasDataset: false },
  BNS: { en: 'Beni Suef', ar: 'بني سويف', center: [29.07, 31.10], zoom: 13, hasDataset: false },
  ASY: { en: 'Assiut', ar: 'أسيوط', center: [27.18, 31.18], zoom: 13, hasDataset: false },
  SOH: { en: 'Sohag', ar: 'سوهاج', center: [26.56, 31.70], zoom: 13, hasDataset: false },
  QEN: { en: 'Qena', ar: 'قنا', center: [26.16, 32.72], zoom: 13, hasDataset: false },
  ISM: { en: 'Ismailia (Salheya)', ar: 'الإسماعيلية (الصالحية)', center: [30.60, 32.02], zoom: 13, hasDataset: false },
  NDL: { en: 'New Delta Project', ar: 'مشروع الدلتا الجديدة', center: [30.35, 29.85], zoom: 12, hasDataset: false },
  TSH: { en: 'Toshka (Aswan)', ar: 'توشكى (أسوان)', center: [22.92, 31.52], zoom: 12, hasDataset: false },
};

export const STATUS_META = {
  urgent: {
    color: '#DC2626',
    en: 'Urgent Irrigate',
    ar: 'ري عاجل',
    actionEn: 'Inspect & irrigate now',
    actionAr: 'افحص واروِ الأرض الآن',
  },
  monitor: {
    color: '#D97706',
    en: 'Monitor Soon',
    ar: 'راقب قريباً',
    actionEn: 'Prepare irrigation within days',
    actionAr: 'جهّز للري خلال أيام',
  },
  wait: {
    color: '#00A669',
    en: 'Healthy / Wait',
    ar: 'رطوبة جيدة',
    actionEn: 'Wait for next satellite pass',
    actionAr: 'انتظر المرور القادم للقمر',
  },
  harvest: {
    color: '#7C3AED',
    en: 'Harvest Guard',
    ar: 'مرحلة حصاد',
    actionEn: 'Alert suppressed (senescence)',
    actionAr: 'تم إيقاف التنبيه (نضج/حصاد)',
  },
};

export const T = {
  ar: {
    tagline: 'منصة الري الذكي بالأقمار الصناعية',
    tabs: {
      map: 'خريطة الحقول',
      queue: 'أولويات الري',
      calculator: 'حاسبة الري',
      alerts: 'التنبيهات والمعايرة',
    },
    modes: {
      farmer: 'المزارع',
      pro: 'المهندس',
    },
    drawMode: 'ارسم حدود أرضك',
    exitDraw: 'إنهاء الرسم',
    timeSlider: 'الخط الزمني (2024)',
    latestPass: 'أحدث رصد (2024)',
    filterStatus: 'الحالة',
    filterCrop: 'المحصول',
    all: 'الكل',
    exportCsv: 'تصدير CSV (Excel)',
    whatsappSend: 'إرسال عبر واتساب',
    daysLeft: 'الأيام حتى الإجهاد',
    pumpTime: 'مدة الطلمبة التقديرية',
    minutes: 'دقيقة',
    days: 'يوم',
    now: 'الآن',
    noUrgentSoon: 'آمن للأسبوع القادم',
    whatIfTitle: 'محاكي «ماذا لو؟» (تغيّر الطقس وتأخر القمر)',
    shapTitle: 'أسباب قرار النموذج (TreeSHAP)',
    peerTitle: 'مقارنة الحقل بجيرانه',
    irrigHistoryTitle: 'سجل الريات المكتشفة',
    weatherTitle: 'توقعات الطقس 7 أيام',
    feedbackTitle: 'تصحيح نوع المحصول (Few-Shot FEDA)',
  },
  en: {
    tagline: 'Satellite Irrigation Intelligence',
    tabs: {
      map: 'Stress Map',
      queue: 'Priority Queue',
      calculator: 'Calculator',
      alerts: 'Alerts & FEDA',
    },
    modes: {
      farmer: 'Farmer',
      pro: 'Engineer',
    },
    drawMode: 'Draw Field Polygon',
    exitDraw: 'Exit Draw Mode',
    timeSlider: 'Time Slider (2024)',
    latestPass: 'Latest 2024 Pass',
    filterStatus: 'Status',
    filterCrop: 'Crop',
    all: 'All',
    exportCsv: 'Export CSV (Excel)',
    whatsappSend: 'Send via WhatsApp',
    daysLeft: 'Days to Thirst',
    pumpTime: 'Est. Pump Runtime',
    minutes: 'min',
    days: 'days',
    now: 'Now',
    noUrgentSoon: 'Safe next week',
    whatIfTitle: 'What-If Climate & Delay Simulator',
    shapTitle: 'Why did Rayy AI make this call?',
    peerTitle: 'Neighbor / Peer Benchmarking',
    irrigHistoryTitle: 'Auto-Detected Irrigation History',
    weatherTitle: '7-Day Weather Outlook',
    feedbackTitle: 'Crop Label Correction (Few-Shot FEDA)',
  },
};
