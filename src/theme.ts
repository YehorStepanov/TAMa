// Colors and dimensions for AHOJ.
export const colors = {
  bg: '#C9D8E6', // starting color for the gradient background (also shown while screens open)
  gradient: ['#D6E2EE', '#A9C0D6', '#8393C0'] as const, // light blue → blue → lilac
  surface: '#FFFFFF',
  glass: 'rgba(255,255,255,0.66)', // "glass" cards: translucent white over the background
  glassBorder: 'rgba(255,255,255,0.9)',
  onPrimary: '#FFFFFF', // text on colored buttons
  text: '#16212C',
  muted: '#33455A',
  primary: '#4B5FC9', // blue: primary buttons and active elements
  border: 'rgba(255,255,255,0.7)',
  outline: 'rgba(22,33,44,0.35)',
  success: '#1F9D55',
  successBg: '#DDF5E7',
  successText: '#14703C',
danger: '#C0392B', // remove / delete
  accent: '#854D0E', // warm amber text for "happening now"
  accentBg: '#FEF3C7', // soft gold background for "happening now"
  night: '#161C21', // dark background for the photo viewer
  tint: '#E4E9F7', // thumbnail background when the cover photo is missing
  sand: '#E9E1D0',
  sandText: '#4A3F2A',
};

// Dimensions designed for one-handed use: no touch target smaller than 48 px.
export const sizes = {
  margin: 14,
  gap: 12,
  radius: 20,
  buttonPrimary: 56,
  buttonSecondary: 48,
  input: 52,
  minTouch: 48,
  navHeight: 68, // floating bottom bar
  navBottom: 14,
  navSide: 36,
};

// Shape style across the app. true = sharp corners ("boxy" style); false = rounded corners.
export const BOXY = false;
export const r = (n: number): number => (BOXY ? 0 : n);