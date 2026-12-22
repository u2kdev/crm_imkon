'use client';

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'insecure' | 'not_found' | 'busy';

export interface MicPermissionResult {
  state: MicPermissionState;
  stream?: MediaStream;
  error?: Error;
}

export interface MicCapabilities {
  supported: boolean;
  secureContext: boolean;
  hasGetUserMedia: boolean;
  devices: MediaDeviceInfo[];
}

/**
 * Check if the current context supports microphone access
 */
export async function checkMicCapabilities(): Promise<MicCapabilities> {
  const secureContext = window.isSecureContext;
  const hasGetUserMedia = !!(
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );

  let devices: MediaDeviceInfo[] = [];
  if (hasGetUserMedia) {
    try {
      devices = await navigator.mediaDevices.enumerateDevices();
    } catch {
      // ignore
    }
  }

  return {
    supported: secureContext && hasGetUserMedia,
    secureContext,
    hasGetUserMedia,
    devices: devices.filter((d) => d.kind === 'audioinput'),
  };
}

/**
 * Request microphone access with proper error handling.
 * Must be called from a user gesture (click/touch).
 */
export async function requestMicrophoneAccess(
  constraints: MediaStreamConstraints = {
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    video: false,
  }
): Promise<MicPermissionResult> {
  const caps = await checkMicCapabilities();

  if (!caps.secureContext) {
    return { state: 'insecure', error: new Error('Insecure context') };
  }
  if (!caps.hasGetUserMedia) {
    return { state: 'unsupported', error: new Error('getUserMedia not supported') };
  }
  if (caps.devices.length === 0) {
    return { state: 'not_found', error: new Error('No audio input device') };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return { state: 'granted', stream };
  } catch (err) {
    const error = err as Error;
    let state: MicPermissionState = 'denied';

    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      state = 'denied';
    } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      state = 'not_found';
    } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
      state = 'busy';
    } else if (error.name === 'OverconstrainedError') {
      state = 'denied';
    } else if (error.name === 'SecurityError') {
      state = 'insecure';
    }

    return { state, error };
  }
}

/**
 * Get a user-friendly error message in Uzbek for mic permission state
 */
export function getMicErrorMessage(state: MicPermissionState, t: (key: string) => string): string {
  switch (state) {
    case 'denied':
      return t('phone_mic_denied') || 'Mikrofon ruxsati berilmagan. Iltimos, brauzer/Telegram sozlamalaridan ruxsat bering va qayta urinib ko\'ring.';
    case 'not_found':
      return t('phone_mic_not_found') || 'Mikrofon topilmadi. Qurilma ulanganligini tekshiring.';
    case 'busy':
      return t('phone_mic_busy') || 'Mikrofon boshqa dastur tomonidan ishlatilmoqda. Yopilgach qayta urinib ko\'ring.';
    case 'insecure':
      return t('phone_mic_insecure') || 'Xavfsiz kontekst emas. HTTPS yoki localhost orqali oching.';
    case 'unsupported':
      return t('phone_mic_unsupported') || 'Brauzer mikrofonni qo\'llab-quvvatlamaydi.';
    default:
      return t('phone_mic_error') || 'Mikrofon xatosi yuz berdi.';
  }
}

/**
 * Stop all tracks in a stream
 */
export function stopMediaStream(stream?: MediaStream): void {
  stream?.getTracks().forEach((track) => track.stop());
}

/**
 * Create a silent audio stream for WebRTC fallback
 */
export function createSilentAudioStream(): MediaStream {
  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start();
  const dest = ctx.createMediaStreamDestination();
  gain.connect(dest);
  return dest.stream;
}