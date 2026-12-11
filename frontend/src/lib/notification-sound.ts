// Notification sound utility using shared Web Audio API context
import { getSharedAudioContext } from './shared-audio';

export function playNotificationSound() {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return; // No user gesture yet — skip sound silently

    // Pleasant notification chime - 2 notes
    const now = ctx.currentTime;

    // Note 1
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now); // A5
    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    // Note 2 (higher, delayed)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1174.66, now + 0.15); // D6
    gain2.gain.setValueAtTime(0, now);
    gain2.gain.setValueAtTime(0.25, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.15);
    osc2.stop(now + 0.5);
  } catch {
    // Audio playback not available
  }
}

export function playMessageSound() {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return; // No user gesture yet — skip sound silently

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now); // C6
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  } catch {
    // Audio playback not available
  }
}

export function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

export function showBrowserNotification(title: string, body: string) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const options: NotificationOptions & { renotify?: boolean } = {
        body,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'crm-notification',
        renotify: true,
      };
      new Notification(title, options as NotificationOptions);
    } catch {
      // Notification not supported in this context
    }
  }
}

// Reminder alarm — louder, repeated 3-note chime so it is hard to miss
export function playReminderSound() {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return; // No user gesture yet — skip sound silently

    const start = ctx.currentTime;
    const notes = [987.77, 1318.51, 1567.98]; // B5, E6, G6
    for (let rep = 0; rep < 3; rep++) {
      notes.forEach((freq, i) => {
        const t = start + rep * 0.9 + i * 0.18;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.45, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }
  } catch {
    // Audio playback not available
  }
}
