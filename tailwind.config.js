/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        night: {
          950: '#070B14',
          900: '#0C1222',
          850: '#10182C',
          800: '#152038',
          700: '#1E2D4D',
        },
        aurora: {
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
        },
        amberpin: {
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
        },
      },
      boxShadow: {
        glass: '0 8px 32px rgba(2, 8, 23, 0.45)',
        glow: '0 0 28px rgba(45, 212, 191, 0.22)',
        goldglow: '0 0 24px rgba(251, 191, 36, 0.22)',
      },
    },
  },
  plugins: [],
};
