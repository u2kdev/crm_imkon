import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'var(--bg-primary)',
        card: 'var(--bg-card)',
        border: 'var(--border-primary)',
        brand: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
        success: {
          DEFAULT: '#10b981',
          dark: '#059669',
        },
        warning: {
          DEFAULT: '#f59e0b',
          dark: '#d97706',
        },
        error: {
          DEFAULT: '#ef4444',
          dark: '#dc2626',
        },
        info: {
          DEFAULT: '#6366f1',
          dark: '#4f46e5',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
        'glow-blue': '0 0 40px -10px rgba(59, 130, 246, 0.15)',
        'glow-indigo': '0 0 40px -10px rgba(78, 124, 255, 0.15)',
        'glow-green': '0 0 40px -10px rgba(16, 185, 129, 0.15)',
        'glow-amber': '0 0 40px -10px rgba(245, 158, 11, 0.15)',
        'glow-rose': '0 0 40px -10px rgba(244, 63, 94, 0.15)',
      },
      borderColor: {
        DEFAULT: 'var(--border-primary)',
      },
    },
  },
  plugins: [],
};

export default config;
