/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ocean: '#061827',
        midnight: '#061827',
        forest: '#244B35',
        emerald: '#244B35',
        aqua: '#168BC4',
        royal: '#168BC4',
        ice: '#F5F9FC',
        earth: '#806044',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
