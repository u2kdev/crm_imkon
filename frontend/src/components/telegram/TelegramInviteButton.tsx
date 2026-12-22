'use client';

import { useState } from 'react';
import { authApi } from '@/lib/api';
import { Modal } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';

interface TelegramInviteData {
  code: string;
  expiresAt: string;
  ttlSeconds: number;
  deepLink: string | null;
  botUsername: string | null;
  userId: string;
  fullName: string;
  role: string;
  telegramLinked: boolean;
}

interface TelegramInviteButtonProps {
  userId: string;
  employeeName: string;
  telegramLinked?: boolean;
  className?: string;
  iconClassName?: string;
}

function formatExpiry(value: string): string {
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

export default function TelegramInviteButton({
  userId,
  employeeName,
  telegramLinked = false,
  className,
  iconClassName = 'h-4 w-4',
}: TelegramInviteButtonProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [invite, setInvite] = useState<TelegramInviteData | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const handleCreate = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const res = await authApi.createTelegramInvite(userId);
      setInvite(res.data);
      setIsCopied(false);
      setIsOpen(true);
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message ||
          "Taklif havolasini yaratib bo'lmadi",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!invite?.deepLink) return;
    try {
      await navigator.clipboard.writeText(invite.deepLink);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toast('error', 'Xatolik', "Havolani nusxalab bo'lmadi");
    }
  };

  const label = `${employeeName} uchun Telegram taklif havolasi`;

  return (
    <>
      <button
        type="button"
        onClick={handleCreate}
        disabled={isLoading}
        title={
          telegramLinked
            ? 'Telegram ulangan — havolani qayta yuborish'
            : 'Telegram taklif havolasini yuborish'
        }
        aria-label={label}
        className={cn(
          'relative inline-flex items-center justify-center transition-colors disabled:opacity-60',
          className,
        )}
      >
        {isLoading ? (
          <Loader2 className={cn(iconClassName, 'animate-spin')} />
        ) : (
          <Send className={iconClassName} />
        )}
        {telegramLinked && (
          <span
            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--econ-positive)] ring-2 ring-[var(--bg-card)]"
            aria-hidden="true"
          />
        )}
      </button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Telegram taklif havolasi"
        description={
          invite ? `${invite.fullName} uchun bir martalik havola` : undefined
        }
      >
        {invite && (
          <div className="space-y-4">
            <ol className="space-y-1.5 text-sm text-[var(--text-secondary)]">
              <li>1. Quyidagi havolani xodimga Telegram orqali yuboring.</li>
              <li>
                2. Xodim havolani ochib «CRM kabinetini ochish» tugmasini
                bosadi — parol va kod kerak emas.
              </li>
            </ol>

            <div
              className="rounded-xl border p-3"
              style={{
                background: 'var(--bg-secondary)',
                borderColor: 'var(--border-primary)',
              }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Havola
              </p>
              <p className="mt-1.5 select-all break-all font-mono text-xs text-[var(--text-primary)]">
                {invite.deepLink || 'Bot nomi sozlanmagan'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!invite.deepLink}
                  className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors disabled:opacity-50"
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
                {invite.deepLink && (
                  <a
                    href={invite.deepLink}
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
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                Bir marta ishlaydi · 7 kun amal qiladi
                {invite.expiresAt
                  ? ` (${formatExpiry(invite.expiresAt)} gacha)`
                  : ''}
              </span>
            </div>

            <p className="text-xs text-[var(--text-dim)]">
              Yangi havola yaratilsa, avvalgi ishlatilmagan havola bekor
              bo&apos;ladi.
            </p>

            {invite.telegramLinked && (
              <div
                className="rounded-lg border p-3 text-xs leading-relaxed"
                style={{
                  background: 'var(--accent-subtle)',
                  borderColor: 'var(--border-primary)',
                  color: 'var(--text-secondary)',
                }}
              >
                Bu xodim allaqachon Telegram bilan ulangan. Havola yangi
                Telegram akkauntda ochilsa, ulanish o&apos;sha akkauntga
                o&apos;tadi.
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCreate}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-60"
                style={{ borderColor: 'var(--border-primary)' }}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Yangi havola yaratish
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
