/**
 * IMKON Design System — Apple-inspired semantic tokens
 * Centralized source of truth for colors, typography, spacing, radii, shadows, transitions
 * Used by globals.css and Tailwind config
 */

// ============================================================
// COLOR SYSTEM — Semantic tokens for Light & Dark
// ============================================================

export const lightColors = {
  // Backgrounds — layered surfaces
  'bg-primary': '#F5F5F7',           // Main app background
  'bg-secondary': '#FFFFFF',          // Primary surface / cards
  'bg-tertiary': '#F2F2F7',          // Secondary surface / grouped content
  'bg-quaternary': '#E5E5EA',        // Tertiary surface / dividers
  'bg-card': '#FFFFFF',               // Card background
  'bg-card-hover': '#F9F9FC',        // Card hover
  'bg-elevated': '#FFFFFF',           // Elevated surfaces (modals, sheets)
  'bg-input': '#FFFFFF',              // Input background
  'bg-surface': '#F2F2F7',            // Generic surface
  'bg-hover': 'rgba(0, 0, 0, 0.04)',  // Hover overlay
  'bg-muted': '#F2F2F7',              // Muted surface
  'bg-sidebar': '#F0F0F5',            // Sidebar background
  'bg-glass': 'rgba(255, 255, 255, 0.82)',      // Glassmorphism
  'bg-glass-strong': 'rgba(255, 255, 255, 0.95)',
  'bg-header': 'rgba(255, 255, 255, 0.9)',

  // Borders
  'border-primary': 'rgba(0, 0, 0, 0.10)',
  'border-secondary': 'rgba(0, 0, 0, 0.06)',
  'border-hover': 'rgba(0, 0, 0, 0.15)',
  'border-active': 'rgba(0, 122, 255, 0.5)',
  'border-card': 'rgba(0, 0, 0, 0.08)',

  // Text
  'text-primary': '#1D1D1F',
  'text-secondary': '#86868B',
  'text-tertiary': '#C7C7CC',
  'text-muted': '#8E8E93',
  'text-dim': '#AEAEB2',
  'text-inverse': '#FFFFFF',

  // Accent - Platinum-softened Apple Blue (primary accent only; nav/brand use restrained platinum)
  'accent-primary': '#4DB6FF',
  'accent-primary-hover': '#6DC6FF',
  'accent-secondary': '#64D2FF',
  'accent-secondary-hover': '#8ADBFF',
  'accent-solid': '#3A9EE0',
  'accent-solid-hover': '#2A8ACC',
  'accent-muted': 'rgba(77, 182, 255, 0.14)',
  'accent-subtle': 'rgba(77, 182, 255, 0.06)',
  'accent': 'var(--accent-primary)',
  'accent-hover': 'var(--accent-primary-hover)',

  /* Platinum / metal tone palette - used for icons, outlines, subtle fills */
  'platinum-100': '#FAFAFC',
  'platinum-200': '#E4E5E9',
  'platinum-300': '#C9CBD1',
  'platinum-400': '#A6A8B0',
  'platinum-500': '#83858D',
  'platinum-600': '#5F6168',
  'platinum-800': '#2A2C31',
  'metal-ink': '#0B0B0D',
  'metal-gradient': 'linear-gradient(135deg, #ffffff 0%, #d9dbe0 20%, #a4a7af 42%, #f1f2f4 56%, #b9bcc3 74%, #8a8d95 100%)',
  'metal-gradient-hover': 'linear-gradient(135deg, #ffffff 0%, #e7e8ec 20%, #b2b5bd 42%, #fafbfc 56%, #c8cad0 74%, #979aa2 100%)',
  'metal-gradient-soft': 'linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.05) 45%, rgba(255, 255, 255, 0.12) 100%)',
  'metal-text': 'linear-gradient(120deg, #ffffff 0%, #cfd1d6 30%, #8f9299 50%, #f2f3f5 68%, #b6b8bf 100%)',

  // Semantic colors (refined Apple palette)
  'success': '#30B56B',
  'success-dark': '#289556',
  'success-soft': 'rgba(48, 181, 107, 0.12)',
  'warning': '#F5A623',
  'warning-dark': '#D48A1A',
  'warning-soft': 'rgba(245, 166, 35, 0.12)',
  'error': '#FF453A',
  'error-dark': '#D73027',
  'error-soft': 'rgba(255, 69, 58, 0.12)',

  // Economics (red/green only here)
  'econ-positive': '#30B56B',
  'econ-positive-soft': 'rgba(48, 181, 107, 0.12)',
  'econ-positive-line': 'rgba(48, 181, 107, 0.28)',
  'econ-negative': '#FF453A',
  'econ-negative-soft': 'rgba(255, 69, 58, 0.12)',
  'econ-negative-line': 'rgba(255, 69, 58, 0.28)',

  // Gradients
  'gradient-primary': 'linear-gradient(135deg, #007AFF 0%, #0051A8 100%)',
  'gradient-primary-reverse': 'linear-gradient(135deg, #0051A8 0%, #007AFF 100%)',
  'gradient-subtle': 'linear-gradient(180deg, rgba(0, 122, 255, 0.04) 0%, transparent 100%)',
  'gradient-glass': 'linear-gradient(180deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.55) 100%)',
  'gradient-card': 'linear-gradient(180deg, rgba(0,0,0,0.015) 0%, transparent 100%)',
  'gradient-hero': 'linear-gradient(135deg, #007AFF 0%, #0051A8 55%, #5E5CE6 100%)',

  // Shadows — restrained, layered
  'shadow-xs': '0 1px 2px rgba(0, 0, 0, 0.04)',
  'shadow-sm': '0 1px 3px rgba(0, 0, 0, 0.05), 0 0 0 1px rgba(0, 0, 0, 0.03)',
  'shadow-md': '0 4px 12px -4px rgba(0, 0, 0, 0.08)',
  'shadow-lg': '0 12px 28px -8px rgba(0, 0, 0, 0.10)',
  'shadow-xl': '0 20px 48px -12px rgba(0, 0, 0, 0.14)',
  'shadow-glow': '0 0 0 1px var(--border-active)',
  'shadow-sheet': '0 -4px 24px rgba(0, 0, 0, 0.08)',
};

