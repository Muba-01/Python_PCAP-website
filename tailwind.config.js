/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        background: '#09090b',
        surface: '#18181b',
        primary: '#8b5cf6', // Violet
        success: '#10b981', // Emerald
        danger: '#f43f5e',  // Rose
      }
    },
  },
  plugins: [],
}
