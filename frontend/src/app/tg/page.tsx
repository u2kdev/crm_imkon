'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useAuthStore } from '@/store';
import {
  getTelegramWebApp,
  roleHomePath,
  waitForTelegramWebApp,
} from '@/lib/telegram';
import {
  ArrowRight,
  Loader2,
  Send,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';

type Stage = 'checking' | 'authorizing' | 'error';

export default function TelegramLoginPage() {
  const router = useRouter();
  const telegramLogin = useAuthStore((state) => state.telegramLogin);
  const [stage, setStage] = useState<Stage>('checking');
  const [message, setMessage] = useState('');

  const run = useCallback(async () => {
    setStage('checking');
    setMessage('');

    const app = await waitForTelegramWebApp();
    if (app) {
      try {
        app.ready?.();
        app.expand?.();
        app.setHeaderColor?.('#060a0f');
        app.setBackgroundColor?.('#060a0f');
        app.disableVerticalSwipes?.();
      } catch {
        // Telegram WebApp methods may be unavailable in older clients.
      }
    }

    const initData = app?.initData || '';
    if (!initData) {
      setStage('error');
      setMessage(
        "Telegram ma'lumotlari topilmadi. CRM kabinetini botdagi «CRM kabinetini ochish» tugmasi orqali oching.",
      );
      return;
    }

    setStage('authorizing');
    try {
      await telegramLogin(initData);
      const user = useAuthStore.getState().user;
      router.replace(roleHomePath(user?.role));
    } catch (error: unknown) {
      setStage('error');
      setMessage(
        error instanceof Error
          ? error.message
          : "Telegram orqali kirish amalga oshmadi",
      );
    }
  }, [router, telegramLogin]);

  useEffect(() => {
    run();
  }, [run]);

  const handleOpenBot = () => {
    const app = getTelegramWebApp();
    if (app?.close) {
      app.close();
    }
  };

  const isLoading = stage === 'checking' || stage === 'authorizing';

  return (
    <div
      className="relative min-h-screen w-full flex items-center justify-center overflow-hidden px-4 py-10"
      style={{ background: 'var(--bg-primary)' }}
    >
      {/* ambient accent glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, var(--accent-primary) 0%, transparent 65%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-180px] right-[-120px] h-[420px] w-[420px] rounded-full opacity-20 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, var(--steel-400, var(--text-secondary)) 0%, transparent 68%)',
        }}
      />

      <main className="relative z-10 w-full max-w-[400px]">
        <div
          className="rounded-2xl border p-6 sm:p-7 shadow-2xl"
          style={{
            background: 'var(--bg-card)',
            borderColor: 'var(--border-primary)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div className="flex flex-col items-center text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border mb-4"
              style={{
                background: 'var(--accent-muted)',
                borderColor: 'var(--border-active)',
              }}
            >
              <Send
                className="h-6 w-6"
                style={{ color: 'var(--accent-primary)' }}
              />
            </div>
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: 'var(--accent-primary)' }}
            >
              IMKON CRM
            </p>
            <h1
              className="mt-2 text-xl sm:text-2xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {stage === 'error'
                ? 'Kirish amalga oshmadi'
                : 'Telegram orqali kirish'}
            </h1>
            <p
              className="mt-1.5 text-sm leading-relaxed"
              style={{ color: 'var(--text-muted)' }}
            >
              {stage === 'error'
                ? "Kabinetga kirish uchun Telegram akkauntingiz xodim profiliga ulangan bo'lishi kerak."
                : "Xodim kabineti Telegram akkauntingiz bo'yicha ochilmoqda..."}
            </p>
          </div>

          {isLoading && (
            <div
              className="mt-7 flex flex-col items-center gap-3 rounded-xl border p-5"
              style={{
                background: 'var(--bg-secondary)',
                borderColor: 'var(--border-primary)',
              }}
              role="status"
              aria-live="polite"
            >
              <Loader2
                className="h-7 w-7 animate-spin"
                style={{ color: 'var(--accent-primary)' }}
              />
              <p
                className="text-sm font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {stage === 'checking'
                  ? 'Telegram tekshirilmoqda...'
                  : 'Hisob tasdiqlanmoqda...'}
              </p>
            </div>
          )}

          {stage === 'error' && (
            <>
              <div
                className="mt-6 flex items-start gap-3 rounded-xl border p-4"
                role="alert"
                style={{
                  background: 'var(--econ-negative-soft)',
                  borderColor: 'var(--econ-negative-line)',
                }}
              >
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 flex-shrink-0"
                  style={{ color: 'var(--econ-negative)' }}
                />
                <p
                  className="text-left text-[13px] leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {message}
                </p>
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={run}
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.99]"
                  style={{
                    background: 'var(--accent-primary)',
                    color: '#041016',
                  }}
                >
                  <RefreshCw className="h-4 w-4" />
                  Qayta urinish
                </button>

                {getTelegramWebApp()?.close && (
                  <button
                    type="button"
                    onClick={handleOpenBot}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors"
                    style={{
                      borderColor: 'var(--border-primary)',
                      color: 'var(--text-secondary)',
                      background: 'var(--bg-secondary)',
                    }}
                  >
                    Botga qaytish
                  </button>
                )}

                <Link
                  href="/login"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-medium transition-colors"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Email va parol bilan kirish
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div
                className="mt-6 rounded-xl border p-4 text-left"
                style={{
                  background: 'var(--bg-secondary)',
                  borderColor: 'var(--border-primary)',
                }}
              >
                <p
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-dim)' }}
                >
                  Ulanish qanday amalga oshiriladi?
                </p>
                <ol
                  className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <li>
                    1. Rahbaringiz yuborgan <b>taklif havolasini</b> Telegramda
                    oching.
                  </li>
                  <li>
                    2. Yoki CRM&apos;ga email va parol orqali kirib, Sozlamalar →
                    Telegram bo&apos;limida bir martalik kod oling.
                  </li>
                  <li>
                    3. Botga <code className="font-mono">/link KOD</code> ni
                    yuboring.
                  </li>
                  <li>4. Keyin botdagi «CRM kabinetini ochish» tugmasini bosing.</li>
                </ol>
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 opacity-80">
          <span
            className="text-xs font-bold tracking-[0.2em]"
            style={{ color: 'var(--text-secondary)' }}
          >
            IMKON
          </span>
          <span
            className="text-[11px]"
            style={{ color: 'var(--text-dim)' }}
          >
            · xavfsiz Telegram WebApp kirish
          </span>
        </div>
      </main>
    </div>
  );
}
