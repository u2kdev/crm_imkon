'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { asteriskApi } from '@/lib/api';
import { useAuthStore } from '@/store';
import {
  getSharedAudioContext,
  ensureAudioReady,
} from '@/lib/shared-audio';
import {
  startIncomingRingtone,
  startRingbackTone,
  createSilentAudioStream,
} from '@/lib/phone-audio';
import { io, Socket } from 'socket.io-client';
import {
  showBrowserNotification,
  requestNotificationPermission,
} from '@/lib/notification-sound';

export type CallState =
  | 'idle'
  | 'incoming'
  | 'connecting'
  | 'ringing'
  | 'active'
  | 'ended'
  | 'error';

export interface QueuedLead {
  id: string;
  name: string;
  phone: string;
}

export interface IncomingCallInfo {
  /** Unique ID for this incoming call (to identify in the array) */
  callId: string;
  number: string;
  session: any;
  ringCleanup?: () => void;
  rejectTimer?: NodeJS.Timeout;
  leadId?: string;
  leadName?: string;
  leadFirstName?: string;
  leadLastName?: string;
  leadCountry?: string;
  leadCountryCode?: string;
  leadJob?: string;
  leadAge?: number;
  leadStatus?: string;
  activeCallRecordId?: string | null;
}

export interface LastEndedCallInfo {
  leadId: string | null;
  leadName: string | null;
  number: string;
  duration: number;
  recordId: string | null;
  endedAt: number;
  failReason?: string;
}

export interface PendingLeadCreation {
  phone: string;
  callDuration: number;
}

const CONTACT_TOKEN_LENGTH = 8;
const CONTACT_TOKEN_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const RE_REGISTER_WAIT_MS = 3000;
/** Must match the AMI Originate Timeout in AsteriskService.originateCall */
const CONNECT_TIMEOUT_MS = 15000;

/**
 * Random SIP contact user that identifies this tab's registration, so the
 * backend can send the AMI callback to this exact tab (not another tab,
 * device or a dead WebSocket registered on the same extension).
 */
