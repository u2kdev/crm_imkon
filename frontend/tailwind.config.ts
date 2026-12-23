import type { Config } from 'tailwindcss';

/**
 * Strict single-accent design system.
 * Every legacy chromatic Tailwind palette is remapped onto the unified
 * ink / steel / accent families so old class names can never introduce
 * rainbow colours. Red/green live only in the `econ` tokens.
 */
const ink = {
  50: '#f4f7fa',
  100: '#e5ebf0',
  200: '#c4cfd9',
  300: '#8fa1b3',
  400: '#63778c',
  500: '#435568',
  600: '#293846',
  700: '#1b2733',
  800: '#131c26',
  900: '#0a1017',
  950: '#060a0f',
};

const accent = {
  50: '#effbff',
  100: '#d6f5fd',
  200: '#a3e8fb',
  300: '#55d4f6',
  400: '#22c4ee',
  500: '#0d9dc7',
  600: '#0a7c9f',
  700: '#0a6b8d',
  800: '#095570',
  900: '#083d54',
  950: '#052838',
};

const steel = {
  50: '#f0f6fb',
  100: '#dfeaf4',
  200: '#c2d5e6',
  300: '#9bb8d2',
  400: '#7094b8',
  500: '#5a80a0',
  600: '#466987',
  700: '#3a5670',
  800: '#2c4257',
  900: '#1c2c3b',
  950: '#111c26',
};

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
        ink,
        accent,
        steel,
        brand: {
          DEFAULT: 'var(--accent-primary)',
          hover: 'var(--accent-primary-hover)',
          secondary: 'var(--accent-secondary)',
          secondaryHover: 'var(--accent-secondary-hover)',
          muted: 'var(--accent-muted)',
          subtle: 'var(--accent-subtle)',
        },
        econ: {
          positive: 'var(--econ-positive)',
          negative: 'var(--econ-negative)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          dim: 'var(--text-dim)',
          inverse: 'var(--text-inverse)',
        },
        success: {
          DEFAULT: 'var(--success)',
          dark: 'var(--success-dark)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          dark: 'var(--warning-dark)',
        },
        error: {
          DEFAULT: 'var(--error)',
          dark: 'var(--error-dark)',
        },
        cyan: accent,
        blue: steel,

        /* --- Unified remaps: chromatic legacy palettes --- */
        sky: accent,
        indigo: accent,
        violet: accent,
        purple: accent,
        fuchsia: accent,
        pink: accent,
        emerald: accent,
        green: accent,
        teal: accent,
        lime: accent,
        amber: steel,
        yellow: steel,
        orange: steel,
        rose: steel,
        red: steel,
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'SF Pro Display', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        'display-xl': ['clamp(3rem, 6vw, 5rem)', { lineHeight: '1.05', letterSpacing: '-0.035em', fontWeight: '600' }],
        'display-lg': ['clamp(2.5rem, 5vw, 4rem)', { lineHeight: '1.06', letterSpacing: '-0.03em', fontWeight: '600' }],
        'display-md': ['clamp(2rem, 4vw, 3rem)', { lineHeight: '1.1', letterSpacing: '-0.025em', fontWeight: '600' }],
        'display-sm': ['clamp(1.5rem, 3vw, 2.25rem)', { lineHeight: '1.15', fontWeight: '600' }],
        'heading-xl': ['1.875rem', { lineHeight: '1.2', fontWeight: '600' }],
        'heading-lg': ['1.5rem', { lineHeight: '1.25', fontWeight: '600' }],
        'heading-md': ['1.25rem', { lineHeight: '1.3', fontWeight: '600' }],
        'heading-sm': ['1.125rem', { lineHeight: '1.35', fontWeight: '600' }],
        'body-lg': ['1.125rem', { lineHeight: '1.55', fontWeight: '400' }],
        'body': ['1rem', { lineHeight: '1.55', fontWeight: '400' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],
        'caption': ['0.75rem', { lineHeight: '1.45', fontWeight: '400' }],
        'overline': ['0.6875rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.12em' }],
      },
      spacing: {
        '1': 'var(--space-1)',
        '2': 'var(--space-2)',
        '3': 'var(--space-3)',
        '4': 'var(--space-4)',
        '5': 'var(--space-5)',
        '6': 'var(--space-6)',
        '8': 'var(--space-8)',
        '10': 'var(--space-10)',
        '12': 'var(--space-12)',
        '16': 'var(--space-16)',
        '20': 'var(--space-20)',
      },
      borderRadius: {
        'xs': 'var(--radius-xs)',
        'sm': 'var(--radius-sm)',
        'md': 'var(--radius-md)',
        'lg': 'var(--radius-lg)',
        'xl': 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        'full': 'var(--radius-full)',
      },
      boxShadow: {
        'xs': 'var(--shadow-xs)',
        'sm': 'var(--shadow-sm)',
        'md': 'var(--shadow-md)',
        'lg': 'var(--shadow-lg)',
        'xl': 'var(--shadow-xl)',
        'glow': 'var(--shadow-glow)',
        'glow-strong': 'var(--shadow-glow-strong)',
      },
      transitionDuration: {
        'fast': '120ms',
        'base': '180ms',
        'slow': '280ms',
        'spring': '320ms',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.3, 0.64, 1)',
        'ease-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      backgroundImage: {
        'gradient-primary': 'var(--gradient-primary)',
        'gradient-primary-reverse': 'var(--gradient-primary-reverse)',
        'gradient-subtle': 'var(--gradient-subtle)',
        'gradient-glass': 'var(--gradient-glass)',
        'gradient-card': 'var(--gradient-card)',
        'gradient-hero': 'var(--gradient-hero)',
        'gradient-mesh': 'none',
      },
      zIndex: {
        'dropdown': '100',
        'sticky': '200',
        'modal': '300',
        'popover': '400',
        'tooltip': '500',
      },
      screens: {
        'xs': '480px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },
    },
  },
  plugins: [],
};

export default config;
