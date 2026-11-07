/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EFF8FA',
          100: '#D7EEF3',
          200: '#AFDDE7',
          300: '#7DC6D5',
          400: '#4BAABF',
          500: '#2A8FA5',
          600: '#1B7489',
          700: '#135C6F',
          800: '#0F4A5A',
          900: '#0C3A47',
        },
      },
    },
  },
  plugins: [],
};