export const darkColors = {
  // Backgrounds — layered surfaces (soft graphite, not pure black)
  'bg-primary': '#10161E',            // Main app background
  'bg-secondary': '#18212C',          // Primary surface / cards
  'bg-tertiary': '#1E2A38',           // Secondary surface / grouped content
  'bg-quaternary': '#243242',         // Tertiary surface / dividers
  'bg-card': '#18212C',               // Card background
  'bg-card-hover': '#1E2A38',         // Card hover
  'bg-elevated': '#18212C',           // Elevated surfaces (modals, sheets)
  'bg-input': '#141D27',              // Input background
  'bg-surface': '#141D27',            // Generic surface
  'bg-hover': 'rgba(255, 255, 255, 0.05)',  // Hover overlay
  'bg-muted': '#141D27',              // Muted surface
  'bg-sidebar': '#0C131A',            // Sidebar background
  'bg-glass': 'rgba(16, 22, 30, 0.88)',      // Glassmorphism
  'bg-glass-strong': 'rgba(16, 22, 30, 0.96)',
  'bg-header': 'rgba(16, 22, 30, 0.92)',

  // Borders
  'border-primary': 'rgba(147, 163, 181, 0.18)',
  'border-secondary': 'rgba(147, 163, 181, 0.08)',
  'border-hover': 'rgba(147, 163, 181, 0.35)',
  'border-active': 'rgba(77, 182, 255, 0.6)',
  'border-card': 'rgba(147, 163, 181, 0.12)',

  // Text
  'text-primary': '#EEF3FA',
  'text-secondary': '#93A3B5',
  'text-tertiary': '#6D7D8E',
  'text-muted': '#6D7D8E',
  'text-dim': '#536273',
  'text-inverse': '#10161E',

  // Accent - Platinum-softened Apple Blue (primary accent only; nav/brand use restrained platinum)
  'accent-primary': '#4DB6FF',
  'accent-primary-hover': '#6DC6FF',
  'accent-secondary': '#64D2FF',
  'accent-secondary-hover': '#8ADBFF',
  'accent-solid': '#3A9EE0',
  'accent-solid-hover': '#2A8ACC',
  'accent-muted': 'rgba(77, 182, 255, 0.14)',
  'accent-subtle': 'rgba(77, 182, 255, 0.06)',
  'accent': 'var(--accent-primary)',
  'accent-hover': 'var(--accent-primary-hover)',

  /* Platinum / metal tone palette - used for icons, outlines, subtle fills */
  'platinum-100': '#FAFAFC',
  'platinum-200': '#E4E5E9',
  'platinum-300': '#C9CBD1',
  'platinum-400': '#A6A8B0',
  'platinum-500': '#83858D',
  'platinum-600': '#5F6168',
  'platinum-800': '#2A2C31',
  'metal-ink': '#0B0B0D',
  'metal-gradient': 'linear-gradient(135deg, #ffffff 0%, #d9dbe0 20%, #a4a7af 42%, #f1f2f4 56%, #b9bcc3 74%, #8a8d95 100%)',
  'metal-gradient-hover': 'linear-gradient(135deg, #ffffff 0%, #e7e8ec 20%, #b2b5bd 42%, #fafbfc 56%, #c8cad0 74%, #979aa2 100%)',
  'metal-gradient-soft': 'linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.05) 45%, rgba(255, 255, 255, 0.12) 100%)',
  'metal-text': 'linear-gradient(120deg, #ffffff 0%, #cfd1d6 30%, #8f9299 50%, #f2f3f5 68%, #b6b8bf 100%)',

  // Semantic colors
  'success': '#3DD66E',
  'success-dark': '#2EB85A',
  'success-soft': 'rgba(61, 214, 110, 0.14)',
  'warning': '#FFB340',
  'warning-dark': '#E69E00',
  'warning-soft': 'rgba(255, 179, 64, 0.14)',
  'error': '#FF5A4F',
  'error-dark': '#E04A3F',
  'error-soft': 'rgba(255, 90, 79, 0.14)',

  // Economics
  'econ-positive': '#3DD66E',
  'econ-positive-soft': 'rgba(61, 214, 110, 0.14)',
  'econ-positive-line': 'rgba(61, 214, 110, 0.32)',
  'econ-negative': '#FF5A4F',
  'econ-negative-soft': 'rgba(255, 90, 79, 0.14)',
  'econ-negative-line': 'rgba(255, 90, 79, 0.32)',

  // Gradients
  'gradient-primary': 'linear-gradient(135deg, #4DB6FF 0%, #3A9EE0 100%)',
  'gradient-primary-reverse': 'linear-gradient(135deg, #3A9EE0 0%, #4DB6FF 100%)',
  'gradient-subtle': 'linear-gradient(180deg, rgba(77, 182, 255, 0.06) 0%, transparent 100%)',
  'gradient-glass': 'linear-gradient(180deg, rgba(16,22,30,0.9) 0%, rgba(16,22,30,0.7) 100%)',
  'gradient-card': 'linear-gradient(180deg, rgba(255,255,255,0.02) 0%, transparent 100%)',
  'gradient-hero': 'linear-gradient(135deg, #4DB6FF 0%, #3A9EE0 55%, #6D6AFC 100%)',

  // Shadows
  'shadow-xs': '0 0.5px 1px rgba(0, 0, 0, 0.3)',
  'shadow-sm': '0 1px 2px rgba(0, 0, 0, 0.35)',
  'shadow-md': '0 4px 16px rgba(0, 0, 0, 0.4)',
  'shadow-lg': '0 12px 40px rgba(0, 0, 0, 0.5)',
  'shadow-xl': '0 20px 60px rgba(0, 0, 0, 0.6)',
  'shadow-glow': '0 0 0 1px var(--border-active)',
  'shadow-sheet': '0 -4px 24px rgba(0, 0, 0, 0.4)',
};

