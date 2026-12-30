/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        af: {
          bg: 'var(--af-bg)',
          surface: 'var(--af-surface)',
          elevated: 'var(--af-elevated)',
          panel: 'var(--af-panel)',
          petroleum: 'var(--af-petroleum)',
          border: 'var(--af-border)',
          'border-strong': 'var(--af-border-strong)',
          text: 'var(--af-text)',
          muted: 'var(--af-muted)',
          dim: 'var(--af-dim)',
          accent: 'var(--af-accent)',
          'accent-fg': 'var(--af-accent-fg)',
          copper: 'var(--af-copper)',
        },
      },
      boxShadow: {
        'af-card': 'var(--af-shadow-card)',
        'af-glow': 'var(--af-shadow-glow)',
      },
    },
  },
  plugins: [],
};
