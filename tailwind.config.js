/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}', './src/db/**/*.tsx'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      // renkler src/theme/tokens.ts'ten
      colors: {
        bg: 'var(--color-background)',
        card: 'var(--color-card)',
        surface: 'var(--color-surface)',
        line: 'var(--color-border)',
        ink: 'var(--color-text)',
        muted: 'var(--color-text-muted)',
        inverse: 'var(--color-text-inverse)',
        danger: 'var(--color-danger)',
      },
    },
  },
  plugins: [],
};