// ============================================================
// TYPOGRAPHY SYSTEM
// ============================================================

export const fontFamily = {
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
  ].join(', '),
  mono: [
    'ui-monospace',
    'SFMono-Regular',
    'Menlo',
    'Consolas',
    'monospace',
  ].join(', '),
};

export const fontSize = {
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

  // Section titles
  'section-title': ['0.875rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.08em', textTransform: 'uppercase' }],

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
};

// ============================================================
// SPACING SYSTEM (4px base)
// ============================================================

export const spacing = {
  '0': '0',
  '1': '4px',
  '2': '8px',
  '3': '12px',
  '4': '16px',
  '5': '20px',
  '6': '24px',
  '7': '28px',
  '8': '32px',
  '9': '36px',
  '10': '40px',
  '11': '44px',
  '12': '48px',
  '14': '56px',
  '16': '64px',
  '20': '80px',
  '24': '96px',
  '28': '112px',
  '32': '128px',
};

// ============================================================
// RADIUS SYSTEM
// ============================================================

export const borderRadius = {
  'xs': '4px',        // Badges, small chips
  'sm': '8px',        // Buttons, inputs (compact)
  'md': '10px',       // Default inputs, selects
  'lg': '12px',       // Standard cards, modals
  'xl': '16px',       // Large cards, sheets
  '2xl': '20px',      // Bottom sheets, large surfaces
  '3xl': '24px',      // Hero cards
  '4xl': '28px',      // Full-screen modals
  'full': '9999px',   // Pills, avatars
};

