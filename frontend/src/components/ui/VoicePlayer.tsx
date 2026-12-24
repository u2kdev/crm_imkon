'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause } from 'lucide-react';

interface VoicePlayerProps {
  /** Call record ID – used to auto-discover recording on backend */
  callId: string;
  /** Pre-known recording filename/path (optional) */
  recordingPath?: string | null;
  /** Call duration in seconds (for display before loading) */
  duration?: number;
  /** Timestamp string – shown on the right */
  createdAt?: string;
}

import { getSharedAudioContext } from '@/lib/shared-audio';

const BAR_COUNT = 32;

/** Shared AudioContext for decoding — reuse shared singleton */
let _decoderCtx: AudioContext | null = null;
function getDecoderContext(): AudioContext {
  const shared = getSharedAudioContext();
  if (shared) return shared;
  // Fallback before user gesture
  if (!_decoderCtx || _decoderCtx.state === 'closed') {
    _decoderCtx = new AudioContext();
  }
  return _decoderCtx;
}

/** Generate fake waveform bars from audio buffer */
function computeBars(buffer: AudioBuffer, count: number): number[] {
  const raw = buffer.getChannelData(0);
  const step = Math.floor(raw.length / count);
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let j = 0; j < step; j++) {
      sum += Math.abs(raw[i * step + j]);
    }
    bars.push(sum / step);
  }
  const max = Math.max(...bars, 0.001);
  return bars.map((v) => Math.max(0.08, v / max));
}

/** Static placeholder bars */
function placeholderBars(count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / count;
    return (
      0.15 + 0.6 * Math.abs(Math.sin(t * Math.PI * 3)) + Math.random() * 0.15
    );
  });
}

function formatDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(iso: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VoicePlayer({
  callId,
  recordingPath,
  duration = 0,
  createdAt,
}: VoicePlayerProps) {
  const [state, setState] = useState<
    'idle' | 'loading' | 'ready' | 'playing' | 'error'
  >('idle');
  const [bars, setBars] = useState<number[]>(() => placeholderBars(BAR_COUNT));
  const [progress, setProgress] = useState(0); // 0..1
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDur, setTotalDur] = useState(duration);
  const [fileSize, setFileSize] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const rafRef = useRef<number>(0);
  const barContainerRef = useRef<HTMLDivElement | null>(null);

  // Cleanup
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);
  const fetchAudio = useCallback(async (): Promise<string | null> => {
    const token =
      localStorage.getItem('access_token') ||
      sessionStorage.getItem('access_token');
    const authHeaders: Record<string, string> = {};
    if (token) authHeaders['Authorization'] = `Bearer ${token}`;

    // Build URL
    let filename = '';
    if (recordingPath) {
      filename = recordingPath.split('/').pop() || recordingPath;
    }

    // Try direct URL first, then auto-discovery
    const urls: string[] = [];
    if (filename) {
      urls.push(
        `/api/v1/asterisk/recordings/play/${encodeURIComponent(filename)}`,
      );
    }

    // Auto discover via callId (needs auth)
    try {
      const discoverRes = await fetch(
        `/api/v1/asterisk/recordings/call/${callId}`,
        { headers: authHeaders },
      );
      if (discoverRes.ok) {
        const data = await discoverRes.json();
        if (data.url && !urls.includes(data.url)) {
          urls.unshift(data.url); // prioritize
        }
      }
    } catch {
      // ignore
    }

    for (const url of urls) {
      try {
        // Play endpoint requires auth — pass token via Authorization header only (no URL leak)
        const res = await fetch(url, { headers: authHeaders });
        if (!res.ok) continue;
        const blob = await res.blob();
        if (blob.size <= 44) continue; // Empty WAV header only
        setFileSize(blob.size);
        const blobUrl = URL.createObjectURL(blob);
        blobUrlRef.current = blobUrl;

        // Decode for waveform — use shared AudioContext to avoid browser limit
        try {
          const arrBuf = await blob.arrayBuffer();
          const actx = getDecoderContext();
          const decoded = await actx.decodeAudioData(arrBuf.slice(0));
          setBars(computeBars(decoded, BAR_COUNT));
          setTotalDur(decoded.duration);
        } catch {
          // can't decode, keep placeholder bars
        }

        return blobUrl;
      } catch {
        continue;
      }
    }
    return null;
  }, [callId, recordingPath]);

  /** Animation frame for progress tracking */
  const tick = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      const t = audio.currentTime / (audio.duration || 1);
      setProgress(t);
      setCurrentTime(audio.currentTime);
      rafRef.current = requestAnimationFrame(tick);
    }
  }, []);

  const handleToggle = async () => {
    // Playing → pause
    if (state === 'playing') {
      audioRef.current?.pause();
      cancelAnimationFrame(rafRef.current);
      setState('ready');
      return;
    }

    // Ready → resume
    if (state === 'ready' && audioRef.current && blobUrlRef.current) {
      audioRef.current.play();
      setState('playing');
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    // Error → retry (qayta urinish)
    if (state === 'error') {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
      // fall through to load
    }

    // Idle/Error → load and play
    setState('loading');
    const blobUrl = await fetchAudio();
    if (!blobUrl) {
      setState('error');
      return;
    }

    const audio = new Audio(blobUrl);
    audio.onended = () => {
      setState('ready');
      setProgress(0);
      setCurrentTime(0);
      cancelAnimationFrame(rafRef.current);
    };
    audio.onerror = () => {
      setState('error');
    };
    audio.onloadedmetadata = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setTotalDur(audio.duration);
      }
    };
    audioRef.current = audio;
    audio.play();
    setState('playing');
    rafRef.current = requestAnimationFrame(tick);
  };

  /** Seek on bar click */
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || state === 'idle' || state === 'loading') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = x * (audioRef.current.duration || 0);
    setProgress(x);
    setCurrentTime(audioRef.current.currentTime);
  };

  const isPlaying = state === 'playing';
  const displayDur = isPlaying || state === 'ready' ? currentTime : totalDur;

  return (
    <div className="inline-flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#3A5670] min-w-[220px] max-w-[320px] select-none">
      <button
        onClick={handleToggle}
        disabled={state === 'loading'}
        title={state === 'error' ? 'Qayta urinish' : undefined}
        className="flex-shrink-0 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
      >
        {state === 'loading' ? (
          <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
        ) : state === 'error' ? (
          <span className="text-[var(--econ-negative)] text-[9px] font-bold" title="Yozuv topilmadi yoki yuklab bo'lmadi">!</span>
        ) : isPlaying ? (
          <Pause className="w-4 h-4 text-white fill-white" />
        ) : (
          <Play className="w-4 h-4 text-white fill-white ml-0.5" />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <div
          ref={barContainerRef}
          className="flex items-end gap-[1.5px] h-[28px] cursor-pointer"
          onClick={handleSeek}
        >
          {bars.map((h, i) => {
            const barProgress = i / bars.length;
            const active =
              state === 'playing' || state === 'ready'
                ? barProgress <= progress
                : false;
            return (
              <div
                key={i}
                className="flex-1 rounded-full transition-colors duration-100"
                style={{
                  height: `${Math.max(3, h * 28)}px`,
                  backgroundColor: active
                    ? '#A3E8FB'
                    : 'rgba(255,255,255,0.35)',
                }}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px] text-white/70 font-mono">
            {state === 'error' ? (
              <span className="text-[var(--econ-negative)]">Yozuv topilmadi</span>
            ) : (
              <>
                {formatDur(displayDur)}
                {fileSize > 0 && (
                  <span className="ml-1.5 text-white/50">
                    {formatSize(fileSize)}
                  </span>
                )}
              </>
            )}
          </span>
          {createdAt && (
            <span className="text-[10px] text-white/50">
              {formatTime(createdAt)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
