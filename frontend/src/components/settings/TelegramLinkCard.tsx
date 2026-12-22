'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Unlink,
} from 'lucide-react';

interface LinkStatus {
  linked: boolean;
  username: string | null;
  linkedAt: string | null;
  botUsername: string | null;
}

interface LinkCode {
  code: string;
  expiresAt: string;
  ttlSeconds: number;
  deepLink: string | null;
  botUsername: string | null;
}

function formatCode(code: string): string {
  if (code.length !== 8) return code;
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

function formatLinkedAt(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TelegramLinkCard() {
  const { toast } = useToast();
  const [status, setStatus] = useState<LinkStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isUnlinking, setIsUnlinking] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [codeData, setCodeData] = useState<LinkCode | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const loadStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    try {
      const res = await authApi.getTelegramLink();
      setStatus(res.data);
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message || "Telegram holatini yuklab bo'lmadi",
      );
    } finally {
      setIsLoadingStatus(false);
    }
  }, [toast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!codeData) return;
    setSecondsLeft(Math.max(0, codeData.ttlSeconds));
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [codeData]);

  const handleCreateCode = async () => {
    setIsCreating(true);
    setIsCopied(false);
    try {
      const res = await authApi.createTelegramLinkCode();
      setCodeData(res.data);
      toast(
        'success',
        'Kod yaratildi',
        "Kodni botga /link buyrug'i bilan yuboring",
      );
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message || "Kod yaratib bo'lmadi",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!codeData?.code) return;
    try {
      await navigator.clipboard.writeText(codeData.code);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toast('error', 'Xatolik', "Kodni nusxalab bo'lmadi");
    }
  };

  const handleUnlink = async () => {
    if (
      !window.confirm(
        "Telegram ulanishini uzmoqchimisiz? Shundan so'ng Mini App orqali kirish ishlamaydi.",
      )
    ) {
      return;
    }
    setIsUnlinking(true);
    try {
      await authApi.unlinkTelegram();
      setCodeData(null);
      setStatus((prev) =>
        prev
          ? { ...prev, linked: false, username: null, linkedAt: null }
          : prev,
      );
      toast('success', 'Uzildi', 'Telegram ulanishi uzildi');
      loadStatus();
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message || "Ulanishni uzib bo'lmadi",
      );
    } finally {
      setIsUnlinking(false);
    }
  };

  const expired = Boolean(codeData) && secondsLeft <= 0;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timerLabel = useMemo(
    () => `${minutes}:${String(seconds).padStart(2, '0')}`,
    [minutes, seconds],
  );

  return (
    <div>
      <div className="p-4 sm:p-6 border-b border-[var(--border-primary)]">
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border"
            style={{
              background: 'var(--accent-muted)',
              borderColor: 'var(--border-primary)',
            }}
          >
            <Send
              className="h-[18px] w-[18px]"
              style={{ color: 'var(--accent-primary)' }}
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Telegram bilan ulash
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              Telegram akkauntingizni xodim profiliga ulang — shundan so&apos;ng
              botdagi «CRM kabinetini ochish» tugmasi orqali parolsiz
              kirishingiz mumkin bo&apos;ladi.
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        {isLoadingStatus ? (
          <div className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Holat tekshirilmoqda...
          </div>
        ) : status?.linked ? (
          <div
            className="rounded-xl border p-4 sm:p-5"
            style={{
              background: 'var(--accent-subtle)',
              borderColor: 'var(--border-primary)',
            }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full"
                style={{ background: 'var(--accent-muted)' }}
              >
                <ShieldCheck
                  className="h-5 w-5"
                  style={{ color: 'var(--accent-primary)' }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Telegram ulangan
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] truncate">
                  {status.username ? `@${status.username}` : 'Telegram akkaunt'}
                  {status.linkedAt
                    ? ` · ${formatLinkedAt(status.linkedAt)}`
                    : ''}
                </p>
              </div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  background: 'var(--accent-muted)',
                  color: 'var(--accent-primary)',
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Faol
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleCreateCode}
                disabled={isCreating}
                className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors disabled:opacity-60"
                style={{ borderColor: 'var(--border-primary)' }}
              >
                {isCreating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Qayta ulash kodi
              </button>
              <button
                type="button"
                onClick={handleUnlink}
                disabled={isUnlinking}
                className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors disabled:opacity-60"
                style={{
                  borderColor: 'var(--econ-negative-line)',
                  color: 'var(--econ-negative)',
                  background: 'var(--econ-negative-soft)',
                }}
              >
                {isUnlinking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Unlink className="h-4 w-4" />
                )}
                Ulanishni uzish
              </button>
            </div>
          </div>
        ) : (
          <div
            className="rounded-xl border p-4 sm:p-5"
            style={{
              background: 'var(--bg-secondary)',
              borderColor: 'var(--border-primary)',
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full"
                style={{ background: 'var(--accent-muted)' }}
              >
                <KeyRound
                  className="h-5 w-5"
                  style={{ color: 'var(--accent-primary)' }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Hali ulanmagan
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Bir martalik kod oling, so&apos;ng uni botga yuboring:
                </p>
                <ol className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                  <li>1. «Kod olish» tugmasini bosing.</li>
                  <li>
                    2. Botga{' '}
                    <code className="font-mono text-[var(--accent-primary)]">
                      /link KOD
                    </code>{' '}
                    ni yuboring yoki havolani oching.
                  </li>
                  <li>3. Botdagi «CRM kabinetini ochish» tugmasini bosing.</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreateCode}
              disabled={isCreating}
              className="mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60"
              style={{ background: 'var(--accent-primary)', color: '#041016' }}
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
              Kod olish
            </button>
          </div>
        )}

        {codeData && (
          <div
            className="rounded-xl border p-4 sm:p-5"
            style={{
              background: 'var(--bg-secondary)',
              borderColor: 'var(--border-primary)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Bir martalik kod
              </p>
              <p
                className="text-xs font-medium"
                style={{
                  color: expired
                    ? 'var(--econ-negative)'
                    : secondsLeft <= 60
                      ? 'var(--econ-negative)'
                      : 'var(--text-secondary)',
                }}
              >
                {expired ? 'Muddati tugadi' : `Amal qiladi: ${timerLabel}`}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <div
                className="flex-1 min-w-[180px] rounded-lg border px-4 py-3 text-center font-mono text-xl sm:text-2xl font-bold tracking-[0.2em] text-[var(--text-primary)] select-all"
                style={{
                  background: 'var(--bg-input)',
                  borderColor: 'var(--border-primary)',
                  opacity: expired ? 0.5 : 1,
                }}
              >
                {formatCode(codeData.code)}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                disabled={expired}
                aria-label="Kodni nusxalash"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors disabled:opacity-50"
                style={{ borderColor: 'var(--border-primary)' }}
              >
                {isCopied ? (
                  <Check
                    className="h-4 w-4"
                    style={{ color: 'var(--accent-primary)' }}
                  />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {isCopied ? 'Nusxalandi' : 'Nusxalash'}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {codeData.deepLink && !expired && (
                <a
                  href={codeData.deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition"
                  style={{
                    background: 'var(--accent-muted)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <ExternalLink className="h-4 w-4" />
                  Telegramda ochish
                </a>
              )}
              {!expired && (
                <p className="text-xs text-[var(--text-secondary)]">
                  Yoki botga yuboring:{' '}
                  <code className="font-mono font-semibold text-[var(--accent-primary)]">
                    /link {codeData.code}
                  </code>
                </p>
              )}
            </div>

            {expired && (
              <button
                type="button"
                onClick={handleCreateCode}
                disabled={isCreating}
                className="mt-3 inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)] border border-[var(--border-primary)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-60"
              >
                {isCreating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Yangi kod olish
              </button>
            )}
          </div>
        )}

        {status?.botUsername && !status.linked && (
          <p className="text-xs text-[var(--text-dim)]">
            Bot: <span className="font-mono">@{status.botUsername}</span>
          </p>
        )}
      </div>
    </div>
  );
}
