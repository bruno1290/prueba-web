/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#00D563', dark: '#00B954', soft: '#E6FBEF' },
        ink: { DEFAULT: '#1f1f1d', 800: '#181816', 700: '#2a2a27', 600: '#3a3a36' },
      },
      fontFamily: {
        sans: ['Montserrat', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