// ============================================================
// SHADOW SYSTEM
// ============================================================

export const boxShadow = {
  'xs': 'var(--shadow-xs)',
  'sm': 'var(--shadow-sm)',
  'md': 'var(--shadow-md)',
  'lg': 'var(--shadow-lg)',
  'xl': 'var(--shadow-xl)',
  'glow': 'var(--shadow-glow)',
  'sheet': 'var(--shadow-sheet)',
};

// ============================================================
// TRANSITION SYSTEM
// ============================================================

export const transitionDuration = {
  'instant': '0ms',
  'fast': '120ms',
  'base': '180ms',
  'slow': '280ms',
  'spring': '420ms',
};

export const transitionTimingFunction = {
  'spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
  'ease-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
  'ease-in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
};

// ============================================================
// Z-INDEX SYSTEM
// ============================================================

export const zIndex = {
  'base': '0',
  'dropdown': '100',
  'sticky': '200',
  'modal-backdrop': '300',
  'modal': '400',
  'popover': '500',
  'tooltip': '600',
  'toast': '700',
  'navbar': '1000',
  'tabbar': '1001',
  'sheet': '1100',
  'alert': '1200',
  'call': '2000',
};

// ============================================================
// ICON SIZES & STROKE
// ============================================================

export const icon = {
  sizes: {
    'xs': '12px',   // Inline with caption
    'sm': '16px',   // Inline with body-sm
    'md': '20px',   // Standard UI (buttons, tabs)
    'lg': '24px',   // Page headers, cards
    'xl': '28px',   // Hero sections
    '2xl': '32px',  // Large features
  },
  strokeWidth: {
    'thin': '1.5',
    'regular': '1.8',
    'medium': '2',
    'bold': '2.5',
  },
};

// ============================================================
// BREAKPOINTS
// ============================================================

export const screens = {
  'xs': '480px',
  'sm': '640px',
  'md': '768px',
  'lg': '1024px',
  'xl': '1280px',
  '2xl': '1536px',
};

// ============================================================
// COMPONENT TOKENS (for direct use in components)
// ============================================================

export const componentTokens = {
  button: {
    height: {
      sm: '36px',
      md: '44px',
      lg: '50px',
    },
    padding: {
      sm: '0 12px',
      md: '0 16px',
      lg: '0 24px',
    },
    fontSize: {
      sm: '13px',
      md: '15px',
      lg: '17px',
    },
    fontWeight: '600',
    borderRadius: '12px', // md
  },
  input: {
    height: '44px',
    padding: '0 16px',
    fontSize: '17px',
    borderRadius: '12px', // md
  },
  card: {
    padding: {
      sm: '12px',
      md: '16px',
      lg: '20px',
    },
    borderRadius: '16px', // xl
  },
  sheet: {
    borderRadius: '20px', // 2xl
    handleSize: '36px x 5px',
  },
  tabbar: {
    height: '49px',
    iconSize: '23px',
    labelSize: '10px',
  },
  navbar: {
    height: '44px',
    largeTitleSize: '34px',
    titleSize: '17px',
  },
};