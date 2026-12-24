import type { Config } from 'tailwindcss';

/**
 * IMKON Design System — Apple-inspired
 * Tailwind configuration mapping semantic tokens
 */

// Shared legacy palettes. Chromatic legacy classes remap to the single Apple Blue
// palette (dark-mode friendly tones), neutrals remap to slate. This keeps every
// still-unmigrated screen visually coherent with the design system instead of
// silently dropping utilities that Tailwind cannot resolve.
const bluePalette = {
  50: '#eff6ff',
  100: '#dbeafe',
  200: '#bfdbfe',
  300: '#93c5fd',
  400: '#60a5fa',
  500: '#3b82f6',
  600: '#2563eb',
  700: '#1d4ed8',
  800: '#1e40af',
  900: '#1e3a8a',
  950: '#172554',
};

const slatePalette = {
  50: '#f8fafc',
  100: '#f1f5f9',
  200: '#e2e8f0',
  300: '#cbd5e1',
  400: '#94a3b8',
  500: '#64748b',
  600: '#475569',
  700: '#334155',
  800: '#1e293b',
  900: '#0f172a',
  950: '#020617',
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
        // Semantic backgrounds
        background: 'var(--bg-primary)',
        surface: 'var(--bg-secondary)',
        card: 'var(--bg-card)',
        'card-hover': 'var(--bg-card-hover)',
        elevated: 'var(--bg-elevated)',
        input: 'var(--bg-input)',
        hover: 'var(--bg-hover)',
        muted: 'var(--bg-muted)',
        sidebar: 'var(--bg-sidebar)',
        glass: 'var(--bg-glass)',
        'glass-strong': 'var(--bg-glass-strong)',
        header: 'var(--bg-header)',

        // Semantic borders
        border: 'var(--border-primary)',
        'border-secondary': 'var(--border-secondary)',
        'border-hover': 'var(--border-hover)',
        'border-active': 'var(--border-active)',
        'border-card': 'var(--border-card)',

        // Semantic text
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          tertiary: 'var(--text-tertiary)',
          muted: 'var(--text-muted)',
          dim: 'var(--text-dim)',
          inverse: 'var(--text-inverse)',
        },

        // Accent (Apple Blue)
        accent: {
          DEFAULT: 'var(--accent-primary)',
          hover: 'var(--accent-primary-hover)',
          secondary: 'var(--accent-secondary)',
          secondaryHover: 'var(--accent-secondary-hover)',
          solid: 'var(--accent-solid)',
          solidHover: 'var(--accent-solid-hover)',
          muted: 'var(--accent-muted)',
          subtle: 'var(--accent-subtle)',
        },

        // Economics (red/green only here)
        econ: {
          positive: 'var(--econ-positive)',
          'positive-soft': 'var(--econ-positive-soft)',
          'positive-line': 'var(--econ-positive-line)',
          negative: 'var(--econ-negative)',
          'negative-soft': 'var(--econ-negative-soft)',
          'negative-line': 'var(--econ-negative-line)',
        },

        // Semantic states
        success: {
          DEFAULT: 'var(--success)',
          dark: 'var(--success-dark)',
          soft: 'var(--success-soft)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          dark: 'var(--warning-dark)',
          soft: 'var(--warning-soft)',
        },
        error: {
          DEFAULT: 'var(--error)',
          dark: 'var(--error-dark)',
          soft: 'var(--error-soft)',
        },

        // Legacy palette remaps (prevent rainbow colors)
        blue: bluePalette,
        slate: slatePalette,
        gray: slatePalette,
        zinc: slatePalette,
        neutral: slatePalette,
        stone: slatePalette,
        // All chromatic legacy palettes resolve to the single Apple Blue palette
        sky: bluePalette,
        indigo: bluePalette,
        violet: bluePalette,
        purple: bluePalette,
        fuchsia: bluePalette,
        pink: bluePalette,
        rose: bluePalette,
        red: bluePalette,
        orange: bluePalette,
        amber: bluePalette,
        yellow: bluePalette,
        lime: bluePalette,
        green: bluePalette,
        emerald: bluePalette,
        teal: bluePalette,
        cyan: bluePalette,
      },

      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'SF Pro Display',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },

      fontSize: {
        // Display (marketing/hero)
        'display-xl': ['clamp(3rem, 6vw, 5rem)', { lineHeight: '1.05', letterSpacing: '-0.035em', fontWeight: '600' }],
        'display-lg': ['clamp(2.5rem, 5vw, 4rem)', { lineHeight: '1.06', letterSpacing: '-0.03em', fontWeight: '600' }],
        'display-md': ['clamp(2rem, 4vw, 3rem)', { lineHeight: '1.1', letterSpacing: '-0.025em', fontWeight: '600' }],
        'display-sm': ['clamp(1.5rem, 3vw, 2.25rem)', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '600' }],

        // Page titles
        'page-title': ['1.75rem', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.02em' }],

        // Headings
        'heading-xl': ['1.5rem', { lineHeight: '1.25', fontWeight: '600', letterSpacing: '-0.015em' }],
        'heading-lg': ['1.25rem', { lineHeight: '1.3', fontWeight: '600', letterSpacing: '-0.01em' }],
        'heading-md': ['1.125rem', { lineHeight: '1.35', fontWeight: '600' }],
        'heading-sm': ['1rem', { lineHeight: '1.4', fontWeight: '600' }],

        // Section titles (uppercase applied via globals.css override)
        'section-title': ['0.875rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.08em' }],

        // Card titles
        'card-title': ['1rem', { lineHeight: '1.4', fontWeight: '600' }],

        // Body
        'body-lg': ['1.125rem', { lineHeight: '1.55', fontWeight: '400' }],
        'body': ['1rem', { lineHeight: '1.55', fontWeight: '400' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],

        // Secondary / metadata
        'secondary': ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],
        'caption': ['0.75rem', { lineHeight: '1.45', fontWeight: '400' }],
        'metadata': ['0.6875rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.12em' }],
      },

      spacing: {
        '0': 'var(--space-0)',
        '1': 'var(--space-1)',
        '2': 'var(--space-2)',
        '3': 'var(--space-3)',
        '4': 'var(--space-4)',
        '5': 'var(--space-5)',
        '6': 'var(--space-6)',
        '7': 'var(--space-7)',
        '8': 'var(--space-8)',
        '9': 'var(--space-9)',
        '10': 'var(--space-10)',
        '11': 'var(--space-11)',
        '12': 'var(--space-12)',
        '14': 'var(--space-14)',
        '16': 'var(--space-16)',
        '20': 'var(--space-20)',
        '24': 'var(--space-24)',
      },

      borderRadius: {
        'xs': 'var(--radius-xs)',
        'sm': 'var(--radius-sm)',
        'md': 'var(--radius-md)',
        'lg': 'var(--radius-lg)',
        'xl': 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        '3xl': 'var(--radius-3xl)',
        '4xl': 'var(--radius-4xl)',
        'full': 'var(--radius-full)',
      },

      boxShadow: {
        'xs': 'var(--shadow-xs)',
        'sm': 'var(--shadow-sm)',
        'md': 'var(--shadow-md)',
        'lg': 'var(--shadow-lg)',
        'xl': 'var(--shadow-xl)',
        'glow': 'var(--shadow-glow)',
        'sheet': 'var(--shadow-sheet)',
      },

      transitionDuration: {
        'instant': 'var(--transition-instant)',
        'fast': 'var(--transition-fast)',
        'base': 'var(--transition-base)',
        'slow': 'var(--transition-slow)',
        'spring': 'var(--transition-spring)',
      },

      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
        'ease-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
        'ease-in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },

      backgroundImage: {
        'gradient-primary': 'var(--gradient-primary)',
        'gradient-primary-reverse': 'var(--gradient-primary-reverse)',
        'gradient-subtle': 'var(--gradient-subtle)',
        'gradient-glass': 'var(--gradient-glass)',
        'gradient-card': 'var(--gradient-card)',
        'gradient-hero': 'var(--gradient-hero)',
      },

      zIndex: {
        'base': 'var(--z-base)',
        'dropdown': 'var(--z-dropdown)',
        'sticky': 'var(--z-sticky)',
        'modal-backdrop': 'var(--z-modal-backdrop)',
        'modal': 'var(--z-modal)',
        'popover': 'var(--z-popover)',
        'tooltip': 'var(--z-tooltip)',
        'toast': 'var(--z-toast)',
        'navbar': 'var(--z-navbar)',
        'tabbar': 'var(--z-tabbar)',
        'sheet': 'var(--z-sheet)',
        'alert': 'var(--z-alert)',
        'call': 'var(--z-call)',
      },

      screens: {
        'xs': '480px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },

      // Custom keyframes for Apple-style animations
      keyframes: {
        'slide-up': {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'slide-down': {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'fade-out': {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        'scale-in': {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'scale-out': {
          '0%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(0.95)', opacity: '0' },
        },
        'sheet-enter': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'alert-pop': {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'toast-enter': {
          '0%': { transform: 'translateY(-20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'skeleton-pulse': {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },

      animation: {
        'slide-up': 'slide-up 320ms cubic-bezier(0.32, 0.72, 0, 1)',
        'slide-down': 'slide-down 280ms cubic-bezier(0.32, 0.72, 0, 1)',
        'fade-in': 'fade-in 180ms cubic-bezier(0.4, 0, 0.2, 1)',
        'fade-out': 'fade-out 120ms cubic-bezier(0.4, 0, 0.2, 1)',
        'scale-in': 'scale-in 420ms cubic-bezier(0.32, 0.72, 0, 1)',
        'scale-out': 'scale-out 200ms cubic-bezier(0.4, 0, 0.2, 1)',
        'sheet-enter': 'sheet-enter 420ms cubic-bezier(0.32, 0.72, 0, 1)',
        'alert-pop': 'alert-pop 420ms cubic-bezier(0.32, 0.72, 0, 1)',
        'toast-enter': 'toast-enter 420ms cubic-bezier(0.32, 0.72, 0, 1)',
        'skeleton-pulse': 'skeleton-pulse 1.5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;