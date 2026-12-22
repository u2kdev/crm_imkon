'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { usePhone } from '@/contexts/PhoneContext';
import { useT } from '@/contexts/LangContext';
import { cn } from '@/lib/utils';
import {
  Mic,
  MicOff,
  LayoutGrid,
  Volume2,
  VolumeX,
  PauseCircle,
  PlayCircle,
  Phone,
  X,
  Hash,
  Star,
  Loader2,
  AlertCircle,
  CheckCircle,
  PhoneOff,
} from 'lucide-react';

const DTMF_KEYS = [
  { key: '1', label: '' },
  { key: '2', label: 'ABC' },
  { key: '3', label: 'DEF' },
  { key: '4', label: 'GHI' },
  { key: '5', label: 'JKL' },
  { key: '6', label: 'MNO' },
  { key: '7', label: 'PQRS' },
  { key: '8', label: 'TUV' },
  { key: '9', label: 'WXYZ' },
  { key: '*', label: '' },
  { key: '0', label: '+' },
  { key: '#', label: '' },
];

export function IOSCallLayer() {
  const {
    callState,
    callNumber,
    callLeadName,
    callDuration,
    isMuted,
    isHeld,
    speakerOn,
    incomingCalls,
    answerIncoming,
    rejectIncoming,
    hangup,
    toggleMute,
    holdCall,
    unholdCall,
    sendDTMF,
    setSpeaker,
    requestMicAccess,
    callError,
  } = usePhone();
  const t = useT();

  const [showKeypad, setShowKeypad] = useState(false);
  const [dtmfBuffer, setDtmfBuffer] = useState('');
  const [micPermissionState, setMicPermissionState] = useState<'idle' | 'requesting' | 'denied'>('idle');
  const [speakerAvailable, setSpeakerAvailable] = useState(false);
  const keypadRef = useRef<HTMLDivElement>(null);

  // Check speaker availability
  useEffect(() => {
    const check = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const speakers = devices.filter((d) => d.kind === 'audiooutput');
        setSpeakerAvailable(speakers.length > 1 && typeof HTMLAudioElement.prototype.setSinkId === 'function');
      } catch {
        setSpeakerAvailable(false);
      }
    };
    check();
  }, []);

  // Handle incoming call mic preflight on mobile
  const handleAnswerIncoming = useCallback(async () => {
    // On mobile, request mic permission first if not already granted
    if (typeof window !== 'undefined' && /Mobi|Android/i.test(navigator.userAgent)) {
      setMicPermissionState('requesting');
      const result = await requestMicAccess();
      if (!result.granted) {
        setMicPermissionState('denied');
        return;
      }
    }
    setMicPermissionState('idle');
    answerIncoming();
  }, [answerIncoming, requestMicAccess]);

  // Format duration mm:ss
  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // No call active
  if (callState === 'idle' && incomingCalls.length === 0) {
    return null;
  }

  // Incoming call screen
  if (incomingCalls.length > 0 && callState !== 'active') {
    const currentCall = incomingCalls[0];
    const isMicDenied = micPermissionState === 'denied';

    return (
      <div
        className={cn(
          'fixed inset-0 z-[2000] ios-safe-top ios-safe-bottom',
          'flex flex-col items-center justify-center',
          'bg-black/90 backdrop-blur-sm'
        )}
        role="dialog"
        aria-modal="true"
        aria-label={t('phone_incoming_title') || 'Kiruvchi qo\'ng\'iroq'}
      >
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          {/* Avatar/Monogram */}
          <div className="w-32 h-32 rounded-full bg-[var(--ios-bg-surface)] flex items-center justify-center mb-6 border border-[var(--ios-border-primary)]">
            {callLeadName ? (
              <span className="text-4xl font-bold text-[var(--ios-accent-primary)]">
                {callLeadName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <Phone className="h-16 w-16 text-[var(--ios-text-muted)]" strokeWidth={1.5} />
            )}
          </div>

          {/* Name/Number */}
          <div className="mb-2">
            <h1 className="text-2xl font-semibold text-white mb-1">
              {callLeadName || t('phone_unknown_caller') || 'Noma\'lum'}
            </h1>
            <p className="text-lg text-[var(--ios-text-secondary)]">
              {currentCall.number}
            </p>
          </div>

          {/* Status */}
          <p className="text-sm text-[var(--ios-text-muted)] mb-8">
            {t('phone_incoming_status') || 'Kiruvchi qo\'ng\'iroq...'}
          </p>

          {/* Mic permission denied alert */}
          {isMicDenied && (
            <div className="mb-6 p-4 rounded-xl bg-[var(--ios-error)]/20 border border-[var(--ios-error)]/30 text-center max-w-xs">
              <AlertCircle className="h-5 w-5 text-[var(--ios-error)] mx-auto mb-2" />
              <p className="text-sm text-[var(--ios-error)]">
                {t('phone_mic_denied') || 'Mikrofon ruxsati berilmagan. Iltimos, sozlamalardan ruxsat bering.'}
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-8">
            {/* Reject */}
            <button
              onClick={() => rejectIncoming()}
              className={cn(
                'w-16 h-16 rounded-full flex items-center justify-center transition-transform active:scale-95',
                'bg-[var(--ios-error)] text-white shadow-lg'
              )}
              aria-label={t('phone_reject') || 'Rad etish'}
              disabled={isMicDenied}
            >
              <PhoneOff className="h-8 w-8" strokeWidth={2} />
            </button>

            {/* Answer */}
            <button
              onClick={handleAnswerIncoming}
              className={cn(
                'w-16 h-16 rounded-full flex items-center justify-center transition-transform active:scale-95',
                'bg-[var(--ios-success)] text-white shadow-lg'
              )}
              aria-label={t('phone_answer') || 'Javob berish'}
            >
              <Phone className="h-8 w-8" strokeWidth={2} />
            </button>
          </div>

          {/* Multiple calls indicator */}
          {incomingCalls.length > 1 && (
            <p className="mt-6 text-sm text-[var(--ios-text-muted)]">
              {t('phone_multiple_calls')
                .replace('{current}', '1')
                .replace('{total}', String(incomingCalls.length)) || `Qo'ng'iroq 1 / ${incomingCalls.length}`}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Outgoing / Connecting / Ringing screen
  if (callState === 'connecting' || callState === 'ringing') {
    const isConnecting = callState === 'connecting';
    const statusText = isConnecting
      ? t('phone_connecting') || 'Qo\'ng\'iroq qilinmoqda...'
      : t('phone_ringing') || 'Ulanmoqda...';

    return (
      <div
        className={cn(
          'fixed inset-0 z-[2000] ios-safe-top ios-safe-bottom',
          'flex flex-col items-center justify-center',
          'bg-black/90 backdrop-blur-sm'
        )}
        role="dialog"
        aria-modal="true"
        aria-label={t('phone_outgoing_title') || 'Chiquvchi qo\'ng\'iroq'}
      >
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <div className="w-32 h-32 rounded-full bg-[var(--ios-bg-surface)] flex items-center justify-center mb-6 border border-[var(--ios-border-primary)]">
            {callLeadName ? (
              <span className="text-4xl font-bold text-[var(--ios-accent-primary)]">
                {callLeadName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <Phone className="h-16 w-16 text-[var(--ios-text-muted)]" strokeWidth={1.5} />
            )}
          </div>

          <div className="mb-2">
            <h1 className="text-2xl font-semibold text-white mb-1">
              {callLeadName || callNumber}
            </h1>
            <p className="text-lg text-[var(--ios-text-secondary)]">{callNumber}</p>
          </div>

          <p className="text-sm text-[var(--ios-text-muted)] mb-8 animate-pulse">{statusText}</p>

          {callError && (
            <div className="mb-6 p-4 rounded-xl bg-[var(--ios-error)]/20 border border-[var(--ios-error)]/30 text-center max-w-xs">
              <AlertCircle className="h-5 w-5 text-[var(--ios-error)] mx-auto mb-2" />
              <p className="text-sm text-[var(--ios-error)]">{callError}</p>
            </div>
          )}

          <button
            onClick={hangup}
            className="w-16 h-16 rounded-full bg-[var(--ios-error)] text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
            aria-label={t('phone_cancel') || 'Bekor qilish'}
          >
            <PhoneOff className="h-8 w-8" strokeWidth={2} />
          </button>
        </div>
      </div>
    );
  }

  // Active call screen
  if (callState === 'active') {
    const handleDTMF = (key: string) => {
      sendDTMF(key);
      setDtmfBuffer((prev) => prev + key);
    };

    return (
      <div
        className={cn(
          'fixed inset-0 z-[2000] ios-safe-top ios-safe-bottom',
          'flex flex-col',
          'bg-black/95 backdrop-blur-sm'
        )}
        role="dialog"
        aria-modal="true"
        aria-label={t('phone_active_title') || 'Qo\'ng\'iroq davom etmoqda'}
      >
        {/* Header with name/number and duration */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 pb-4 text-center">
          <div className="w-28 h-28 rounded-full bg-[var(--ios-bg-surface)] flex items-center justify-center mb-4 border border-[var(--ios-border-primary)]">
            {callLeadName ? (
              <span className="text-5xl font-bold text-[var(--ios-accent-primary)]">
                {callLeadName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <Phone className="h-14 w-14 text-[var(--ios-text-muted)]" strokeWidth={1.5} />
            )}
          </div>

          <div className="mb-1">
            <h1 className="text-2xl font-semibold text-white mb-1">
              {callLeadName || callNumber}
            </h1>
            <p className="text-lg text-[var(--ios-text-secondary)]">{callNumber}</p>
          </div>

          <p className="text-3xl font-mono tabular-nums text-white font-light">
            {formatDuration(callDuration)}
          </p>

          {isHeld && (
            <p className="mt-2 text-sm text-[var(--ios-warning)] animate-pulse">
              {t('phone_on_hold') || 'Kutish rejimida'}
            </p>
          )}
        </div>

        {/* DTMF Buffer display */}
        {(showKeypad || dtmfBuffer) && (
          <div className="px-6 pb-2 text-center">
            <p className="text-2xl font-mono tabular-nums text-white tracking-wider font-light">
              {dtmfBuffer || '—'}
            </p>
          </div>
        )}

        {/* Controls Grid */}
        <div className="flex flex-col items-center gap-4 px-6 pb-6">
          {/* Row 1: Mute, Keypad, Speaker */}
          <div className="flex items-center justify-center gap-6">
            <button
              onClick={toggleMute}
              className={cn(
                'w-14 h-14 rounded-full flex items-center justify-center transition',
                isMuted
                  ? 'bg-[var(--ios-error)]/30 text-[var(--ios-error)]'
                  : 'bg-[var(--ios-bg-surface)] text-white border border-[var(--ios-border-primary)]'
              )}
              aria-label={isMuted ? (t('phone_unmute') || 'Ovozni yoqish') : (t('phone_mute') || 'Ovozni o\'chirish')}
              aria-pressed={isMuted}
            >
              {isMuted ? <MicOff className="h-7 w-7" strokeWidth={2} /> : <Mic className="h-7 w-7" strokeWidth={2} />}
            </button>

            <button
              onClick={() => setShowKeypad(!showKeypad)}
              className={cn(
                'w-14 h-14 rounded-full flex items-center justify-center transition',
                showKeypad
                  ? 'bg-[var(--ios-accent-primary)] text-white'
                  : 'bg-[var(--ios-bg-surface)] text-white border border-[var(--ios-border-primary)]'
              )}
              aria-label={showKeypad ? (t('phone_hide_keypad') || 'Yashirish') : (t('phone_show_keypad') || 'Klaviatura')}
              aria-expanded={showKeypad}
            >
              <LayoutGrid className="h-7 w-7" strokeWidth={2} />
            </button>

            {speakerAvailable && (
              <button
                onClick={() => setSpeaker(!speakerOn)}
                className={cn(
                  'w-14 h-14 rounded-full flex items-center justify-center transition',
                  speakerOn
                    ? 'bg-[var(--ios-accent-primary)] text-white'
                    : 'bg-[var(--ios-bg-surface)] text-white border border-[var(--ios-border-primary)]'
                )}
                aria-label={speakerOn ? (t('phone_speaker_off') || 'Dinamikni o\'chirish') : (t('phone_speaker_on') || 'Dinamikni yoqish')}
                aria-pressed={speakerOn}
              >
                {speakerOn ? <Volume2 className="h-7 w-7" strokeWidth={2} /> : <VolumeX className="h-7 w-7" strokeWidth={2} />}
              </button>
            )}

            {!speakerAvailable && <div className="w-14" />}
          </div>

          {/* Row 2: Hold, End Call */}
          <div className="flex items-center justify-center gap-6">
            <button
              onClick={isHeld ? unholdCall : holdCall}
              className={cn(
                'w-14 h-14 rounded-full flex items-center justify-center transition',
                isHeld
                  ? 'bg-[var(--ios-warning)]/30 text-[var(--ios-warning)]'
                  : 'bg-[var(--ios-bg-surface)] text-white border border-[var(--ios-border-primary)]'
              )}
              aria-label={isHeld ? (t('phone_resume') || 'Davom ettirish') : (t('phone_hold') || 'Kutishga qo\'yish')}
              aria-pressed={isHeld}
            >
              {isHeld ? <PlayCircle className="h-7 w-7" strokeWidth={2} /> : <PauseCircle className="h-7 w-7" strokeWidth={2} />}
            </button>

            <button
              onClick={hangup}
              className="w-16 h-16 rounded-full bg-[var(--ios-error)] text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
              aria-label={t('phone_end') || 'Tugatish'}
            >
              <PhoneOff className="h-8 w-8" strokeWidth={2} />
            </button>

            <div className="w-14" />
          </div>
        </div>

        {/* Keypad Overlay */}
        {showKeypad && (
          <div
            ref={keypadRef}
            className="fixed bottom-0 left-0 right-0 z-[2001] ios-safe-bottom animate-slide-up"
            style={{ animation: 'slide-up 0.3s cubic-bezier(0.32, 0.72, 0, 1)' }}
          >
            <div className="bg-[var(--ios-bg-secondary)] border-t border-[var(--ios-border-primary)] rounded-t-2xl p-4 pb-[calc(20px+env(safe-area-inset-bottom,0))]">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-[var(--ios-text-primary)]">{t('phone_keypad') || 'Klaviatura'}</h3>
                <button
                  onClick={() => setShowKeypad(false)}
                  className="w-10 h-10 rounded-full bg-[var(--ios-bg-surface)] flex items-center justify-center text-[var(--ios-text-secondary)]"
                  aria-label={t('phone_hide_keypad') || 'Yashirish'}
                >
                  <X className="h-5 w-5" strokeWidth={2.5} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3" role="grid" aria-label={t('phone_keypad') || 'Klaviatura'}>
                {DTMF_KEYS.map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => handleDTMF(key)}
                    className={cn(
                      'aspect-square rounded-xl flex flex-col items-center justify-center',
                      'bg-[var(--ios-bg-surface)] text-[var(--ios-text-primary)]',
                      'active:scale-95 active:bg-[var(--ios-bg-hover)] transition-transform',
                      'focus-visible:outline-2 focus-visible:outline-[var(--ios-accent-primary)]'
                    )}
                    aria-label={key === '*' ? 'Yulduzcha' : key === '#' ? 'Pesh' : `Raqam ${key}`}
                  >
                    <span className="text-2xl font-light">{key}</span>
                    {label && <span className="text-[10px] text-[var(--ios-text-muted)]">{label}</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}