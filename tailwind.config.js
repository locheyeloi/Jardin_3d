/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { cream: '#ecece4', side: '#233a2f', brand: '#2f5a3f', gold: '#e3c26a', rust: '#a8532f', leaf: { 900: '#14301f', 800: '#1d4430', 700: '#2a5d41' } } } },
  plugins: [],
};
