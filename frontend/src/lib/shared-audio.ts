/**
 * Shared AudioContext singleton — avoids Chrome's "AudioContext was not allowed to start" warning.
 *
 * The AudioContext is created lazily on first use and resumed automatically
 * on user gesture (click/touch/keydown). This ensures:
 * 1. No console warning about autoplay policy
 * 2. Single context shared across ringtone, ring-back, and notification sounds
 * 3. Better performance on notebooks (no repeated context creation)
 */

let sharedCtx: AudioContext | null = null;
let gestureListenerAdded = false;
let hasHadUserGesture = false;

function addGestureListeners() {
  if (gestureListenerAdded || typeof document === 'undefined') return;
  gestureListenerAdded = true;

  const onGesture = () => {
    hasHadUserGesture = true;
    if (sharedCtx && sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
  };

  // Resume on any user gesture — these cover all autoplay-unblock scenarios
  document.addEventListener('click', onGesture, {
    capture: true,
    passive: true,
  });
  document.addEventListener('touchstart', onGesture, {
    capture: true,
    passive: true,
  });
  document.addEventListener('keydown', onGesture, {
    capture: true,
    passive: true,
  });
}

// Start listening for gestures immediately on import
if (typeof document !== 'undefined') {
  addGestureListeners();
}

/**
 * Returns the shared AudioContext, or null if no user gesture has happened yet.
 * This prevents Chrome's "AudioContext was not allowed to start" warning.
 * After the first click/touch/keydown, it will always return a valid context.
 */
export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  // Don't create AudioContext before user gesture — Chrome will warn
  if (!hasHadUserGesture) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    sharedCtx = new Ctor();
  }

  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }

  return sharedCtx;
}

/**
 * Ensure audio is ready — call this from a click handler to guarantee
 * the AudioContext is running before we need to play sounds.
 */
export function ensureAudioReady(): void {
  try {
    getSharedAudioContext();
  } catch {
    // SSR or other environment without AudioContext
  }
}