function createContactToken(): string {
  const bytes = new Uint8Array(CONTACT_TOKEN_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(
    bytes,
    (b) => CONTACT_TOKEN_ALPHABET[b % CONTACT_TOKEN_ALPHABET.length],
  ).join('');
}

interface PhoneContextValue {
  // Connection
  isConnecting: boolean;
  isConnected: boolean;
  isRegistered: boolean;
  connectionError: string | null;
  sipExtension: string | null;

  // Call state
  callState: CallState;
  callNumber: string;
  callLeadId: string | null;
  callLeadName: string | null;
  callLeadFirstName: string | null;
  callLeadLastName: string | null;
  callLeadCountry: string | null;
  callLeadCountryCode: string | null;
  callLeadJob: string | null;
  callLeadAge: number | null;
  callRecordId: string | null;
  callDuration: number;
  callError: string | null;
  isMuted: boolean;
  isHeld: boolean;

  // Incoming call(s) — multiple simultaneous calls supported
  incomingCalls: IncomingCallInfo[];
  /** @deprecated Use incomingCalls[0] instead */
  incomingCall: IncomingCallInfo | null;
  answerIncoming: (callId?: string) => void;
  rejectIncoming: (callId?: string) => void;

  // Post-call
  lastEndedCall: LastEndedCallInfo | null;
  clearLastEndedCall: () => void;

  // Dialer UI state
  isDialerOpen: boolean;
  openDialer: () => void;
  closeDialer: () => void;

  // Auto-dialer queue
  callQueue: QueuedLead[];
  isAutoDialing: boolean;
  addToQueue: (leads: QueuedLead[]) => void;
  removeFromQueue: (leadId: string) => void;
  clearQueue: () => void;
  startAutoDialer: () => void;
  stopAutoDialer: () => void;
  skipCurrent: () => void;

  // Actions
  call: (
    number: string,
    leadId?: string,
    leadName?: string,
    leadMeta?: {
      firstName?: string;
      lastName?: string;
      country?: string;
      countryCode?: string;
      job?: string;
      age?: number;
    },
  ) => Promise<void>;
  hangup: () => void;
  sendDTMF: (digit: string) => void;
  toggleMute: () => void;
  holdCall: () => void;
  unholdCall: () => void;
  reconnect: () => Promise<void>;

  // Speaker (mobile)
  speakerOn: boolean;
  setSpeaker: (enabled: boolean) => void;

  // Mobile mic preflight
  requestMicAccess: () => Promise<{ granted: boolean; error?: string }>;
}

const PhoneContext = createContext<PhoneContextValue | null>(null);

export function usePhone(): PhoneContextValue {
  const ctx = useContext(PhoneContext);
  if (!ctx) {
    throw new Error('usePhone must be used within <PhoneProvider>');
  }
  return ctx;
}

export function usePhoneOptional(): PhoneContextValue | null {
  return useContext(PhoneContext);
}

interface PhoneProviderProps {
  children: React.ReactNode;
}

export function PhoneProvider({ children }: PhoneProviderProps) {
  const { user } = useAuthStore();

  // Connection state
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Call state
  const [callState, setCallState] = useState<CallState>('idle');
  const callStateRef = useRef<CallState>('idle');
  // Keep ref in sync with state
  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);
  const [callNumber, setCallNumber] = useState('');
  const [callLeadId, setCallLeadId] = useState<string | null>(null);
  const [callLeadName, setCallLeadName] = useState<string | null>(null);
  const [callLeadFirstName, setCallLeadFirstName] = useState<string | null>(
    null,
  );
  const [callLeadLastName, setCallLeadLastName] = useState<string | null>(null);
  const [callLeadCountry, setCallLeadCountry] = useState<string | null>(null);
  const [callLeadCountryCode, setCallLeadCountryCode] = useState<string | null>(
    null,
  );
  const [callLeadJob, setCallLeadJob] = useState<string | null>(null);
  const [callLeadAge, setCallLeadAge] = useState<number | null>(null);
  const [callRecordId, setCallRecordId] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [callError, setCallError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(false);

  // Incoming calls — array for multiple simultaneous calls
  const [incomingCalls, setIncomingCalls] = useState<IncomingCallInfo[]>([]);

  // A reload or tab close tears down JsSIP and drops the call (operators
  // pressing F5 mid-dial caused ~45% of trunk CANCELs within 5 s). While a call
  // is being set up, rings or is up, ask the browser to confirm leaving.
  const isCallInProgress =
    callState === 'connecting' ||
    callState === 'ringing' ||
    callState === 'active' ||
    incomingCalls.length > 0;
  useEffect(() => {
    if (!isCallInProgress) return;
    const confirmLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, [isCallInProgress]);

  // Post-call
  const [lastEndedCall, setLastEndedCall] = useState<LastEndedCallInfo | null>(
    null,
  );

  // Dialer UI
  const [isDialerOpen, setIsDialerOpen] = useState(false);

  // Auto-dialer queue
  const [callQueue, setCallQueue] = useState<QueuedLead[]>([]);
  const [isAutoDialing, setIsAutoDialing] = useState(false);
  const autoDialRef = useRef(false);
  const autoDialTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Refs
  const uaRef = useRef<any>(null);
  const contactTokenRef = useRef<string>('');
  const connectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const sessionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const durationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const retryTimerRef = useRef<NodeJS.Timeout | null>(null);
  const retryCountRef = useRef(0);
  const isInitializingRef = useRef(false);
  const setupSessionRef = useRef<((session: any) => void) | null>(null);
  const incomingSessionRef = useRef<any>(null);
  const incomingRejectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const incomingRingCleanupRef = useRef<(() => void) | null>(null);
  const callLeadIdRef = useRef<string | null>(null);
  const callLeadNameRef = useRef<string | null>(null);
  const callNumberRef = useRef<string>('');
  const callRecordIdRef = useRef<string | null>(null);
  const callStartTimeRef = useRef<number>(0);
  // BUG-09: always-fresh registration flag (avoids stale closures in callbacks)
  const isRegisteredRef = useRef(false);
  // BUG-09: synchronous source of truth for incoming calls (React 18 batches
  // state updaters, so side effects must not rely on values assigned inside them)
  const incomingCallsRef = useRef<IncomingCallInfo[]>([]);
  // BUG-09: every ad-hoc timeout is tracked and cleared on unmount
  const timeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const reRegTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silentStreamCleanupRef = useRef<(() => void) | null>(null);
  const configRef = useRef<{
    wsUrl: string;
    extension: string;
    password: string;
    domain: string;
    iceServers: RTCIceServer[];
  } | null>(null);

  const setRegisteredState = useCallback((value: boolean) => {
    isRegisteredRef.current = value;
    setIsRegistered(value);
  }, []);

  const updateIncomingCalls = useCallback(
    (updater: (prev: IncomingCallInfo[]) => IncomingCallInfo[]) => {
      const next = updater(incomingCallsRef.current);
      incomingCallsRef.current = next;
      setIncomingCalls(next);
    },
    [],
  );

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timeoutsRef.current.delete(id);
      fn();
    }, ms);
    timeoutsRef.current.add(id);
    return id;
  }, []);

  const cleanupSilentStream = useCallback(() => {
    if (silentStreamCleanupRef.current) {
      try {
        silentStreamCleanupRef.current();
      } catch {
        /* */
      }
      silentStreamCleanupRef.current = null;
    }
  }, []);

  // Faqat operator va rop SIP orqali qo'ng'iroq qabul qiladi
  const allowedRoles = ['operator', 'rop'];
  const shouldConnect = user?.role && allowedRoles.includes(user.role);

  // Create audio element
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.id = 'webrtc-remote-audio';
    audio.style.display = 'none';
    audio.setAttribute('playsinline', '');
    document.body.appendChild(audio);
    audioRef.current = audio;
    return () => {
      audio.remove();
      audioRef.current = null;
    };
  }, []);

  // Listen for outgoing-call-answered event from backend via Socket.IO
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token =
      localStorage.getItem('access_token') ||
      sessionStorage.getItem('access_token');
    if (!token) return;

    const wsUrl = window.location.origin.replace(/:\d+$/, ':3000');
    const sock: Socket = io(wsUrl, {
      auth: { token },
      transports: ['polling', 'websocket'],
    });

    sock.on(
      'call-state-changed',
      (data: { callId?: string; status?: string }) => {
        if (data?.status === 'answered' && callStateRef.current === 'ringing') {
          console.log('[PhoneContext] Remote party answered — starting timer');
          setCallState('active');
          setCallDuration(0);
          callStartTimeRef.current = Date.now();
          if (durationTimerRef.current) clearInterval(durationTimerRef.current);
          durationTimerRef.current = setInterval(
            () => setCallDuration((p) => p + 1),
            1000,
          );
        }
      },
    );

    return () => {
      sock.disconnect();
    };
  }, [user]);

  // Attach remote audio
  const attachRemoteAudio = useCallback((pc: RTCPeerConnection) => {
    // BUG-09: never overwrite JsSIP's handlers; use addEventListener and guard
    // against attaching twice to the same peer connection.
    if ((pc as any).__crmRemoteAudioAttached) return;
    (pc as any).__crmRemoteAudioAttached = true;

    const tryPlayAudio = (source: MediaStream) => {
      if (!audioRef.current) return;
      audioRef.current.srcObject = source;
      audioRef.current.volume = 1.0;
      const p = audioRef.current.play();
      if (p) {
        p.catch(() => {
          const resume = () => {
            audioRef.current?.play().catch(() => {});
            document.removeEventListener('click', resume);
          };
          document.addEventListener('click', resume, { once: true });
        });
      }
    };

    pc.addEventListener('track', (event: RTCTrackEvent) => {
      if (event.streams?.[0]) tryPlayAudio(event.streams[0]);
      else tryPlayAudio(new MediaStream([event.track]));
    });

    pc.addEventListener('iceconnectionstatechange', () => {
      if (
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
      ) {
        const recv = pc
          .getReceivers()
          .find((r: RTCRtpReceiver) => r.track?.kind === 'audio');
        if (recv?.track && audioRef.current && !audioRef.current.srcObject) {
          tryPlayAudio(new MediaStream([recv.track]));
        }
      }
    });

    const existing = pc
      .getReceivers()
      .find((r: RTCRtpReceiver) => r.track?.kind === 'audio');
    if (existing?.track && existing.track.readyState === 'live') {
      tryPlayAudio(new MediaStream([existing.track]));
    }
  }, []);

  // Initialize JsSIP
  const initPhone = useCallback(async () => {
    if (!shouldConnect || typeof window === 'undefined') return;
    if (isInitializingRef.current) return;
    isInitializingRef.current = true;

    setIsConnecting(true);
    setConnectionError(null);

    try {
      const res = await asteriskApi.getWebRTCConfig();
      const config = res.data;
      if (config?.enabled === false) {
        setIsConnecting(false);
        setRegisteredState(false);
        setConnectionError(null);
        isInitializingRef.current = false;
        return;
      }
      if (!config?.wsUrl || !config?.extension || !config?.password) {
        throw new Error('WebRTC konfiguratsiya topilmadi');
      }

      const isSecure =
        typeof window !== 'undefined' && window.location.protocol === 'https:';
      const effectiveWsUrl =
        isSecure && config.wssUrl ? config.wssUrl : config.wsUrl;

      const iceServers: RTCIceServer[] = [];
      if (config.stunServer) iceServers.push(config.stunServer);
      if (config.turnServer) {
        iceServers.push(config.turnServer);
        // Add TCP fallback for restrictive firewalls that block UDP
        const turnUrl = config.turnServer.urls;
        const tcpUrl = turnUrl.includes('?')
          ? turnUrl + '&transport=tcp'
          : turnUrl + '?transport=tcp';
        iceServers.push({
          urls: tcpUrl,
          username: config.turnServer.username,
          credential: config.turnServer.credential,
        });
      }

      configRef.current = { ...config, wsUrl: effectiveWsUrl, iceServers };

      const JsSIPModule = await import('jssip');
      const JsSIP = (JsSIPModule as any).default || JsSIPModule;
      // BUG-09: JsSIP.debug is intentionally not enabled in production

      if (uaRef.current) {
        try {
          uaRef.current.removeAllListeners();
          uaRef.current.stop();
        } catch {
          /* */
        }
        uaRef.current = null;
      }

      const socket = new JsSIP.WebSocketInterface(configRef.current!.wsUrl);
      (socket as any).via_transport = 'WS';
      const contactToken = createContactToken();
      contactTokenRef.current = contactToken;
      const ua = new JsSIP.UA({
        sockets: [socket],
        uri: `sip:${config.extension}@${config.domain}`,
        contact_uri: `sip:${contactToken}@${contactToken}.invalid;transport=ws`,
        password: config.password,
        display_name: user?.fullName || config.extension,
        register: true,
        register_expires: 60,
        session_timers: false,
        connection_recovery_min_interval: 2,
        connection_recovery_max_interval: 10,
      });

      let hasConnectedOnce = false;
      ua.on('connected', () => {
        setIsConnected(true);
        setIsConnecting(false);
        setConnectionError(null);
        retryCountRef.current = 0;

        // JsSIP restored the WebSocket on this same UA (e.g. network change):
        // Asterisk now holds this tab's dead old contact and the new one under
        // the same token, so a callback could go to the dead one. Restart with
        // a fresh token — unless a call is up or ringing, which a restart would drop.
        if (
          hasConnectedOnce &&
          !sessionRef.current &&
          !incomingSessionRef.current
        ) {
          scheduleTimeout(() => initPhone(), 0);
        }
        hasConnectedOnce = true;

        // WebSocket keepalive — prevent Chrome/browser from closing idle WS
        // Re-register every 25s to keep WebSocket active (prevents NAT/proxy timeout)
        if ((ua as any)._wsKeepalive) clearInterval((ua as any)._wsKeepalive);
        (ua as any)._wsKeepalive = setInterval(() => {
          if (ua.isConnected?.()) {
            try {
              ua.register();
            } catch {
              /* */
            }
          } else {
            clearInterval((ua as any)._wsKeepalive);
          }
        }, 25000);
      });

      ua.on('disconnected', () => {
        setIsConnected(false);
        setRegisteredState(false);
        asteriskApi
          .getWebRTCStatus()
          .then((r) => {
            if (r.data?.diagnosis) setConnectionError(r.data.diagnosis);
          })
          .catch(() =>
            setConnectionError("WebSocket serverga ulanib bo'lmadi"),
          );
        // Auto-reconnect: JsSIP o'zi reconnect qiladi, lekin agar 8s ichida
        // ulanmasa, to'liq qayta ishga tushirish
        scheduleTimeout(() => {
          const currentUa = uaRef.current;
          if (currentUa && !currentUa.isConnected?.()) {
            retryCountRef.current = 0;
            isInitializingRef.current = false;
            initPhone();
          }
        }, 8000);
      });

      ua.on('registered', () => {
        setRegisteredState(true);
        setConnectionError(null);
      });

      ua.on('unregistered', () => {
        setRegisteredState(false);
        // Another device may have taken over — keep trying to re-register
        // so when that device logs out, we automatically recover
        const reRegister = () => {
          if (
            uaRef.current &&
            uaRef.current.isConnected?.() &&
            !uaRef.current.isRegistered?.()
          ) {
            try {
              uaRef.current.register();
            } catch {
              /* */
            }
          }
        };
        // Try re-register every 5s (Asterisk remove_existing=yes will handle conflicts)
        if (reRegTimerRef.current) clearInterval(reRegTimerRef.current);
        const reRegTimer = setInterval(() => {
          if (!uaRef.current || uaRef.current.isRegistered?.()) {
            clearInterval(reRegTimer);
            if (reRegTimerRef.current === reRegTimer) reRegTimerRef.current = null;
            return;
          }
          reRegister();
        }, 5000);
        reRegTimerRef.current = reRegTimer;
        // Stop after 5 minutes to avoid infinite loop
        scheduleTimeout(() => {
          clearInterval(reRegTimer);
          if (reRegTimerRef.current === reRegTimer) reRegTimerRef.current = null;
        }, 5 * 60 * 1000);
      });

      ua.on('registrationFailed', (data: any) => {
        setRegisteredState(false);
        const cause = data?.cause || 'Unknown';
        setConnectionError(`Registratsiya xatoligi: ${cause}`);
        // Auto-retry registration after delay (exponential backoff)
        // Don't retry on auth failures (wrong password) — only transient errors
        const noRetry = ['Forbidden', 'Wrong credentials'];
        if (!noRetry.some((r) => cause.includes(r))) {
          const delay = Math.min(
            5000 * Math.pow(1.3, Math.min(retryCountRef.current, 10)),
            60000,
          );
          retryCountRef.current++;
          retryTimerRef.current = setTimeout(() => {
            isInitializingRef.current = false;
            initPhone();
          }, delay);
        }
      });

      ua.on('newRTCSession', (data: any) => {
        const session = data.session;
        if (data.originator === 'remote') {
          // Detect AMI Originate call: when we're in 'connecting' state (outgoing call
          // initiated via AMI), Asterisk calls our extension back. The caller will be
          // our own extension name (e.g. "operator2"). Auto-answer and treat as outgoing.
          const callerUser = session.remote_identity?.uri?.user || '';
          const myExtension = configRef.current?.extension || '';
          // AMI originate detection: if we're in 'connecting' state, this incoming
          // session is almost certainly the AMI callback. Match by extension OR just
          // trust the 'connecting' state — Asterisk may send a different caller ID
          // depending on dialplan (e.g. "s", the dialed number, or the extension).
          const callerMatchesExt =
            callerUser === myExtension ||
            callerUser === myExtension.replace('operator', '') ||
            callerUser === 's';
          const isAmiOriginate =
            callStateRef.current === 'connecting' &&
            (callerMatchesExt || user?.role === 'rop');

          if (isAmiOriginate) {
            console.log(
              '[PhoneContext] AMI Originate callback detected — auto-answering',
            );

            // Attach remote audio BEFORE answer
            session.on('peerconnection', (pcData: any) => {
              console.log('[PhoneContext] AMI: peerconnection created');
              const pc = pcData.peerconnection as RTCPeerConnection;
              attachRemoteAudio(pc);

              // Debug ICE for troubleshooting (addEventListener — never overwrite
              // attachRemoteAudio's iceconnectionstatechange handler)
              if (pc) {
                pc.addEventListener('iceconnectionstatechange', () =>
                  console.log('[AMI] ICE state:', pc.iceConnectionState),
                );
                pc.addEventListener('connectionstatechange', () =>
                  console.log('[AMI] Connection:', pc.connectionState),
                );
                pc.addEventListener(
                  'icecandidate',
                  (ev: RTCPeerConnectionIceEvent) => {
                    if (ev.candidate) {
                      console.log(
                        '[AMI] ICE candidate:',
                        ev.candidate.type,
                        ev.candidate.protocol,
                        ev.candidate.address,
                        ev.candidate.port,
                      );
                    } else {
                      console.log('[AMI] ICE gathering done (null candidate)');
                    }
                  },
                );
              }

              pc.addEventListener('icegatheringstatechange', () => {
                console.log('[AMI] ICE gathering state:', pc.iceGatheringState);
              });
            });

            // ICE gathering timeout: JsSIP uses addEventListener('icecandidate')
            // internally. It emits 'icecandidate' on SESSION with {candidate, ready}.
            // Calling ready() forces JsSIP to stop waiting and send the 200 OK SDP.
            let iceReadyFn: (() => void) | null = null;
            let iceGatherTimer: ReturnType<typeof setTimeout> | null = null;
            session.on('icecandidate', (evt: any) => {
              if (!iceGatherTimer && evt.ready) {
                iceReadyFn = evt.ready;
                iceGatherTimer = scheduleTimeout(() => {
                  iceGatherTimer = null;
                  if (iceReadyFn && sessionRef.current === session) {
                    console.warn(
                      '[PhoneContext] AMI: ICE gathering timeout 2s — forcing 200 OK send',
                    );
                    iceReadyFn();
                    iceReadyFn = null;
                  }
                }, 2000);
              }
            });

            session.on('confirmed', () => {
              console.log(
                '[PhoneContext] AMI: confirmed — operator leg connected, waiting for remote answer',
              );
              // AMI originate: operator auto-answered, Asterisk now dials external number.
              // Show "ringing" state. Timer starts only when remote party answers
              // (signaled via 'outgoing-answered' socket event from backend).
              setCallState('ringing');
              // Ensure audio is attached so operator hears ringback from Asterisk
              const pc = session.connection as RTCPeerConnection | undefined;
              if (pc && audioRef.current && !audioRef.current.srcObject) {
                const recv = pc
                  .getReceivers()
                  .find((r: RTCRtpReceiver) => r.track?.kind === 'audio');
                if (recv?.track) {
                  audioRef.current.srcObject = new MediaStream([recv.track]);
                  audioRef.current.play().catch(() => {});
                }
              }
            });

            let callFinished = false;

            session.on('failed', (e: any) => {
              callFinished = true;
              console.error(
                '[PhoneContext] AMI: call failed:',
                e?.cause || e?.message || 'unknown',
              );
              setCallState('error');
              setCallError(`Qo'ng'iroq xatoligi: ${e?.cause || 'Unknown'}`);
              sessionRef.current = null;
              callRecordIdRef.current = null;
              cleanupSilentStream();
              if (durationTimerRef.current) {
                clearInterval(durationTimerRef.current);
                durationTimerRef.current = null;
              }
              scheduleTimeout(() => {
                setCallState('idle');
                setCallError(null);
              }, 3000);
            });

            session.on('ended', (data: any) => {
              callFinished = true;
              console.log('[PhoneContext] AMI: call ended');
              setCallState('ended');
              if (durationTimerRef.current) {
                clearInterval(durationTimerRef.current);
                durationTimerRef.current = null;
              }
              if (audioRef.current) audioRef.current.srcObject = null;
              cleanupSilentStream();
              const rid = callRecordIdRef.current;
              const dur = callStartTimeRef.current
                ? Math.round((Date.now() - callStartTimeRef.current) / 1000)
                : 0;
              if (rid) {
                asteriskApi
                  .completeCall(rid, {
                    status: dur > 0 ? 'answered' : 'no_answer',
                    duration: dur,
                  })
                  .catch(() => {});
              }
              setLastEndedCall({
                leadId: callLeadIdRef.current,
                leadName: callLeadNameRef.current,
                number: callNumberRef.current,
                duration: dur,
                recordId: rid,
                endedAt: Date.now(),
              });
              sessionRef.current = null;
              callRecordIdRef.current = null;
              callStartTimeRef.current = 0;
              scheduleTimeout(() => {
                setCallState('idle');
                setCallNumber('');
                setCallLeadId(null);
                setCallLeadName(null);
                setCallRecordId(null);
                setCallDuration(0);
                setCallError(null);
                setIsMuted(false);
                setIsHeld(false);
              }, 1500);
            });

            const answerIceServers: RTCIceServer[] = [
              ...(configRef.current?.iceServers || []),
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
            ];

            // Create a silent audio track as last-resort fallback.
            // BUG-09: use tracked helper so oscillator/AudioContext is cleaned up.
            const createSilentStream = (): MediaStream | null => {
              const { stream, cleanup } = createSilentAudioStream();
              if (stream) {
                cleanupSilentStream();
                silentStreamCleanupRef.current = cleanup;
                console.log(
                  '[PhoneContext] AMI: created silent audio fallback',
                );
              }
              return stream;
            };

            const doAnswer = (stream: MediaStream | null) => {
              try {
                console.log(
                  '[PhoneContext] AMI: answering with',
                  stream ? 'audio stream' : 'NO stream (silent fallback)',
                );
                // If no stream at all, create a silent one — this ensures
                // session.answer() doesn't trigger another getUserMedia call
                // that would also hang/fail on this device.
                const effectiveStream = stream || createSilentStream();
                const answerOpts: any = {
                  rtcAnswerConstraints: {
                    offerToReceiveAudio: true,
                    offerToReceiveVideo: false,
                  },
                  pcConfig: {
                    iceServers: answerIceServers,
                    bundlePolicy: 'max-bundle' as RTCBundlePolicy,
                    rtcpMuxPolicy: 'require' as RTCRtcpMuxPolicy,
                    iceCandidatePoolSize: 4,
                    iceTransportPolicy: 'all' as RTCIceTransportPolicy,
                  },
                };
                if (effectiveStream) {
                  answerOpts.mediaStream = effectiveStream;
                } else {
                  // Absolute last resort — let JsSIP try internally
                  answerOpts.mediaConstraints = { audio: true, video: false };
                }
                session.answer(answerOpts);
                sessionRef.current = session;
              } catch (err) {
                console.error('[PhoneContext] AMI auto-answer failed:', err);
                setCallState('error');
                setCallError('Auto-answer xatoligi');
                scheduleTimeout(() => {
                  setCallState('idle');
                  setCallError(null);
                }, 3000);
              }
            };

            // Get microphone with a timeout — on some devices getUserMedia
            // hangs indefinitely (permission dialog hidden, Windows privacy
            // blocking, no microphone). Race with a 3-second timeout.
            console.log(
              '[PhoneContext] AMI: acquiring microphone (3s timeout)...',
            );
            let answered = false;
            const micTimeout = scheduleTimeout(() => {
              if (!answered && !callFinished) {
                answered = true;
                console.warn(
                  '[PhoneContext] AMI: getUserMedia timed out after 3s — answering with silent fallback',
                );
                doAnswer(null);
              }
            }, 3000);

            navigator.mediaDevices
              .getUserMedia({
                audio: {
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                },
                video: false,
              })
              .then((stream) => {
                clearTimeout(micTimeout);
                timeoutsRef.current.delete(micTimeout);
                if (callFinished) {
                  stream.getTracks().forEach((t) => t.stop());
                  return;
                }
                if (!answered) {
                  answered = true;
                  console.log(
                    '[PhoneContext] AMI: microphone acquired, answering...',
                  );
                  doAnswer(stream);
                } else {
                  // Timeout already fired — stop the late stream
                  stream.getTracks().forEach((t) => t.stop());
                }
              })
              .catch((err) => {
                clearTimeout(micTimeout);
                timeoutsRef.current.delete(micTimeout);
                if (!answered && !callFinished) {
                  answered = true;
                  console.warn(
                    '[PhoneContext] AMI: getUserMedia failed:',
                    err.name,
                    err.message,
                    '— answering with silent fallback',
                  );
                  doAnswer(null);
                }
              });
            return;
          }

          // ROP foydalanuvchilari kiruvchi qo'ng'iroqlarni qabul qilmasligi kerak
          // LEKIN: agar ROP o'zi qo'ng'iroq qilgan bo'lsa (connecting state),
          // AMI callback bo'lishi mumkin — uni terminate qilmaslik kerak!
          if (user?.role === 'rop' && callStateRef.current !== 'connecting') {
            try {
              session.terminate();
            } catch {
              /* */
            }
            return;
          }

          // If caller is our own extension but we're NOT in 'connecting' state,
          // this is a forked AMI Originate callback meant for another browser tab.
          // Silently ignore — the tab that initiated the call will auto-answer.
          if (
            callerUser === myExtension &&
            callStateRef.current !== 'connecting'
          ) {
            console.log(
              '[PhoneContext] Ignoring forked AMI callback — not the initiating tab',
            );
            return;
          }

          // Agar operator allaqachon boshqa qo'ng'iroqda bo'lsa — avtomatik rad etish
          if (sessionRef.current) {
            try {
              session.terminate({
                status_code: 486,
                reason_phrase: 'Busy Here',
              });
            } catch {
              /* */
            }
            return;
          }

          // Generate unique callId for this incoming call
          const callId = `ic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

          // Don't auto-answer! Let operator decide
          session.on('peerconnection', (pcData: any) =>
            attachRemoteAudio(pcData.peerconnection),
          );

          // Get caller number
          const remoteNumber =
            session.remote_identity?.uri?.user ||
            session.remote_identity?.display_name ||
            "Noma'lum";

          // When this call ends/fails/cancels — remove it from incomingCalls array
          const removeThisCall = () => {
            const call = incomingCallsRef.current.find(
              (c) => c.callId === callId,
            );
            if (call) {
              if (call.ringCleanup) call.ringCleanup();
              if (call.rejectTimer) clearTimeout(call.rejectTimer);
            }
            if (incomingSessionRef.current === session) {
              incomingSessionRef.current = null;
            }
            const remaining = incomingCallsRef.current.filter(
              (c) => c.callId !== callId,
            );
            updateIncomingCalls(() => remaining);
            // If no more incoming calls and not in active call, set state to idle
            if (remaining.length === 0) {
              setCallState((cs) => (cs === 'incoming' ? 'idle' : cs));
            }
          };

          session.on('ended', removeThisCall);
          session.on('failed', removeThisCall);

          // Start ringtone only for the first incoming call — side effect
          // happens outside the state updater (BUG-09 React 18 batching).
          const ringCleanup =
            incomingCallsRef.current.length === 0
              ? startIncomingRingtone()
              : undefined;

          // Auto-reject timer: 60 seconds (longer since ringall sends to all)
          const rejectTimer = scheduleTimeout(() => {
            try {
              session.terminate();
            } catch {
              /* */
            }
            removeThisCall();
          }, 60000);

          // Create the incoming call entry
          const newCall: IncomingCallInfo = {
            callId,
            number: remoteNumber,
            session,
            ringCleanup,
            rejectTimer,
          };

          // Add to incoming calls array
          incomingSessionRef.current = session;
          updateIncomingCalls((prev) => [...prev, newCall]);
          setCallState('incoming');
          setIsDialerOpen(true);

          // Show browser notification
          showBrowserNotification(
            "Kiruvchi qo'ng'iroq",
            `${remoteNumber} raqamidan qo'ng'iroq`,
          );

          // Lookup lead info and update the call entry
          asteriskApi
            .lookupLead(remoteNumber)
            .then((res) => {
              if (res.data?.found) {
                updateIncomingCalls((prev) =>
                  prev.map((c) =>
                    c.callId === callId
                      ? {
                          ...c,
                          // Use lead's phone from DB as authoritative number
                          // (JsSIP remote_identity may be unreliable via queue routing)
                          number: res.data.phone || c.number,
                          leadId: res.data.id,
                          leadName: res.data.name,
                          leadFirstName: res.data.firstName,
                          leadLastName: res.data.lastName,
                          leadCountry: res.data.country,
                          leadCountryCode: res.data.countryCode,
                          leadJob: res.data.job,
                          leadAge: res.data.age,
                          leadStatus: res.data.status,
                          activeCallRecordId:
                            res.data.activeCallRecordId || null,
                        }
                      : c,
                  ),
                );
              } else if (res.data?.activeCallRecordId) {
                // Even if lead not found, use the existing AMI call record ID
                updateIncomingCalls((prev) =>
                  prev.map((c) =>
                    c.callId === callId
                      ? {
                          ...c,
                          activeCallRecordId: res.data.activeCallRecordId,
                        }
                      : c,
                  ),
                );
              }
            })
            .catch(() => {
              /* non-critical */
            });
        }
      });

      ua.start();
      uaRef.current = ua;

      // Request browser notification permission for incoming calls
      requestNotificationPermission();
    } catch (err: any) {
      setConnectionError(
        err?.response?.data?.message || err.message || 'Telefon ishga tushmadi',
      );
      setIsConnecting(false);
      // Cheksiz retry — telefoniya har doim ulanishga harakat qilishi shart
      const delay = Math.min(
        3000 * Math.pow(1.3, Math.min(retryCountRef.current, 15)),
        60000,
      );
      retryCountRef.current++;
      retryTimerRef.current = setTimeout(() => initPhone(), delay);
    } finally {
      isInitializingRef.current = false;
    }
  }, [
    shouldConnect,
    user?.fullName,
    attachRemoteAudio,
    scheduleTimeout,
    setRegisteredState,
    cleanupSilentStream,
  ]);

  // Setup session handlers
  const setupSession = useCallback(
    (session: any) => {
      sessionRef.current = session;

      // Debug logging for call troubleshooting
      session.on('connecting', () => console.log('[SIP] connecting...'));
      session.on('sending', () => console.log('[SIP] INVITE sending...'));
      session.on('sdp', (data: any) =>
        console.log('[SIP] SDP', data?.type, data?.originator),
      );
      session.on('icecandidate', (e: any) =>
        console.log(
          '[SIP] ICE candidate:',
          e?.candidate?.candidate?.substring(0, 60),
        ),
      );
      session.on('failed', (data: any) =>
        console.log('[SIP] FAILED:', data?.cause, data?.originator),
      );
      session.on('ended', (data: any) =>
        console.log('[SIP] ENDED:', data?.cause, data?.originator),
      );
      session.on('peerconnection', (data: any) => {
        const pc = data?.peerconnection;
        if (pc) {
          // BUG-09: addEventListener so attachRemoteAudio's handlers stay intact
          pc.addEventListener('iceconnectionstatechange', () =>
            console.log('[SIP] ICE state:', pc.iceConnectionState),
          );
          pc.addEventListener('icegatheringstatechange', () =>
            console.log('[SIP] ICE gathering:', pc.iceGatheringState),
          );
          pc.addEventListener('connectionstatechange', () =>
            console.log('[SIP] Connection:', pc.connectionState),
          );
        }
      });

      session.on('progress', () => {
        setCallState('ringing');
        // BUG-09: only start ring-back once (progress can fire multiple times)
        if ((session as any).__ringCleanup) return;
        try {
          if (typeof window !== 'undefined' && !audioRef.current?.srcObject) {
            (session as any).__ringCleanup = startRingbackTone();
          }
        } catch {
          /* */
        }
      });

      session.on('accepted', () => {
        // 'accepted' = Asterisk accepted the call, NOT the remote party
        // Only stop ring-back tone, keep state as 'ringing'
        (session as any).__ringCleanup?.();
      });

      session.on('ended', (data: any) => {
        (session as any).__ringCleanup?.();
        setCallState('ended');
        if (durationTimerRef.current) {
          clearInterval(durationTimerRef.current);
          durationTimerRef.current = null;
        }
        if (audioRef.current) audioRef.current.srcObject = null;
        cleanupSilentStream();

        // Auto-complete call record
        const rid = callRecordIdRef.current;
        const dur = callStartTimeRef.current
          ? Math.round((Date.now() - callStartTimeRef.current) / 1000)
          : 0;
        if (rid) {
          asteriskApi
            .completeCall(rid, {
              status: dur > 0 ? 'answered' : 'no_answer',
              duration: dur,
            })
            .catch(() => {});
        }

        // Save last ended call info for post-call modal
        setLastEndedCall({
          leadId: callLeadIdRef.current,
          leadName: callLeadNameRef.current,
          number: callNumberRef.current,
          duration: dur,
          recordId: rid,
          endedAt: Date.now(),
        });

        sessionRef.current = null;
        callRecordIdRef.current = null;
        callStartTimeRef.current = 0;

        scheduleTimeout(() => {
          setCallState('idle');
          setCallNumber('');
          setCallLeadId(null);
          setCallLeadName(null);
          setCallLeadFirstName(null);
          setCallLeadLastName(null);
          setCallLeadCountry(null);
          setCallLeadCountryCode(null);
          setCallLeadJob(null);
          setCallLeadAge(null);
          setCallRecordId(null);
          setCallDuration(0);
          setCallError(null);
          setIsMuted(false);
          setIsHeld(false);
        }, 1500);
      });

      session.on('failed', (data: any) => {
        (session as any).__ringCleanup?.();
        const cause = data?.cause || 'Unknown';
        const originator = data?.originator || '';
        setCallState('error');
        // User-friendly error messages
        let errorMsg = `Qo'ng'iroq xatoligi: ${cause}`;
        if (
          cause === 'User Denied Media Access' ||
          cause.includes('Permission')
        ) {
          errorMsg = 'Mikrofonga ruxsat bering (brauzer sozlamalarida)';
        } else if (cause === 'Busy') {
          errorMsg = 'Abonent band';
        } else if (cause === 'Rejected' || cause === 'Canceled') {
          errorMsg = "Qo'ng'iroq rad etildi";
        } else if (cause === 'Not Found' || cause === 'Address Incomplete') {
          errorMsg = 'Raqam topilmadi';
        } else if (cause === 'Unavailable') {
          errorMsg = 'Abonent mavjud emas';
        }
        setCallError(errorMsg);
        if (durationTimerRef.current) {
          clearInterval(durationTimerRef.current);
          durationTimerRef.current = null;
        }

        const rid = callRecordIdRef.current;
        if (rid) {
          const failStatus =
            cause === 'Busy'
              ? 'busy'
              : cause === 'Rejected'
                ? 'busy'
                : cause === 'Canceled'
                  ? 'cancelled'
                  : 'failed';
          asteriskApi
            .completeCall(rid, { status: failStatus, duration: 0 })
            .catch(() => {});
        }

        // Save last ended call info for post-call modal (failed calls too)
        const failReason =
          cause === 'Busy'
            ? 'busy'
            : cause === 'Rejected'
              ? 'busy'
              : cause === 'Canceled'
                ? 'cancelled'
                : 'no_answer';
        setLastEndedCall({
          leadId: callLeadIdRef.current,
          leadName: callLeadNameRef.current,
          number: callNumberRef.current,
          duration: 0,
          recordId: rid,
          endedAt: Date.now(),
          failReason,
        });

        sessionRef.current = null;
        callRecordIdRef.current = null;
        callStartTimeRef.current = 0;

        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 2000);
      });

      session.on('peerconnection', (data: any) =>
        attachRemoteAudio(data.peerconnection),
      );
      if (session.connection) attachRemoteAudio(session.connection);

      session.on('confirmed', () => {
        // 'confirmed' = remote party answered, media flowing
        // NOW start callState='active' and timer
        setCallState('active');
        setCallDuration(0);
        callStartTimeRef.current = Date.now();
        if (durationTimerRef.current) clearInterval(durationTimerRef.current);
        durationTimerRef.current = setInterval(
          () => setCallDuration((p) => p + 1),
          1000,
        );

        const pc = session.connection as RTCPeerConnection;
        if (pc && audioRef.current && !audioRef.current.srcObject) {
          const recv = pc
            .getReceivers()
            .find((r: RTCRtpReceiver) => r.track?.kind === 'audio');
          if (recv?.track) {
            audioRef.current.srcObject = new MediaStream([recv.track]);
            audioRef.current.play().catch(() => {});
          } else {
            const streams = (pc as any).getRemoteStreams?.() || [];
            if (streams.length > 0) {
              audioRef.current.srcObject = streams[0];
              audioRef.current.play().catch(() => {});
            }
          }
        }
      });
    },
    [attachRemoteAudio, scheduleTimeout, cleanupSilentStream],
  );

  setupSessionRef.current = setupSession;

  // Init on mount
  useEffect(() => {
    if (shouldConnect) initPhone();

    // Visibility change: tab qaytganda ulanishni tekshirish va kerak bo'lsa reconnect
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && shouldConnect) {
        // Tab ko'rinib qolganda — ulanish holatini tekshirish
        const ua = uaRef.current;
        const isUaConnected = ua && ua.isConnected?.();
        const isUaRegistered = ua && ua.isRegistered?.();
        if (!ua || !isUaConnected || !isUaRegistered) {
          // Telefoniya uzilgan — qayta ulanish
          retryCountRef.current = 0;
          isInitializingRef.current = false;
          if (retryTimerRef.current) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
          }
          initPhone();
        }
      }
    };

    // Online/offline: internet qaytganda reconnect
    const handleOnline = () => {
      if (shouldConnect) {
        retryCountRef.current = 0;
        isInitializingRef.current = false;
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        // Kichik kechikish — network barqaror bo'lishi uchun
        scheduleTimeout(() => initPhone(), 2000);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      // BUG-09: clear every timer/listener/AudioContext created by the provider
      timeoutsRef.current.forEach((id) => clearTimeout(id));
      timeoutsRef.current.clear();
      if (reRegTimerRef.current) {
        clearInterval(reRegTimerRef.current);
        reRegTimerRef.current = null;
      }
      if (connectTimeoutRef.current) {
        clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      // Clean up all incoming calls (side effects outside setState updater)
      const pendingCalls = incomingCallsRef.current;
      for (const call of pendingCalls) {
        if (call.ringCleanup) call.ringCleanup();
        if (call.rejectTimer) clearTimeout(call.rejectTimer);
        try {
          call.session?.terminate();
        } catch {
          /* */
        }
      }
      incomingCallsRef.current = [];
      incomingSessionRef.current = null;
      setIncomingCalls([]);
      cleanupSilentStream();
      if (uaRef.current) {
        if ((uaRef.current as any)._wsKeepalive)
          clearInterval((uaRef.current as any)._wsKeepalive);
        try {
          uaRef.current.removeAllListeners();
          uaRef.current.stop();
        } catch {
          /* */
        }
        uaRef.current = null;
      }
      if (durationTimerRef.current) {
        clearInterval(durationTimerRef.current);
        durationTimerRef.current = null;
      }
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (autoDialTimerRef.current) {
        clearTimeout(autoDialTimerRef.current);
        autoDialTimerRef.current = null;
      }
      if (incomingRejectTimerRef.current) {
        clearTimeout(incomingRejectTimerRef.current);
        incomingRejectTimerRef.current = null;
      }
      if (incomingRingCleanupRef.current) {
        incomingRingCleanupRef.current();
        incomingRingCleanupRef.current = null;
      }
      if (audioRef.current) audioRef.current.srcObject = null;
    };
  }, [shouldConnect]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-dialer: watch for idle state to dial next
  useEffect(() => {
    if (!autoDialRef.current || callQueue.length === 0) return;
    if (callState !== 'idle') return;

    autoDialTimerRef.current = setTimeout(() => {
      if (!autoDialRef.current || callQueue.length === 0) return;
      const next = callQueue[0];
      setCallQueue((q) => q.slice(1));
      makeCallInternal(next.phone, next.id, next.name);
    }, 3000);

    return () => {
      if (autoDialTimerRef.current) {
        clearTimeout(autoDialTimerRef.current);
        autoDialTimerRef.current = null;
      }
    };
  }, [callState, callQueue.length, isAutoDialing]); // eslint-disable-line react-hooks/exhaustive-deps

  // FAST CALL — no pre-flight getUserMedia, fire-and-forget record creation
  const makeCallInternal = useCallback(
    async (
      number: string,
      leadId?: string,
      leadName?: string,
      leadMeta?: {
        firstName?: string;
        lastName?: string;
        country?: string;
        countryCode?: string;
        job?: string;
        age?: number;
      },
    ) => {
      // Prime AudioContext on user gesture (clicking Call button)
      ensureAudioReady();

      const ua = uaRef.current;
      if (!ua) {
        setCallError('Telefon ishga tushmagan. Sahifani yangilang.');
        setCallState('error');
        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 3000);
        return;
      }

      // BUG-09: use the ref / live UA check instead of the stale `isRegistered`
      // closure. Wait for registration inline (no recursive retry).
      if (!isRegisteredRef.current && !ua.isRegistered?.()) {
        try {
          ua.register();
        } catch {
          /* */
        }
        // Give it 2 seconds to register
        setCallState('connecting');
        setCallError(null);
        const ok = await new Promise<boolean>((resolve) => {
          if (ua.isRegistered?.()) {
            resolve(true);
            return;
          }
          let settled = false;
          let timer: ReturnType<typeof setTimeout> | null = null;
          const finish = (value: boolean) => {
            if (settled) return;
            settled = true;
            if (timer) {
              clearTimeout(timer);
              timeoutsRef.current.delete(timer);
            }
            try {
              ua.removeListener?.('registered', onReg);
            } catch {
              /* */
            }
            resolve(value);
          };
          const onReg = () => finish(true);
          ua.once?.('registered', onReg);
          timer = scheduleTimeout(
            () => finish(ua.isRegistered?.() || false),
            2000,
          );
        });
        if (!ok) {
          setCallError("SIP server bilan aloqa yo'q. Internet tekshiring.");
          setCallState('error');
          scheduleTimeout(() => {
            setCallState('idle');
            setCallError(null);
          }, 3000);
          return;
        }
        setRegisteredState(true);
      }

      if (sessionRef.current) {
        setCallError("Boshqa qo'ng'iroq davom etmoqda");
        return;
      }

      // Normalize — comprehensive Uzbek phone number formatting
      let clean = number.replace(/[^0-9+]/g, '');
      if (clean.startsWith('+')) clean = clean.substring(1);
      // Fix double country-code: 998998XXXXXXXXX → 998XXXXXXXXX
      if (clean.startsWith('998998') && clean.length >= 15) {
        clean = clean.substring(3);
      }
      if (clean.startsWith('998') && clean.length === 12) {
        /* already correct: 998XXXXXXXXX */
      } else if (clean.startsWith('8') && clean.length === 10) {
        // 8XXXXXXXXX — old Uzbek trunk prefix: strip 8, add 998
        clean = '998' + clean.substring(1);
      } else if (clean.startsWith('0') && clean.length === 10) {
        // 0XXXXXXXXX — national with leading zero
        clean = '998' + clean.substring(1);
      } else if (clean.length === 9 && !clean.startsWith('0')) {
        // 9-digit local number
        clean = '998' + clean;
      }

      // Phone validation
      if (clean.length < 9) {
        setCallError("Noto'g'ri telefon raqam");
        setCallState('error');
        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 3000);
        return;
      }

      // No fallback extension: dialing another user's line rings their browser, not ours.
      const ext = configRef.current?.extension;
      if (!ext) {
        setCallError(
          "Sizga SIP liniya biriktirilmagan. Administratorga murojaat qiling.",
        );
        setCallState('error');
        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 3000);
        return;
      }

      setCallNumber(clean);
      setCallLeadId(leadId || null);
      setCallLeadName(leadName || null);
      setCallLeadFirstName(
        leadMeta?.firstName || leadName?.split(' ')[0] || null,
      );
      setCallLeadLastName(
        leadMeta?.lastName || leadName?.split(' ').slice(1).join(' ') || null,
      );
      setCallLeadCountry(leadMeta?.country || null);
      setCallLeadCountryCode(leadMeta?.countryCode || null);
      setCallLeadJob(leadMeta?.job || null);
      setCallLeadAge(leadMeta?.age || null);
      // Sync refs for ended handler closure
      callNumberRef.current = clean;
      callLeadIdRef.current = leadId || null;
      callLeadNameRef.current = leadName || null;
      setCallState('connecting');
      setCallError(null);
      setCallDuration(0);
      setIsMuted(false);
      setIsHeld(false);
      setIsDialerOpen(true);

      // Create call record + originate via AMI (AMI calls operator's WebRTC
      // extension, then bridges to external number — works even if JsSIP
      // INVITE fails to reach Asterisk directly)
      // Use configRef extension (already normalized to "operatorN" by backend).
      // user.sipExtension stores raw number (e.g. "6"), but Asterisk expects "operator6".
      // Runs after the 'connecting' render, so callStateRef is already synced
      const showCallError = (message: string) => {
        if (callStateRef.current !== 'connecting') return;
        setCallError(message);
        setCallState('error');
        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 3000);
      };

      // Refresh this tab's registration (e.g. after a network change), then continue
      const reRegisterThen = (next: () => void) => {
        const ua = uaRef.current;
        let isDone = false;
        const finish = () => {
          if (isDone) return;
          isDone = true;
          try {
            ua?.removeListener?.('registered', finish);
          } catch {
            /* */
          }
          next();
        };
        ua?.once?.('registered', finish);
        scheduleTimeout(finish, RE_REGISTER_WAIT_MS);
        try {
          ua?.register();
        } catch {
          /* */
        }
      };

      // AMI Originate mode: Asterisk calls the operator's WebRTC extension,
      // operator auto-answers, then Asterisk bridges to the external number.
      // This bypasses JsSIP direct INVITE issues on some devices.
      // The incoming call from AMI will be handled by the incoming call handler.
      const originate = (isRetry: boolean) => {
        // If no callback arrives in time, show an error. Restarted per attempt
        // (matches Asterisk's Originate timeout) and never left over from a
        // previous call, which could otherwise kill this one mid-connect.
        if (connectTimeoutRef.current) clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = setTimeout(() => {
          connectTimeoutRef.current = null;
          showCallError("Qo'ng'iroq ulanmadi — qayta urinib ko'ring");
        }, CONNECT_TIMEOUT_MS);

        console.log('[PhoneContext] Originating call:', {
          ext,
          to: clean,
          leadId,
          contact: contactTokenRef.current,
          isRetry,
        });
        asteriskApi
          .originateCall(
            ext,
            clean,
            undefined,
            leadId,
            leadName,
            false,
            undefined,
            contactTokenRef.current || undefined,
          )
          .then((res) => {
            if (res.data?.success === false) {
              if (res.data.code === 'CONTACT_NOT_REGISTERED' && !isRetry) {
                // Asterisk does not know this tab — re-register and retry once
                reRegisterThen(() => originate(true));
                return;
              }
              showCallError(res.data.error || "Qo'ng'iroq ulanmadi");
              return;
            }
            const rid = res.data?.callRecordId || null;
            setCallRecordId(rid);
            callRecordIdRef.current = rid;
          })
          .catch((err) => {
            console.error('[PhoneContext] Originate API error:', err?.response?.status, err?.response?.data || err.message);
            showCallError(
              err?.response?.data?.message || "Qo'ng'iroq ulanmadi — qayta urinib ko'ring",
            );
          });
      };
      originate(false);
    },
    [scheduleTimeout, setRegisteredState],
  );

  const makeCall = useCallback(
    async (
      number: string,
      leadId?: string,
      leadName?: string,
      leadMeta?: {
        firstName?: string;
        lastName?: string;
        country?: string;
        countryCode?: string;
        job?: string;
        age?: number;
      },
    ) => {
      makeCallInternal(number, leadId, leadName, leadMeta);
    },
    [makeCallInternal],
  );

  const hangup = useCallback(() => {
    // If there are incoming calls, reject them all.
    // BUG-09: side effects run outside the state updater (React 18 batching).
    const pending = incomingCallsRef.current;
    for (const call of pending) {
      try {
        call.session?.terminate();
      } catch {
        /* */
      }
      if (call.ringCleanup) call.ringCleanup();
      if (call.rejectTimer) clearTimeout(call.rejectTimer);
    }
    if (pending.length > 0) {
      incomingSessionRef.current = null;
      updateIncomingCalls(() => []);
    }
    if (sessionRef.current) {
      try {
        sessionRef.current.terminate();
      } catch {
        /* */
      }
    }
  }, [updateIncomingCalls]);

  const sendDTMF = useCallback(
    (digit: string) => {
      if (sessionRef.current && callState === 'active') {
        try {
          sessionRef.current.sendDTMF(digit, {
            transportType: 'RFC2833',
            duration: 100,
            interToneGap: 70,
          });
        } catch {
          /* */
        }
      }
    },
    [callState],
  );

  const toggleMute = useCallback(() => {
    if (sessionRef.current) {
      if (isMuted) {
        sessionRef.current.unmute({ audio: true });
        setIsMuted(false);
      } else {
        sessionRef.current.mute({ audio: true });
        setIsMuted(true);
      }
    }
  }, [isMuted]);

  // Speaker toggle (best-effort, works where setSinkId is supported)
  const setSpeaker = useCallback((enabled: boolean) => {
    setSpeakerOn(enabled);
    if (audioRef.current && typeof audioRef.current.setSinkId === 'function') {
      navigator.mediaDevices.enumerateDevices().then((devices) => {
        const speakers = devices.filter((d) => d.kind === 'audiooutput');
        if (speakers.length > 1) {
          // Prefer the non-default speaker for "speakerphone" mode
          const target = enabled
            ? speakers.find((d) => !d.deviceId.includes('default') || d.deviceId === 'communications')
            : speakers.find((d) => d.deviceId.includes('default') || d.deviceId === 'communications');
          if (target) {
            audioRef.current?.setSinkId(target.deviceId).catch(() => {
              // Fallback: ignore if not supported
            });
          }
        }
      });
    }
  }, []);

  // Mobile mic preflight
  const requestMicAccess = useCallback(async () => {
    const { requestMicrophoneAccess } = await import('@/lib/phone-permissions');
    const result = await requestMicrophoneAccess();
    return { granted: result.state === 'granted', error: result.error?.message };
  }, []);

  // Answer incoming call (by callId, or first one if no callId)
  const answerIncoming = useCallback(
    async (targetCallId?: string) => {
      // BUG-09: find the call synchronously via ref — assigning from inside a
      // setState updater broke under React 18 automatic batching.
      const prev = incomingCallsRef.current;
      const info = targetCallId
        ? prev.find((c) => c.callId === targetCallId)
        : prev[0];
      if (!info) return;

      // Stop ringtone / auto-reject timer outside the state updater
      if (info.ringCleanup) info.ringCleanup();
      if (info.rejectTimer) clearTimeout(info.rejectTimer);
      if (incomingSessionRef.current === info.session) {
        incomingSessionRef.current = null;
      }

      // Remove the answered call from the list
      updateIncomingCalls((list) =>
        list.filter((c) => c.callId !== info.callId),
      );

      const session = info.session;
      if (!session) return;

      // Prime AudioContext on user gesture
      ensureAudioReady();

      // Update state from call info BEFORE answering
      const remoteNumber =
        info.number || session.remote_identity?.uri?.user || '';

      // If the number looks like an internal extension or "Noma'lum", it's unreliable
      // We'll try to fix it from the call record later
      const looksInternal =
        !remoteNumber ||
        remoteNumber === "Noma'lum" ||
        /^operator\d+$/i.test(remoteNumber) ||
        /^s$/i.test(remoteNumber) ||
        (remoteNumber.replace(/[^0-9]/g, '').length < 7 &&
          !/^\+?\d{7,}/.test(remoteNumber));

      setCallNumber(remoteNumber);
      setCallLeadId(info.leadId || null);
      setCallLeadName(info.leadName || null);
      setCallLeadFirstName(
        info.leadFirstName || info.leadName?.split(' ')[0] || null,
      );
      setCallLeadLastName(
        info.leadLastName ||
          info.leadName?.split(' ').slice(1).join(' ') ||
          null,
      );
      setCallLeadCountry(info.leadCountry || null);
      setCallLeadCountryCode(info.leadCountryCode || null);
      setCallLeadJob(info.leadJob || null);
      setCallLeadAge(info.leadAge || null);
      callNumberRef.current = remoteNumber;
      callLeadIdRef.current = info.leadId || null;
      callLeadNameRef.current = info.leadName || null;

      // Use the AMI-created call record ID if available (more reliable than creating new one)
      if (info.activeCallRecordId) {
        setCallRecordId(info.activeCallRecordId);
        callRecordIdRef.current = info.activeCallRecordId;
      }

      setCallState('connecting');
      setCallError(null);
      setCallDuration(0);
      setIsMuted(false);
      setIsHeld(false);

      // If the number looks unreliable, try to fetch real phone from the call record
      if (looksInternal && info.activeCallRecordId) {
        asteriskApi
          .getCallDetail(info.activeCallRecordId)
          .then((res) => {
            const realPhone = res.data?.leadPhone;
            if (realPhone && realPhone.replace(/[^0-9]/g, '').length >= 7) {
              callNumberRef.current = realPhone;
              setCallNumber(realPhone);
            }
          })
          .catch(() => {
            /* non-critical */
          });
      }

      // Set session ref for active call tracking
      sessionRef.current = session;

      // Use only 'confirmed' for incoming calls — same pattern as setupSession (outgoing).
      // 'accepted' fires when Asterisk ACKs but remote party may not have answered yet;
      // 'confirmed' fires when media is truly flowing. Using both caused duplicate
      // audio attach and timer issues on some devices.
      let callConfirmed = false;
      session.on('confirmed', () => {
        callConfirmed = true;
        setCallState('active');
        setCallDuration(0);
        callStartTimeRef.current = Date.now();
        if (durationTimerRef.current) clearInterval(durationTimerRef.current);
        durationTimerRef.current = setInterval(
          () => setCallDuration((p) => p + 1),
          1000,
        );
        // BUG-09: mark the call record as answered only now that the call is
        // actually confirmed — not immediately after session.answer().
        const confirmedRid = callRecordIdRef.current;
        if (confirmedRid) {
          asteriskApi
            .completeCall(confirmedRid, { status: 'answered' })
            .catch(() => {});
        }
        const pc = session.connection as RTCPeerConnection | undefined;
        if (pc && audioRef.current && !audioRef.current.srcObject) {
          const recv = pc
            .getReceivers()
            .find((r: RTCRtpReceiver) => r.track?.kind === 'audio');
          if (recv?.track) {
            audioRef.current.srcObject = new MediaStream([recv.track]);
            audioRef.current.play().catch(() => {});
          } else {
            const streams = (pc as any).getRemoteStreams?.() || [];
            if (streams.length > 0) {
              audioRef.current.srcObject = streams[0];
              audioRef.current.play().catch(() => {});
            }
          }
        }
      });

      session.on('ended', () => {
        setCallState('ended');
        if (durationTimerRef.current) {
          clearInterval(durationTimerRef.current);
          durationTimerRef.current = null;
        }
        if (audioRef.current) audioRef.current.srcObject = null;
        const rid = callRecordIdRef.current;
        const dur = callStartTimeRef.current
          ? Math.round((Date.now() - callStartTimeRef.current) / 1000)
          : 0;
        if (rid) {
          asteriskApi
            .completeCall(rid, {
              status: dur > 0 ? 'answered' : 'no_answer',
              duration: dur,
            })
            .catch(() => {});
        }
        setLastEndedCall({
          leadId: callLeadIdRef.current,
          leadName: callLeadNameRef.current,
          number: callNumberRef.current,
          duration: dur,
          recordId: rid,
          endedAt: Date.now(),
        });
        sessionRef.current = null;
        callRecordIdRef.current = null;
        callStartTimeRef.current = 0;
        scheduleTimeout(() => {
          setCallState('idle');
          setCallNumber('');
          setCallLeadId(null);
          setCallLeadName(null);
          setCallLeadFirstName(null);
          setCallLeadLastName(null);
          setCallLeadCountry(null);
          setCallLeadCountryCode(null);
          setCallLeadJob(null);
          setCallLeadAge(null);
          setCallRecordId(null);
          setCallDuration(0);
          setCallError(null);
          setIsMuted(false);
          setIsHeld(false);
        }, 1500);
      });

      session.on('failed', (data: any) => {
        const cause = data?.cause || 'Unknown';
        if (
          !['Busy', 'Rejected', 'Canceled', 'No Answer', 'Not Found'].includes(
            cause,
          )
        )
          console.warn('Incoming call failed:', cause);
        setCallState('error');
        setCallError(`Qo'ng'iroq xatoligi: ${cause}`);
        if (durationTimerRef.current) {
          clearInterval(durationTimerRef.current);
          durationTimerRef.current = null;
        }
        const rid = callRecordIdRef.current;
        if (rid) {
          asteriskApi
            .completeCall(rid, { status: 'failed', duration: 0 })
            .catch(() => {});
        }
        setLastEndedCall({
          leadId: callLeadIdRef.current,
          leadName: callLeadNameRef.current,
          number: callNumberRef.current,
          duration: 0,
          recordId: rid,
          endedAt: Date.now(),
          failReason: cause === 'Busy' ? 'busy' : 'no_answer',
        });
        sessionRef.current = null;
        callRecordIdRef.current = null;
        callStartTimeRef.current = 0;
        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 3000);
      });

      if (session.connection) attachRemoteAudio(session.connection);
      session.on('peerconnection', (data: any) => {
        const pc = data.peerconnection as RTCPeerConnection;
        console.log('[PhoneContext] Incoming: peerconnection created');
        attachRemoteAudio(pc);

        // Debug ICE for troubleshooting — addEventListener so we never
        // overwrite attachRemoteAudio's iceconnectionstatechange handler.
        if (pc) {
          pc.addEventListener('iceconnectionstatechange', () =>
            console.log('[Incoming] ICE state:', pc.iceConnectionState),
          );
          pc.addEventListener('connectionstatechange', () =>
            console.log('[Incoming] Connection:', pc.connectionState),
          );
          pc.addEventListener(
            'icecandidate',
            (ev: RTCPeerConnectionIceEvent) => {
              if (ev.candidate) {
                console.log(
                  '[Incoming] ICE candidate:',
                  ev.candidate.type,
                  ev.candidate.protocol,
                  ev.candidate.address,
                  ev.candidate.port,
                );
              } else {
                console.log('[Incoming] ICE gathering done (null candidate)');
              }
            },
          );
        }

        pc.addEventListener('icegatheringstatechange', () => {
          console.log('[Incoming] ICE gathering state:', pc.iceGatheringState);
        });
      });

      // ICE gathering timeout (same approach as AMI auto-answer)
      let iceReadyFn: (() => void) | null = null;
      let iceGatherTimer: ReturnType<typeof setTimeout> | null = null;
      session.on('icecandidate', (evt: any) => {
        if (!iceGatherTimer && evt.ready) {
          iceReadyFn = evt.ready;
          iceGatherTimer = scheduleTimeout(() => {
            iceGatherTimer = null;
            if (iceReadyFn) {
              console.warn(
                '[PhoneContext] Incoming: ICE gathering timeout 2s — forcing 200 OK send',
              );
              iceReadyFn();
              iceReadyFn = null;
            }
          }, 2000);
        }
      });

      // Answer the session — 200 OK
      // Pre-acquire microphone with timeout (same as AMI path)
      // On some devices getUserMedia hangs indefinitely
      let answerStream: MediaStream | null = null;
      console.log(
        '[PhoneContext] Incoming: acquiring microphone (3s timeout)...',
      );
      let micSettled = false;
      let micTimer: ReturnType<typeof setTimeout> | null = null;
      try {
        const micPromise = navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        // Stop a late-arriving stream if the timeout already won the race.
        micPromise
          .then((stream) => {
            if (micSettled) stream.getTracks().forEach((t) => t.stop());
          })
          .catch(() => {});
        const timeoutPromise = new Promise<null>((resolve) => {
          micTimer = scheduleTimeout(() => {
            micTimer = null;
            resolve(null);
          }, 3000);
        });
        answerStream = await Promise.race([micPromise, timeoutPromise]);
        micSettled = true;
        if (micTimer) {
          clearTimeout(micTimer);
          timeoutsRef.current.delete(micTimer);
          micTimer = null;
        }
        if (answerStream) {
          console.log('[PhoneContext] Incoming: microphone acquired');
        } else {
          console.warn(
            '[PhoneContext] Incoming: getUserMedia timed out — using silent fallback',
          );
        }
      } catch (micErr: any) {
        micSettled = true;
        if (micTimer) {
          clearTimeout(micTimer);
          timeoutsRef.current.delete(micTimer);
          micTimer = null;
        }
        console.warn(
          '[PhoneContext] Incoming: getUserMedia failed:',
          micErr?.name,
          '— using silent fallback',
        );
      }
      // If no mic stream, create silent audio to avoid JsSIP calling getUserMedia again.
      // BUG-09: tracked helper — oscillator/AudioContext cleaned up with the call.
      if (!answerStream) {
        const silent = createSilentAudioStream();
        if (silent.stream) {
          cleanupSilentStream();
          silentStreamCleanupRef.current = silent.cleanup;
          answerStream = silent.stream;
        }
      }

      try {
        const answerIceServers: RTCIceServer[] = [
          ...(configRef.current?.iceServers || []),
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ];
        // Always use mediaStream (real or silent) — never fall back to
        // mediaConstraints which triggers another getUserMedia that can hang.
        console.log('[PhoneContext] Incoming: answering session...');
        session.answer({
          mediaStream: answerStream!,
          rtcAnswerConstraints: {
            offerToReceiveAudio: true,
            offerToReceiveVideo: false,
          },
          pcConfig: {
            iceServers: answerIceServers,
            bundlePolicy: 'max-bundle' as RTCBundlePolicy,
            rtcpMuxPolicy: 'require' as RTCRtcpMuxPolicy,
            iceCandidatePoolSize: 4,
            iceTransportPolicy: 'all' as RTCIceTransportPolicy,
          },
        });
      } catch (err: any) {
        console.error('Answer error:', err);
        setCallState('error');
        setCallError('Javob berish xatoligi: ' + (err.message || 'Unknown'));
        sessionRef.current = null;
        cleanupSilentStream();
        scheduleTimeout(() => {
          setCallState('idle');
          setCallError(null);
        }, 3000);
        return;
      }

      // Use AMI-created call record (single source of truth — no fallback creation).
      // BUG-09: do NOT mark it answered here — session.answer() only sends 200 OK.
      // The record is completed in the 'confirmed' handler once the call is live.
      const existingRecordId = (info as any).activeCallRecordId;
      if (existingRecordId) {
        setCallRecordId(existingRecordId);
        callRecordIdRef.current = existingRecordId;
      } else {
        // AMI record not found yet — retry lookup a few times (AMI may be slightly delayed)
        console.warn(
          '[PhoneContext] No activeCallRecordId from lookupLead, retrying...',
        );
        let retries = 3;
        const retryLookup = async () => {
          while (retries > 0) {
            retries--;
            await new Promise((r) =>
              scheduleTimeout(() => r(undefined), 1000),
            );
            try {
              const last9 = remoteNumber.replace(/[^0-9]/g, '').slice(-9);
              const res = await asteriskApi.lookupLead(last9);
              const rid = res.data?.activeCallRecordId;
              if (rid) {
                setCallRecordId(rid);
                callRecordIdRef.current = rid;
                // Only mark answered if the call was already confirmed
                if (callConfirmed) {
                  asteriskApi
                    .completeCall(rid, { status: 'answered' })
                    .catch(() => {});
                }
                return;
              }
            } catch {
              /* retry */
            }
          }
          console.warn(
            '[PhoneContext] Could not find AMI call record after retries',
          );
        };
        retryLookup();
      }
    },
    [
      attachRemoteAudio,
      scheduleTimeout,
      cleanupSilentStream,
      updateIncomingCalls,
    ],
  );

  // Reject incoming call (by callId, or first one if no callId)
  const rejectIncoming = useCallback(
    (targetCallId?: string) => {
      // BUG-09: resolve the call from the synchronous ref — React 18 may defer
      // the state updater, so side effects must not live inside it.
      const prev = incomingCallsRef.current;
      const callToReject = targetCallId
        ? prev.find((c) => c.callId === targetCallId)
        : prev[0];
      if (!callToReject) return;

      if (callToReject.ringCleanup) callToReject.ringCleanup();
      if (callToReject.rejectTimer) clearTimeout(callToReject.rejectTimer);
      if (incomingSessionRef.current === callToReject.session) {
        incomingSessionRef.current = null;
      }
      try {
        callToReject.session?.terminate();
      } catch {
        /* */
      }

      const remaining = prev.filter((c) => c.callId !== callToReject.callId);
      updateIncomingCalls(() => remaining);
      if (remaining.length === 0) {
        setCallState('idle');
        setCallNumber('');
        setIsDialerOpen(false);
      }
    },
    [updateIncomingCalls],
  );

  // Hold / Unhold
  const holdCall = useCallback(() => {
    if (sessionRef.current && callState === 'active') {
      try {
        sessionRef.current.hold();
        setIsHeld(true);
      } catch {
        /* */
      }
    }
  }, [callState]);

  const unholdCall = useCallback(() => {
    if (sessionRef.current) {
      try {
        sessionRef.current.unhold();
        setIsHeld(false);
      } catch {
        /* */
      }
    }
  }, []);

  // Clear last ended call (for post-call modal)
  const clearLastEndedCall = useCallback(() => {
    setLastEndedCall(null);
  }, []);

  const reconnect = useCallback(async () => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    retryCountRef.current = 0;
    isInitializingRef.current = false;
    if (uaRef.current) {
      try {
        uaRef.current.removeAllListeners();
        uaRef.current.stop();
      } catch {
        /* */
      }
      uaRef.current = null;
    }
    setIsConnected(false);
    setRegisteredState(false);
    await initPhone();
  }, [initPhone, setRegisteredState]);

  // Queue management
  const addToQueue = useCallback((leads: QueuedLead[]) => {
    setCallQueue((q) => {
      const existingIds = new Set(q.map((l) => l.id));
      const newLeads = leads.filter((l) => !existingIds.has(l.id));
      return [...q, ...newLeads];
    });
  }, []);

  const removeFromQueue = useCallback((leadId: string) => {
    setCallQueue((q) => q.filter((l) => l.id !== leadId));
  }, []);

  const clearQueue = useCallback(() => {
    setCallQueue([]);
    autoDialRef.current = false;
    setIsAutoDialing(false);
    if (autoDialTimerRef.current) {
      clearTimeout(autoDialTimerRef.current);
      autoDialTimerRef.current = null;
    }
  }, []);

  const startAutoDialer = useCallback(() => {
    if (callQueue.length === 0) return;
    autoDialRef.current = true;
    setIsAutoDialing(true);
    if (callState === 'idle') {
      const next = callQueue[0];
      setCallQueue((q) => q.slice(1));
      makeCallInternal(next.phone, next.id, next.name);
    }
  }, [callQueue, callState, makeCallInternal]);

  const stopAutoDialer = useCallback(() => {
    autoDialRef.current = false;
    setIsAutoDialing(false);
    if (autoDialTimerRef.current) {
      clearTimeout(autoDialTimerRef.current);
      autoDialTimerRef.current = null;
    }
  }, []);

  const skipCurrent = useCallback(() => {
    hangup();
  }, [hangup]);

  const openDialer = useCallback(() => setIsDialerOpen(true), []);
  const closeDialer = useCallback(() => setIsDialerOpen(false), []);

  const value = useMemo(
    (): PhoneContextValue => ({
      isConnecting,
      isConnected,
      isRegistered,
      connectionError,
      sipExtension: configRef.current?.extension || null,
      callState,
      callNumber,
      callLeadId,
      callLeadName,
      callLeadFirstName,
      callLeadLastName,
      callLeadCountry,
      callLeadCountryCode,
      callLeadJob,
      callLeadAge,
      callRecordId,
      callDuration,
      callError,
      isMuted,
      isHeld,
      speakerOn,
      incomingCalls,
      incomingCall: incomingCalls[0] || null,
      answerIncoming,
      rejectIncoming,
      lastEndedCall,
      clearLastEndedCall,
      isDialerOpen,
      openDialer,
      closeDialer,
      callQueue,
      isAutoDialing,
      addToQueue,
      removeFromQueue,
      clearQueue,
      startAutoDialer,
      stopAutoDialer,
      skipCurrent,
      call: makeCall,
      hangup,
      sendDTMF,
      toggleMute,
      holdCall,
      unholdCall,
      reconnect,
      setSpeaker,
      requestMicAccess,
    }),
    [
      isConnecting,
      isConnected,
      isRegistered,
      connectionError,
      callState,
      callNumber,
      callLeadId,
      callLeadName,
      callLeadFirstName,
      callLeadLastName,
      callLeadCountry,
      callLeadCountryCode,
      callLeadJob,
      callLeadAge,
      callRecordId,
      callDuration,
      callError,
      isMuted,
      isHeld,
      speakerOn,
      incomingCalls,
      answerIncoming,
      rejectIncoming,
      lastEndedCall,
      clearLastEndedCall,
      isDialerOpen,
      openDialer,
      closeDialer,
      callQueue,
      isAutoDialing,
      addToQueue,
      removeFromQueue,
      clearQueue,
      startAutoDialer,
      stopAutoDialer,
      skipCurrent,
      makeCall,
      hangup,
      sendDTMF,
      toggleMute,
      holdCall,
      unholdCall,
      reconnect,
      setSpeaker,
      requestMicAccess,
    ],
  );

  return (
    <PhoneContext.Provider value={value}>{children}</PhoneContext.Provider>
  );
}
