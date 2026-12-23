import React from 'react';

/**
 * Clean editorial line-art SVG illustration of an Egyptian Farmer with sprout & sun.
 */
export function FarmerIconSvg({ className = 'w-16 h-16', strokeColor = '#00A669' }) {
  return (
    <svg viewBox="0 0 240 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Sun / Halo */}
      <circle cx="176" cy="56" r="22" stroke={strokeColor} strokeWidth="5" opacity="0.55" />
      <path d="M176 22V12M176 100V90M210 56H220M132 56H142M200 32L207 25M145 87L152 80M200 80L207 87" stroke={strokeColor} strokeWidth="4.5" strokeLinecap="round" opacity="0.45" />
      {/* Farmer Straw Hat */}
      <path d="M52 86C52 64 70 48 96 48C122 48 140 64 140 86" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M36 86H156" stroke={strokeColor} strokeWidth="7" strokeLinecap="round" />
      {/* Head */}
      <path d="M68 90V108C68 124 80 136 96 136C112 136 124 124 124 108V90" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Shoulders & Shirt */}
      <path d="M38 206C42 168 65 148 96 148C127 148 150 168 154 206" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M84 150L96 172L108 150" stroke={strokeColor} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Growing Wheat / Sprout held on the side */}
      <path d="M180 208V126" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M180 170C160 166 150 152 152 134C169 134 180 148 180 170Z" stroke={strokeColor} strokeWidth="5.5" strokeLinejoin="round" />
      <path d="M180 154C200 150 212 136 210 118C192 118 180 132 180 154Z" stroke={strokeColor} strokeWidth="5.5" strokeLinejoin="round" />
      {/* Water droplet */}
      <path d="M180 106C180 106 168 92 168 84C168 77.5 173.4 72 180 72C186.6 72 192 77.5 192 84C192 92 180 106 180 106Z" stroke={strokeColor} strokeWidth="5" />
    </svg>
  );
}

/**
 * Clean editorial line-art SVG illustration of an Agronomist / Engineer with hard hat/visor, tablet & satellite signal.
 */
export function AgronomistIconSvg({ className = 'w-16 h-16', strokeColor = '#0277BD' }) {
  return (
    <svg viewBox="0 0 240 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Satellite / Telemetry Arcs */}
      <path d="M168 38C186 42 200 56 204 74" stroke={strokeColor} strokeWidth="5.5" strokeLinecap="round" opacity="0.65" />
      <path d="M164 56C175 59 183 67 186 78" stroke={strokeColor} strokeWidth="5.5" strokeLinecap="round" opacity="0.85" />
      <circle cx="164" cy="78" r="6" fill={strokeColor} />
      {/* Engineer Helmet / Cap */}
      <path d="M58 84C58 58 76 42 100 42C124 42 142 58 142 84" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M100 42V64" stroke={strokeColor} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M48 84H154" stroke={strokeColor} strokeWidth="7" strokeLinecap="round" />
      {/* Head & Glasses */}
      <path d="M72 88V106C72 122 84 134 100 134C116 134 128 122 128 106V88" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
      <rect x="78" y="96" width="18" height="12" rx="4" stroke={strokeColor} strokeWidth="4.5" />
      <rect x="104" y="96" width="18" height="12" rx="4" stroke={strokeColor} strokeWidth="4.5" />
      <path d="M96 102H104" stroke={strokeColor} strokeWidth="4.5" />
      {/* Shoulders */}
      <path d="M42 206C46 168 69 148 100 148C131 148 154 168 158 206" stroke={strokeColor} strokeWidth="6.5" strokeLinecap="round" />
      {/* Analytics Tablet / Chart */}
      <rect x="150" y="124" width="62" height="78" rx="10" stroke={strokeColor} strokeWidth="6" />
      <path d="M164 176L176 162L186 170L198 150" stroke={strokeColor} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M164 188H198" stroke={strokeColor} strokeWidth="4.5" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

/**
 * Subtle Full-Viewport Background Watermark that visually differentiates Farmer Mode vs Agronomist Pro Mode.
 */
export function RoleBackgroundWatermark({ mode, theme }) {
  const isFarmer = mode === 'farmer';
  const isDark = theme === 'dark';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 transition-opacity duration-700"
    >
      {/* Subtle ambient corner tint */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: isFarmer
            ? isDark
              ? 'radial-gradient(circle at 88% 85%, rgba(0, 166, 105, 0.10), transparent 48%)'
              : 'radial-gradient(circle at 88% 85%, rgba(0, 166, 105, 0.07), transparent 48%)'
            : isDark
            ? 'radial-gradient(circle at 88% 85%, rgba(6, 147, 201, 0.11), transparent 48%)'
            : 'radial-gradient(circle at 88% 85%, rgba(2, 119, 189, 0.07), transparent 48%)',
        }}
      />

      {/* Large low-opacity role watermark icon in bottom corner */}
      <div
        className="absolute -bottom-16 -left-10 sm:-bottom-20 sm:-left-8 w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] transition-all duration-700"
        style={{ opacity: isDark ? 0.065 : 0.05 }}
      >
        {isFarmer ? (
          <FarmerIconSvg className="w-full h-full" strokeColor="#00A669" />
        ) : (
          <AgronomistIconSvg className="w-full h-full" strokeColor="#0277BD" />
        )}
      </div>

      {/* Subtle secondary technical grid ONLY in Agronomist Pro mode */}
      {!isFarmer && (
        <div
          className="absolute inset-0"
          style={{
            opacity: isDark ? 0.035 : 0.025,
            backgroundImage:
              'linear-gradient(to right, #0693C9 1px, transparent 1px), linear-gradient(to bottom, #0693C9 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      )}
    </div>
  );
}
