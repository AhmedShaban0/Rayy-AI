import React, { useId } from 'react';

/**
 * True Motion-Graphics Animated Rayy AI Icon.
 * - loop={true} (default): gentle continuous loop for Landing Page accents (5.2s)
 * - loop={false}: crisp full one-shot reveal for SplashLoader (e.g., 1.85s) so 100% of layers complete cleanly!
 */
export default function AnimatedRayyIcon({
  className = 'w-full h-full',
  delaySec = 0,
  durationSec = 5.2,
  loop = true,
}) {
  const uid = useId().replace(/:/g, '');
  const iter = loop ? 'infinite' : '1 forwards';

  const keyframes = loop
    ? `
      @keyframes drawDrop_${uid} {
        0%   { stroke-dashoffset: 480; opacity: 0.2; }
        6%   { opacity: 1; }
        28%  { stroke-dashoffset: 0; opacity: 1; }
        84%  { stroke-dashoffset: 0; opacity: 1; }
        96%  { stroke-dashoffset: 480; opacity: 0.15; }
        100% { stroke-dashoffset: 480; opacity: 0.15; }
      }
      @keyframes drawLeaf_${uid} {
        0%, 16% { stroke-dashoffset: 180; opacity: 0; }
        18%     { opacity: 1; }
        36%     { stroke-dashoffset: 0; opacity: 1; }
        84%     { stroke-dashoffset: 0; opacity: 1; }
        94%     { stroke-dashoffset: 180; opacity: 0; }
        100%    { stroke-dashoffset: 180; opacity: 0; }
      }
      @keyframes drawVein_${uid} {
        0%, 28% { stroke-dashoffset: 70; opacity: 0; }
        30%     { opacity: 1; }
        42%     { stroke-dashoffset: 0; opacity: 1; }
        84%     { stroke-dashoffset: 0; opacity: 1; }
        93%     { stroke-dashoffset: 70; opacity: 0; }
        100%    { stroke-dashoffset: 70; opacity: 0; }
      }
      @keyframes popTile1_${uid} {
        0%, 34% { transform: scale(0); opacity: 0; }
        44%     { transform: scale(1.15); opacity: 1; }
        50%     { transform: scale(1); opacity: 1; }
        86%     { transform: scale(1); opacity: 1; }
        95%     { transform: scale(0); opacity: 0; }
        100%    { transform: scale(0); opacity: 0; }
      }
      @keyframes popTile2_${uid} {
        0%, 39% { transform: scale(0); opacity: 0; }
        49%     { transform: scale(1.15); opacity: 1; }
        55%     { transform: scale(1); opacity: 1; }
        86%     { transform: scale(1); opacity: 1; }
        95%     { transform: scale(0); opacity: 0; }
        100%    { transform: scale(0); opacity: 0; }
      }
      @keyframes popTile3_${uid} {
        0%, 44% { transform: scale(0); opacity: 0; }
        54%     { transform: scale(1.15); opacity: 1; }
        60%     { transform: scale(1); opacity: 1; }
        86%     { transform: scale(1); opacity: 1; }
        95%     { transform: scale(0); opacity: 0; }
        100%    { transform: scale(0); opacity: 0; }
      }
      @keyframes popTile4_${uid} {
        0%, 49% { transform: scale(0); opacity: 0; }
        59%     { transform: scale(1.15); opacity: 1; }
        65%     { transform: scale(1); opacity: 1; }
        86%     { transform: scale(1); opacity: 1; }
        95%     { transform: scale(0); opacity: 0; }
        100%    { transform: scale(0); opacity: 0; }
      }
      @keyframes popMicro_${uid} {
        0%, 54% { transform: translate(-8px, 8px) scale(0); opacity: 0; }
        66%     { transform: translate(2px, -3px) scale(1.16); opacity: 1; }
        73%     { transform: translate(0px, 0px) scale(1); opacity: 1; }
        86%     { transform: translate(0px, 0px) scale(1); opacity: 1; }
        95%     { transform: translate(6px, -8px) scale(0); opacity: 0; }
        100%    { transform: translate(-8px, 8px) scale(0); opacity: 0; }
      }
    `
    : `
      @keyframes drawDrop_${uid} {
        0%   { stroke-dashoffset: 480; opacity: 0.3; }
        8%   { opacity: 1; }
        42%  { stroke-dashoffset: 0; opacity: 1; }
        100% { stroke-dashoffset: 0; opacity: 1; }
      }
      @keyframes drawLeaf_${uid} {
        0%, 24% { stroke-dashoffset: 180; opacity: 0; }
        27%     { opacity: 1; }
        54%     { stroke-dashoffset: 0; opacity: 1; }
        100%    { stroke-dashoffset: 0; opacity: 1; }
      }
      @keyframes drawVein_${uid} {
        0%, 40% { stroke-dashoffset: 70; opacity: 0; }
        43%     { opacity: 1; }
        62%     { stroke-dashoffset: 0; opacity: 1; }
        100%    { stroke-dashoffset: 0; opacity: 1; }
      }
      @keyframes popTile1_${uid} {
        0%, 50% { transform: scale(0); opacity: 0; }
        66%     { transform: scale(1.16); opacity: 1; }
        74%     { transform: scale(1); opacity: 1; }
        100%    { transform: scale(1); opacity: 1; }
      }
      @keyframes popTile2_${uid} {
        0%, 57% { transform: scale(0); opacity: 0; }
        73%     { transform: scale(1.16); opacity: 1; }
        80%     { transform: scale(1); opacity: 1; }
        100%    { transform: scale(1); opacity: 1; }
      }
      @keyframes popTile3_${uid} {
        0%, 64% { transform: scale(0); opacity: 0; }
        80%     { transform: scale(1.16); opacity: 1; }
        86%     { transform: scale(1); opacity: 1; }
        100%    { transform: scale(1); opacity: 1; }
      }
      @keyframes popTile4_${uid} {
        0%, 70% { transform: scale(0); opacity: 0; }
        86%     { transform: scale(1.16); opacity: 1; }
        92%     { transform: scale(1); opacity: 1; }
        100%    { transform: scale(1); opacity: 1; }
      }
      @keyframes popMicro_${uid} {
        0%, 76% { transform: translate(-8px, 8px) scale(0); opacity: 0; }
        92%     { transform: translate(2px, -3px) scale(1.18); opacity: 1; }
        100%    { transform: translate(0px, 0px) scale(1); opacity: 1; }
      }
    `;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="8 8 210 248"
      className={className}
      role="img"
      aria-label="Rayy AI Animated Icon"
    >
      <defs>
        <linearGradient id={`drop_${uid}`} x1="25%" y1="95%" x2="85%" y2="10%">
          <stop offset="0%" stopColor="#00A669" />
          <stop offset="52%" stopColor="#008F7A" />
          <stop offset="100%" stopColor="#027FA5" />
        </linearGradient>
        <linearGradient id={`leaf_${uid}`} x1="15%" y1="95%" x2="90%" y2="15%">
          <stop offset="0%" stopColor="#00A669" />
          <stop offset="58%" stopColor="#009B72" />
          <stop offset="100%" stopColor="#0581C8" />
        </linearGradient>
        <linearGradient id={`vein_${uid}`} x1="100%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#00A36C" />
          <stop offset="100%" stopColor="#009E6B" />
        </linearGradient>

        <style>{`
          ${keyframes}
          .drop_${uid} {
            stroke-dasharray: 480;
            stroke-dashoffset: 480;
            animation: drawDrop_${uid} ${durationSec}s cubic-bezier(0.4, 0, 0.2, 1) ${delaySec}s ${iter};
          }
          .leaf_${uid} {
            stroke-dasharray: 180;
            stroke-dashoffset: 180;
            animation: drawLeaf_${uid} ${durationSec}s cubic-bezier(0.4, 0, 0.2, 1) ${delaySec}s ${iter};
          }
          .vein_${uid} {
            stroke-dasharray: 70;
            stroke-dashoffset: 70;
            animation: drawVein_${uid} ${durationSec}s cubic-bezier(0.4, 0, 0.2, 1) ${delaySec}s ${iter};
          }
          .t1_${uid} {
            transform-box: fill-box;
            transform-origin: center;
            opacity: 0;
            animation: popTile1_${uid} ${durationSec}s ease-out ${delaySec}s ${iter};
          }
          .t2_${uid} {
            transform-box: fill-box;
            transform-origin: center;
            opacity: 0;
            animation: popTile2_${uid} ${durationSec}s ease-out ${delaySec}s ${iter};
          }
          .t3_${uid} {
            transform-box: fill-box;
            transform-origin: center;
            opacity: 0;
            animation: popTile3_${uid} ${durationSec}s ease-out ${delaySec}s ${iter};
          }
          .t4_${uid} {
            transform-box: fill-box;
            transform-origin: center;
            opacity: 0;
            animation: popTile4_${uid} ${durationSec}s ease-out ${delaySec}s ${iter};
          }
          .tm_${uid} {
            transform-box: fill-box;
            transform-origin: center;
            opacity: 0;
            animation: popMicro_${uid} ${durationSec}s ease-out ${delaySec}s ${iter};
          }
        `}</style>
      </defs>

      <g>
        <path
          className={`drop_${uid}`}
          d="M 96 34 C 58 78, 24 120, 24 168 C 24 214, 58 240, 100 240 C 146 240, 173 207, 170 160 C 169 148, 165 138, 160 131"
          fill="none"
          stroke={`url(#drop_${uid})`}
          strokeWidth="19"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className={`leaf_${uid}`}
          d="M 88 236 C 96 184, 122 147, 160 131"
          fill="none"
          stroke={`url(#leaf_${uid})`}
          strokeWidth="19"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className={`vein_${uid}`}
          d="M 98 184 L 68 143"
          fill="none"
          stroke={`url(#vein_${uid})`}
          strokeWidth="18.5"
          strokeLinecap="round"
        />
        <rect className={`t1_${uid}`} x="124" y="85" width="21" height="21" rx="5.5" fill="#24C589" />
        <rect className={`t2_${uid}`} x="151" y="81" width="27" height="27" rx="6.5" fill="#06B176" />
        <rect className={`t3_${uid}`} x="118" y="48" width="27" height="27" rx="6.5" fill="#2EB6F7" />
        <rect className={`t4_${uid}`} x="151" y="48" width="27" height="27" rx="6.5" fill="#0277BD" />
        <rect className={`tm_${uid}`} x="186" y="22" width="17" height="17" rx="4.5" fill="#B6E3FA" />
      </g>
    </svg>
  );
}
