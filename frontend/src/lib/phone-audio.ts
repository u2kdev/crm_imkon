import { getSharedAudioContext } from '@/lib/shared-audio';

/**
 * BUG-09: audio helpers extracted from PhoneContext so every AudioContext /
 * oscillator created for ringtone, ring-back and silent fallback streams has
 * an explicit cleanup function.
 */

/** Start the incoming-call melody. Returns a cleanup function (idempotent). */
export function startIncomingRingtone(): () => void {
  if (typeof window === 'undefined') return () => {};

  try {
    const ctx = getSharedAudioContext();
    if (ctx) {
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.5;
      masterGain.connect(ctx.destination);

      const phrase1 = [
        { freq: 587.33, dur: 0.11 },
        { freq: 739.99, dur: 0.11 },
        { freq: 880.0, dur: 0.11 },
        { freq: 1174.66, dur: 0.22 },
      ];
      const phrase2 = [
        { freq: 1046.5, dur: 0.11 },
        { freq: 880.0, dur: 0.11 },
        { freq: 783.99, dur: 0.11 },
        { freq: 659.25, dur: 0.28 },
      ];
      const gap = 0.04;
      const phraseGap = 0.12;
      const cyclePause = 1.6;
      const p1Dur = phrase1.reduce((s, n) => s + n.dur + gap, 0);
      const p2Dur = phrase2.reduce((s, n) => s + n.dur + gap, 0);
      const cycleLen = p1Dur + phraseGap + p2Dur + cyclePause;
      let stopped = false;

      const playNote = (
        freq: number,
        dur: number,
        startTime: number,
        accent: boolean,
      ) => {
        const osc = ctx.createOscillator();
        osc.type = accent ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, startTime);
        g.gain.linearRampToValueAtTime(
          accent ? 0.75 : 0.6,
          startTime + 0.025,
        );
        g.gain.exponentialRampToValueAtTime(0.01, startTime + dur);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.05);
        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = freq * 2;
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0, startTime);
        g2.gain.linearRampToValueAtTime(
          accent ? 0.2 : 0.12,
          startTime + 0.025,
        );
        g2.gain.exponentialRampToValueAtTime(0.01, startTime + dur * 0.6);
        osc2.connect(g2);
        g2.connect(masterGain);
        osc2.start(startTime);
        osc2.stop(startTime + dur + 0.05);
        if (accent) {
          const osc3 = ctx.createOscillator();
          osc3.type = 'sine';
          osc3.frequency.value = freq * 1.5;
          const g3 = ctx.createGain();
          g3.gain.setValueAtTime(0, startTime);
          g3.gain.linearRampToValueAtTime(0.1, startTime + 0.03);
          g3.gain.exponentialRampToValueAtTime(0.01, startTime + dur * 0.8);
          osc3.connect(g3);
          g3.connect(masterGain);
          osc3.start(startTime);
          osc3.stop(startTime + dur + 0.05);
        }
      };

      const playRing = () => {
        if (stopped) return;
        let t = ctx.currentTime;
        phrase1.forEach((note, i) => {
          playNote(note.freq, note.dur, t, i === phrase1.length - 1);
          t += note.dur + gap;
        });
        t += phraseGap - gap;
        phrase2.forEach((note, i) => {
          playNote(note.freq, note.dur, t, i === phrase2.length - 1);
          t += note.dur + gap;
        });
      };

      playRing();
      const chimeInterval = setInterval(playRing, cycleLen * 1000);

      return () => {
        if (stopped) return;
        stopped = true;
        clearInterval(chimeInterval);
        try {
          masterGain.disconnect();
        } catch {
          /* */
        }
      };
    }
  } catch {
    /* fall through to audio element fallback */
  }

  try {
    const fallbackAudio = new Audio(
      'data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQ==',
    );
    fallbackAudio.loop = true;
    fallbackAudio.volume = 0.5;
    fallbackAudio.play().catch(() => {});
    return () => {
      fallbackAudio.pause();
      fallbackAudio.currentTime = 0;
    };
  } catch {
    return () => {};
  }
}

/** ITU-T ring-back tone (1s on / 4s off). Returns a cleanup function. */
export function startRingbackTone(): () => void {
  if (typeof window === 'undefined') return () => {};
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return () => {};
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 425;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    let on = true;
    const toggleRing = () => {
      on = !on;
      gain.gain.setValueAtTime(on ? 0.15 : 0, ctx.currentTime);
    };
    let ringTimeout: ReturnType<typeof setTimeout>;
    const scheduleNext = () => {
      const delay = on ? 1000 : 4000;
      ringTimeout = setTimeout(() => {
        toggleRing();
        scheduleNext();
      }, delay);
    };
    scheduleNext();
    let cleaned = false;
    return () => {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(ringTimeout);
      try {
        osc.stop();
        gain.disconnect();
      } catch {
        /* */
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Silent MediaStream fallback used when getUserMedia hangs/fails.
 * The AudioContext is closed on cleanup if it was created just for this stream;
 * the shared singleton context is never closed.
 */
export function createSilentAudioStream(): {
  stream: MediaStream | null;
  cleanup: () => void;
} {
  if (typeof window === 'undefined') return { stream: null, cleanup: () => {} };
  let ownedCtx: AudioContext | null = null;
  try {
    let ctx = getSharedAudioContext();
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      ctx = new Ctor();
      ownedCtx = ctx;
    }
    const dest = ctx.createMediaStreamDestination();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(dest);
    osc.start();
    let cleaned = false;
    return {
      stream: dest.stream,
      cleanup: () => {
        if (cleaned) return;
        cleaned = true;
        try {
          osc.stop();
          osc.disconnect();
          gain.disconnect();
        } catch {
          /* */
        }
        if (ownedCtx) {
          ownedCtx.close().catch(() => {});
          ownedCtx = null;
        }
      },
    };
  } catch {
    if (ownedCtx) {
      ownedCtx.close().catch(() => {});
    }
    return { stream: null, cleanup: () => {} };
  }
}
