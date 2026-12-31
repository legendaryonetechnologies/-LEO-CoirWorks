/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        coconut: {
          50: '#faf6f2',
          100: '#f3ebe1',
          200: '#e5d4c0',
          300: '#d3b695',
          400: '#bd9268',
          500: '#a67448',
          600: '#8d5d39',
          700: '#6f462d',
          800: '#5a3a27',
          900: '#493022',
          950: '#291911',
        },
        moss: {
          50: '#f4f7f2',
          100: '#e5ede0',
          200: '#cbd9c2',
          300: '#a5bd98',
          400: '#7b9c6b',
          500: '#5b7d4c',
          600: '#456339',
          700: '#374f2e',
          800: '#2f4028',
          900: '#273522',
          950: '#131d10',
        },
        cream: {
          50: '#fefcf8',
          100: '#fbf6ec',
          200: '#f5ebd6',
          300: '#ecdbb8',
          400: '#dfc492',
          500: '#d0ab6c',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(73, 48, 34, 0.05), 0 1px 3px 0 rgba(73, 48, 34, 0.04)',
        elevated: '0 10px 25px -5px rgba(73, 48, 34, 0.12), 0 8px 10px -6px rgba(73, 48, 34, 0.08)',
      },
    },
  },
  plugins: [],
};
