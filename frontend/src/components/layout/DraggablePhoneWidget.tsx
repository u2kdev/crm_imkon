'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Phone,
  PhoneOff,
  PhoneIncoming,
  Mic,
  MicOff,
  Pause,
  Play,
  User,
  X,
  Search,
  Hash,
  Delete,
  PhoneOutgoing,
  PhoneMissed,
  Clock,
  Minimize2,
} from 'lucide-react';
import { usePhone } from '@/contexts/PhoneContext';

interface CallHistoryItem {
  id: string;
  number: string;
  name?: string;
  type: 'outgoing' | 'incoming' | 'missed';
  time: Date;
  duration: number;
}

const PANEL_W = 300;
const PANEL_H = 490;
const BTN_SIZE = 48;

const DIAL_KEYS = [
  { d: '1', s: '' },
  { d: '2', s: 'ABC' },
  { d: '3', s: 'DEF' },
  { d: '4', s: 'GHI' },
  { d: '5', s: 'JKL' },
  { d: '6', s: 'MNO' },
  { d: '7', s: 'PQRS' },
  { d: '8', s: 'TUV' },
  { d: '9', s: 'WXYZ' },
  { d: '*', s: '' },
  { d: '0', s: '+' },
  { d: '#', s: '' },
];

const fmt = (s: number) =>
  `${Math.floor(s / 60)
    .toString()
    .padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

const fmtDate = (d: Date) => {
  const now = new Date();
  const mm = (d.getMonth() + 1).toString().padStart(2, '0');
  const dd = d.getDate().toString().padStart(2, '0');
  const hh = d.getHours().toString().padStart(2, '0');
  const mi = d.getMinutes().toString().padStart(2, '0');
  const sameDay = d.toDateString() === now.toDateString();
  return { date: sameDay ? 'Bugun' : `${mm}-${dd}`, time: `${hh}:${mi}` };
};

export function DraggablePhoneWidget() {
  const {
    callState,
    callNumber,
    callLeadName,
    callDuration,
    isMuted,
    isHeld,
    incomingCalls,
    isRegistered,
    sipExtension,
    call,
    hangup,
    answerIncoming,
    rejectIncoming,
    toggleMute,
    holdCall,
    unholdCall,
    sendDTMF,
  } = usePhone();

  const [position, setPosition] = useState({ x: -1, y: -1 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [hasMoved, setHasMoved] = useState(false);
  const [mouseDownPos, setMouseDownPos] = useState({ x: 0, y: 0 });

  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'dialer' | 'history'>('dialer');
  const [dialNumber, setDialNumber] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [callHistory, setCallHistory] = useState<CallHistoryItem[]>([]);
  const [showCallPanel, setShowCallPanel] = useState(false);

  const widgetRef = useRef<HTMLDivElement>(null);

  // Ref — call tugaganda callNumber/callLeadName/callDuration saqlab qolish uchun
  const prevCallStateRef = useRef<string>('idle');
  const wasIncomingRef = useRef<boolean>(false);
  const savedNumberRef = useRef<string>('');
  const savedNameRef = useRef<string | null>(null);
  const savedDurationRef = useRef<number>(0);

  useEffect(() => {
    if (position.x === -1) {
      setPosition({ x: window.innerWidth - 72, y: window.innerHeight - 72 });
    }
  }, []); // eslint-disable-line

  useEffect(() => {
    if (
      incomingCalls.length > 0 ||
      callState === 'active' ||
      callState === 'connecting' ||
      callState === 'ringing'
    ) {
      setShowCallPanel(true);
    }
    // Track if this call was incoming (detected by incomingCalls being present when transitioning to active)
    if (incomingCalls.length > 0) {
      wasIncomingRef.current = true;
    }
    if (callState === 'idle') {
      wasIncomingRef.current = false;
    }
  }, [incomingCalls, callState]);

  useEffect(() => {
    if (prevCallStateRef.current !== 'ended' && callState === 'ended') {
      const num = savedNumberRef.current;
      if (num) {
        setCallHistory((prev) =>
          [
            {
              id: Date.now().toString(),
              number: num,
              name: savedNameRef.current || undefined,
              type: wasIncomingRef.current
                ? ('incoming' as const)
                : ('outgoing' as const),
              time: new Date(),
              duration: savedDurationRef.current,
            },
            ...prev,
          ].slice(0, 100),
        );
      }
    }
    prevCallStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    // kept for side-effects if needed in future
  }, [incomingCalls.length, callState]);

  /* IVR salomlashish Asterisk serverda Playback(custom/imkon-greeting) orqali ijro etiladi.
     Browser-da speechSynthesis ishlatilmaydi — faqat lead eshitishi kerak. */

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = widgetRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      setMouseDownPos({ x: e.clientX, y: e.clientY });
      setHasMoved(false);
      setIsDragging(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const rect = widgetRef.current?.getBoundingClientRect();
    const touch = e.touches[0];
    if (rect && touch) {
      setDragOffset({
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      });
      setMouseDownPos({ x: touch.clientX, y: touch.clientY });
      setHasMoved(false);
      setIsDragging(true);
    }
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      if (
        Math.abs(e.clientX - mouseDownPos.x) > 5 ||
        Math.abs(e.clientY - mouseDownPos.y) > 5
      )
        setHasMoved(true);
      setPosition({
        x: Math.max(
          0,
          Math.min(window.innerWidth - 56, e.clientX - dragOffset.x),
        ),
        y: Math.max(
          0,
          Math.min(window.innerHeight - 56, e.clientY - dragOffset.y),
        ),
      });
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!isDragging) return;
      const touch = e.touches[0];
      if (!touch) return;
      if (
        Math.abs(touch.clientX - mouseDownPos.x) > 5 ||
        Math.abs(touch.clientY - mouseDownPos.y) > 5
      )
        setHasMoved(true);
      setPosition({
        x: Math.max(
          0,
          Math.min(window.innerWidth - 56, touch.clientX - dragOffset.x),
        ),
        y: Math.max(
          0,
          Math.min(window.innerHeight - 56, touch.clientY - dragOffset.y),
        ),
      });
    };
    const onEnd = () => setIsDragging(false);

    if (isDragging) {
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onEnd);
      document.addEventListener('touchmove', onTouchMove, { passive: false });
      document.addEventListener('touchend', onEnd);
    }
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onEnd);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onEnd);
    };
  }, [isDragging, dragOffset, mouseDownPos]);
  const fmt = (s: number) =>
    `${Math.floor(s / 60)
      .toString()
      .padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const fmtTime = (d: Date) =>
    `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;

  const hasActiveCall =
    callState === 'active' ||
    callState === 'connecting' ||
    callState === 'ringing';
  const hasIncoming = incomingCalls.length > 0;

  const filteredHistory = searchQuery.trim()
    ? callHistory.filter(
        (h) =>
          h.number.includes(searchQuery) ||
          (h.name && h.name.toLowerCase().includes(searchQuery.toLowerCase())),
      )
    : callHistory;

  const handleDialPress = useCallback(
    (digit: string) => {
      setDialNumber((prev) => prev + digit);
      if (hasActiveCall) sendDTMF(digit);
    },
    [hasActiveCall, sendDTMF],
  );

  const handleCall = useCallback(() => {
    if (!dialNumber.trim()) return;
    call(dialNumber.trim());
    setIsExpanded(false);
  }, [dialNumber, call]);

  useEffect(() => {
    if (!isExpanded || activeTab !== 'dialer') return;

    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore if focus is inside an input/textarea
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (/^[0-9*#]$/.test(e.key)) {
        handleDialPress(e.key);
      } else if (e.key === '+') {
        handleDialPress('0'); // long-press 0 = +, shortcut
      } else if (e.key === 'Backspace') {
        setDialNumber((p) => p.slice(0, -1));
      } else if (e.key === 'Delete') {
        setDialNumber('');
      } else if (e.key === 'Enter') {
        handleCall();
      } else if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded, activeTab, handleDialPress, handleCall]); // eslint-disable-line

  const getPanelStyle = useCallback((): React.CSSProperties => {
    const MARGIN = 8;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    let left = position.x + BTN_SIZE - PANEL_W;
    if (left < MARGIN) left = MARGIN;
    if (left + PANEL_W > vw - MARGIN) left = vw - PANEL_W - MARGIN;

    let top = position.y - PANEL_H - MARGIN;
    if (top < MARGIN) top = position.y + BTN_SIZE + MARGIN;
    if (top + PANEL_H > vh - MARGIN) top = vh - PANEL_H - MARGIN;

    return { position: 'fixed', left, top, width: PANEL_W, zIndex: 9998 };
  }, [position]);

  const handleButtonClick = () => {
    if (!hasMoved) setIsExpanded((p) => !p);
  };
  if (position.x === -1) return null;

  return (
    <>
      <div
        ref={widgetRef}
        style={{
          position: 'fixed',
          left: position.x,
          top: position.y,
          zIndex: 9999,
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
          touchAction: 'none',
        }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        onClick={handleButtonClick}
      >
        <div
          style={{ width: BTN_SIZE, height: BTN_SIZE }}
          className={`rounded-xl shadow-2xl flex items-center justify-center relative transition duration-300 active:scale-90 ${
            hasIncoming
              ? 'bg-[var(--accent-muted)] animate-bounce '
              : hasActiveCall
                ? 'bg-gradient-to-br from-[var(--success)] to-[var(--success)]  animate-pulse'
                : 'bg-gradient-to-br from-[var(--success)] to-[var(--success)] '
          }`}
        >
          <Phone className="w-5 h-5 text-white" />
          <div
            className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
              isRegistered ? 'bg-[var(--success-soft)]' : 'bg-[var(--error-soft)]'
            }`}
          />
          {(hasActiveCall || hasIncoming) && (
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-[var(--error-soft)] rounded-full animate-pulse border-2 border-white flex items-center justify-center">
              <span className="text-white text-[8px] font-bold">
                {hasIncoming ? '!' : '•'}
              </span>
            </div>
          )}
        </div>
      </div>
      {isExpanded && !hasIncoming && (
        <>
          <div
            className="fixed inset-0 z-[9997]"
            onClick={() => setIsExpanded(false)}
          />
          <div
            style={{ ...getPanelStyle(), height: PANEL_H, zIndex: 9998 }}
            className="rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          >
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{
                background: 'linear-gradient(135deg, var(--econ-positive), var(--accent-primary))',
              }}
            >
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-white" />
                <span className="text-white font-semibold text-sm">
                  Telefon
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${isRegistered ? 'bg-[var(--success-soft)]' : 'bg-[var(--error-soft)]'}`}
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setIsExpanded(false)}
                  className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center transition-colors"
                  aria-label="Kichiklashtirish"
                >
                  <Minimize2 className="w-3.5 h-3.5 text-white" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(false);
                  }}
                  className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors text-[var(--text-secondary)] hover:text-white"
                  aria-label="Yopish"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div
              className="flex flex-shrink-0"
              style={{
                background: '#0F1317',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              {(['dialer', 'history'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                    activeTab === tab
                      ? 'text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  style={
                    activeTab === tab
                      ? {
                          background: 'rgba(255,255,255,0.08)',
                          borderBottom: '2px solid var(--econ-positive)',
                        }
                      : {}
                  }
                >
                  {tab === 'dialer' ? (
                    <Hash className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {tab === 'dialer' ? 'Raqam terish' : 'Tarix'}
                </button>
              ))}
            </div>
            {activeTab === 'dialer' && (
              <div
                className="flex flex-col flex-1 overflow-hidden"
                style={{ background: '#0B0E11' }}
              >
                <div className="px-5 pt-4 pb-3 flex items-center justify-center gap-2 min-h-[60px] flex-shrink-0">
                  <input
                    type="text"
                    inputMode="tel"
                    autoComplete="off"
                    value={dialNumber}
                    placeholder="Raqam kiriting"
                    onMouseDown={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9+*#]/g, '');
                      setDialNumber(cleaned);
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pasted = e.clipboardData
                        .getData('text')
                        .replace(/[^0-9+*#]/g, '');
                      setDialNumber((prev) => prev + pasted);
                    }}
                    className="flex-1 text-center text-white text-2xl font-mono font-light tracking-widest bg-transparent border-none outline-none placeholder-gray-500 placeholder:text-lg placeholder:tracking-wider min-w-0"
                  />
                  {dialNumber && (
                    <button
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDialNumber((p) => p.slice(0, -1));
                      }}
                      className="text-[var(--text-secondary)] hover:text-white transition-colors p-1 flex-shrink-0"
                      aria-label="O'chirish"
                    >
                      <Delete className="w-5 h-5" />
                    </button>
                  )}
                </div>
                <div
                  className="grid grid-cols-3 gap-2.5 px-4 flex-1 pb-2"
                  style={{ gridTemplateRows: 'repeat(4, 1fr)' }}
                >
                  {DIAL_KEYS.map(({ d }) => (
                    <button
                      key={d}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDialPress(d);
                      }}
                      className="rounded-xl flex items-center justify-center transition active:scale-95 select-none hover:brightness-125"
                      style={{ background: '#14191E' }}
                    >
                      <span className="text-white text-2xl font-medium leading-none">
                        {d}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 px-4 pt-2 pb-4 flex-shrink-0">
                  <button
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDialNumber((p) => p.slice(0, -1));
                    }}
                    className="w-12 h-12 rounded-full flex items-center justify-center transition active:scale-95 hover:brightness-125"
                    style={{ background: '#14191E' }}
                    aria-label="O'chirish"
                  >
                    <Delete className="w-5 h-5 text-[var(--text-secondary)]" />
                  </button>
                  <button
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCall();
                    }}
                    disabled={!dialNumber.trim()}
                    className="flex-1 h-12 rounded-full text-white font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      background: 'linear-gradient(135deg, var(--econ-positive), var(--accent-primary))',
                    }}
                  >
                    <Phone className="w-5 h-5" />
                    Qo&apos;ng&apos;iroq
                  </button>
                  <button
                    onMouseDown={(e) => e.stopPropagation()}
                    className="w-12 h-12 rounded-full flex items-center justify-center opacity-30 cursor-not-allowed"
                    style={{ background: '#14191E' }}
                    disabled
                    aria-label="Qo'ng'iroqni tugatish"
                  >
                    <PhoneOff className="w-5 h-5 text-[var(--text-secondary)]" />
                  </button>
                </div>
                <div className="text-center pb-3 flex-shrink-0">
                  <span className="text-[var(--text-secondary)] text-[11px]">
                    {sipExtension || 'operator'} • WebRTC •{' '}
                    {isRegistered ? 'Ulangan' : 'Ulanmagan'}
                  </span>
                </div>
              </div>
            )}
            {activeTab === 'history' && (
              <div
                className="flex flex-col flex-1 overflow-hidden"
                style={{ background: '#0B0E11' }}
              >
                <div className="px-3 pt-3 pb-2 flex-shrink-0">
                  <div
                    className="flex items-center gap-2 rounded-xl px-3 py-2"
                    style={{
                      background: '#14191E',
                      border: 'none',
                      outline: 'none',
                    }}
                  >
                    <Search className="w-4 h-4 text-[var(--text-secondary)] flex-shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Qidirish..."
                      onMouseDown={(e) => e.stopPropagation()}
                      aria-label="Qo'ng'iroq tarixini qidirish"
                      className="flex-1 bg-transparent text-white text-sm outline-none border-none ring-0 focus:outline-none focus:ring-0 focus:border-none placeholder-gray-600 min-w-0"
                      style={{
                        outline: 'none',
                        border: 'none',
                        boxShadow: 'none',
                      }}
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="text-[var(--text-secondary)] hover:text-white"
                        aria-label="Qidiruvni tozalash"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className="flex-1 overflow-y-auto px-2"
                  style={{
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#14191E transparent',
                  }}
                >
                  {filteredHistory.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full py-8">
                      <Clock className="w-8 h-8 text-[var(--text-secondary)] mb-2" />
                      <p className="text-[var(--text-secondary)] text-sm">
                        {searchQuery ? 'Topilmadi' : "Tarix bo'sh"}
                      </p>
                    </div>
                  ) : (
                    filteredHistory.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setDialNumber(item.number);
                          setActiveTab('dialer');
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-surface)] transition-colors text-left group"
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                            item.type === 'outgoing'
                              ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                              : item.type === 'incoming'
                                ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)]'
                                : 'bg-[var(--error-soft)] text-[var(--econ-negative)]'
                          }`}
                        >
                          {item.type === 'outgoing' ? (
                            <PhoneOutgoing className="w-3.5 h-3.5" />
                          ) : item.type === 'missed' ? (
                            <PhoneMissed className="w-3.5 h-3.5" />
                          ) : (
                            <PhoneIncoming className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-sm font-medium truncate">
                            {item.name || item.number}
                          </p>
                          <p className="text-[var(--text-secondary)] text-xs">
                            {fmtTime(item.time)} · {fmt(item.duration)}
                          </p>
                        </div>
                        <Phone className="w-4 h-4 text-[var(--text-secondary)] group-hover:text-[var(--econ-positive)] transition-colors" />
                      </button>
                    ))
                  )}
                </div>
                <div
                  className="text-center py-2 flex-shrink-0"
                  style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
                >
                  <span className="text-[var(--text-secondary)] text-[11px]">
                    {sipExtension || 'operator'} • WebRTC •{' '}
                    {isRegistered ? 'Ulangan' : 'Ulanmagan'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
      {showCallPanel && (hasIncoming || hasActiveCall) && (
        <div className="fixed inset-x-0 bottom-0 z-[9998] flex justify-center pb-4 px-4 pointer-events-none">
          <div
            className="pointer-events-auto w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl"
            style={{
              background: '#0C1014',
              boxShadow: '0 -4px 40px rgba(0,0,0,0.5)',
            }}
          >
            {hasIncoming &&
              incomingCalls.map((inc) => (
                <div
                  key={inc.callId}
                  className="p-5 text-center"
                  style={{ background: '#0C1014' }}
                >
                  <div className="w-16 h-16 rounded-full bg-[var(--accent-muted)] flex items-center justify-center mx-auto mb-3 animate-pulse">
                    <PhoneIncoming className="w-8 h-8 text-[var(--accent-primary)]" />
                  </div>
                  <p className="text-white font-semibold text-lg">
                    {inc.leadName || inc.number}
                  </p>
                  <p className="text-[var(--text-secondary)] text-sm mb-4">{inc.number}</p>
                  <div className="flex gap-4 justify-center">
                    <button
                      onClick={() => rejectIncoming(inc.callId)}
                      className="w-14 h-14 rounded-full bg-[var(--error-soft)] hover:bg-[var(--error-soft)] flex items-center justify-center shadow-lg  transition active:scale-95"
                      aria-label="Rad etish"
                    >
                      <PhoneOff className="w-6 h-6 text-white" />
                    </button>
                    <button
                      onClick={() => answerIncoming(inc.callId)}
                      className="w-14 h-14 rounded-full bg-[var(--success-soft)] hover:bg-[var(--success-soft)] flex items-center justify-center shadow-lg  transition active:scale-95"
                      aria-label="Javob berish"
                    >
                      <Phone className="w-6 h-6 text-white" />
                    </button>
                  </div>
                </div>
              ))}
            {hasActiveCall && !hasIncoming && (
              <div
                className="p-5 text-center"
                style={{ background: '#0C1014' }}
              >
                <div className="relative w-16 h-16 mx-auto mb-3">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center">
                    <User className="w-8 h-8 text-white" />
                  </div>
                  {callState === 'active' && !isMuted && !isHeld && (
                    <>
                      <div className="absolute inset-0 -m-1.5 border-2 border-[var(--success)]/40 rounded-full animate-ping" />
                      <div
                        className="absolute inset-0 -m-3 border-2 border-[var(--success)]/40 rounded-full animate-ping"
                        style={{ animationDelay: '0.3s' }}
                      />
                    </>
                  )}
                </div>
                <p className="text-white font-semibold">
                  {callLeadName || callNumber}
                </p>
                <p className="text-[var(--text-secondary)] text-xs mb-1">{callNumber}</p>
                <p className="text-[var(--econ-positive)] text-2xl font-bold mb-1">
                  {fmt(callDuration)}
                </p>
                <p className="text-[var(--text-secondary)] text-xs uppercase tracking-wider mb-4">
                  {callState === 'active'
                    ? 'Aktiv'
                    : callState === 'connecting'
                      ? 'Ulanmoqda...'
                      : 'Jiringlayapti...'}
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={toggleMute}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition ${isMuted ? 'bg-[var(--error-soft)] ' : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)]'} shadow-lg`}
                    aria-label={isMuted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
                  >
                    {isMuted ? (
                      <MicOff className="w-5 h-5 text-white" />
                    ) : (
                      <Mic className="w-5 h-5 text-white" />
                    )}
                  </button>
                  <button
                    onClick={hangup}
                    className="w-13 h-13 rounded-full flex items-center justify-center transition active:scale-95 shadow-lg "
                    style={{ width: 52, height: 52, background: 'var(--econ-negative)' }}
                    aria-label="Qo'ng'iroqni tugatish"
                  >
                    <PhoneOff className="w-5 h-5 text-white" />
                  </button>
                  <button
                    onClick={isHeld ? unholdCall : holdCall}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition ${isHeld ? 'bg-[var(--warning-soft)] ' : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)]'} shadow-lg`}
                    aria-label={isHeld ? 'Davom ettirish' : "Kutishga qo'yish"}
                  >
                    {isHeld ? (
                      <Play className="w-5 h-5 text-white" />
                    ) : (
                      <Pause className="w-5 h-5 text-white" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <style>{`
        @keyframes audioBar {
          0%   { height: 4px;  }
          100% { height: 20px; }
        }
      `}</style>
    </>
  );
}
