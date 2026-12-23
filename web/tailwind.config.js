/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        rayy: {
          green: '#00A669',
          green500: '#06B176',
          green400: '#24C589',
          teal: '#008F7A',
          blue700: '#0277BD',
          blue600: '#027FA5',
          blue500: '#0693C9',
          blue400: '#2EB6F7',
          blue100: '#B6E3FA',
          navy: '#0B1528',
          slate: '#596A85',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"IBM Plex Sans Arabic"', 'sans-serif'],
        sans: ['"Inter"', '"IBM Plex Sans Arabic"', 'sans-serif'],
        arabic: ['"IBM Plex Sans Arabic"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
