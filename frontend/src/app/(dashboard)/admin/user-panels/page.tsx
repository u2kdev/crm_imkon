'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  Input,
  ListSkeleton,
  Modal,
  SearchInput,
  Skeleton,
} from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { cn } from '@/lib/utils';
import {
  Users,
  RefreshCw,
  Eye,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
  Phone,
  Mail,
  User,
  FileText,
  Copy,
  Check,
  KeyRound,
  Loader2,
} from 'lucide-react';

// TYPES

interface UserPanel {
  id: string;
  login: string;
  fullName: string;
  phone: string;
  email: string;
  visaStatus: string;
  isActive: boolean;
  createdAt: string;
  lead?: {
    id: string;
    firstName: string;
    lastName: string;
    fullName?: string;
    phone: string;
    email?: string;
    status: string;
    country?: { name: string };
    vacancy?: { title: string };
  };
}

const visaStatusConfig: Record<
  string,
  {
    label: string;
    variant: 'warning' | 'success' | 'error' | 'primary';
    icon: React.ElementType;
  }
> = {
  processing: {
    label: 'Jarayonda',
    variant: 'warning',
    icon: Clock,
  },
  approved: {
    label: 'Tasdiqlangan',
    variant: 'success',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rad etilgan',
    variant: 'error',
    icon: XCircle,
  },
  completed: {
    label: 'Yakunlangan',
    variant: 'primary',
    icon: CheckCircle2,
  },
};

// MAIN PAGE

export default function AdminUserPanelsPage() {
  const { success, error: toastError } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [userPanels, setUserPanels] = useState<UserPanel[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // View modal
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewingPanel, setViewingPanel] = useState<UserPanel | null>(null);
  const [panelDetails, setPanelDetails] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Send message modal
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messagingPanel, setMessagingPanel] = useState<UserPanel | null>(null);
  const [messageForm, setMessageForm] = useState({ title: '', message: '' });
  const [messageErrors, setMessageErrors] = useState<Record<string, string>>(
    {},
  );
  const [isSending, setIsSending] = useState(false);

  // Copy feedback
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [resetCredentials, setResetCredentials] = useState<{
    login: string;
    password: string;
  } | null>(null);
  const [confirmResetPassword, setConfirmResetPassword] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const handleResetPassword = async (panel: UserPanel) => {
    if (!confirmResetPassword) {
      setConfirmResetPassword(true);
      return;
    }
    setIsResettingPassword(true);
    try {
      const response = await adminApi.resetUserPanelPassword(panel.id);
      const data = response.data?.userPanel || response.data;
      setResetCredentials({
        login: data?.login || panel.login,
        password: data?.password || '',
      });
      setConfirmResetPassword(false);
      success('Parol yangilandi. Yangi parolni hozir saqlab oling.');
    } catch (err: any) {
      toastError(err?.response?.data?.message || 'Parolni yangilashda xatolik');
    } finally {
      setIsResettingPassword(false);
    }
  };
  const fetchUserPanels = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await adminApi.getUserPanels();
      const panels = response.data.data || response.data || [];
      const mapped: UserPanel[] = panels.map((p: Record<string, unknown>) => ({
        id: p.id,
        login: p.login || '',
        fullName:
          p.fullName ||
          (p.lead
            ? `${(p.lead as Record<string, unknown>).firstName || ''} ${(p.lead as Record<string, unknown>).lastName || ''}`.trim()
            : ''),
        phone: p.phone || (p.lead as Record<string, unknown>)?.phone || '',
        email: p.email || (p.lead as Record<string, unknown>)?.email || '',
        visaStatus: (p.visaStatus as string) || 'processing',
        isActive: (p.isActive as boolean) ?? true,
        createdAt: p.createdAt as string,
        lead: p.lead as UserPanel['lead'],
      }));
      setUserPanels(mapped);
    } catch (err) {
      console.error('Error loading user panels:', err);
      toastError('User panellarni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchUserPanels();
  }, [fetchUserPanels]);
  const openView = async (panel: UserPanel) => {
    setViewingPanel(panel);
    setResetCredentials(null);
    setConfirmResetPassword(false);
    setShowViewModal(true);
    setIsLoadingDetails(true);
    try {
      const response = await adminApi.getUserPanel(panel.id);
      setPanelDetails(response.data);
    } catch {
      setPanelDetails(null);
      toastError('Tafsilotlarni yuklashda xatolik');
    } finally {
      setIsLoadingDetails(false);
    }
  };
  const openMessage = (panel: UserPanel) => {
    setMessagingPanel(panel);
    setMessageForm({ title: '', message: '' });
    setMessageErrors({});
    setShowMessageModal(true);
  };

  const validateMessageForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!messageForm.title.trim()) errors.title = 'Sarlavha kiritilishi shart';
    if (!messageForm.message.trim())
      errors.message = 'Xabar matni kiritilishi shart';
    setMessageErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSendMessage = async () => {
    if (!messagingPanel || !validateMessageForm()) return;
    setIsSending(true);
    try {
      await adminApi.updateUserPanel(messagingPanel.id, {
        notification: {
          title: messageForm.title,
          message: messageForm.message,
        },
      });
      setShowMessageModal(false);
      success('Xabar muvaffaqiyatli yuborildi');
    } catch {
      toastError('Xabar yuborishda xatolik');
    } finally {
      setIsSending(false);
    }
  };
  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    success('Nusxalandi!');
    setTimeout(() => setCopiedField(null), 2000);
  };
  const filteredPanels = userPanels.filter((panel) => {
    const s = searchQuery.toLowerCase();
    return (
      panel.fullName.toLowerCase().includes(s) ||
      panel.login.toLowerCase().includes(s) ||
      panel.phone.includes(searchQuery) ||
      panel.email.toLowerCase().includes(s)
    );
  });
  if (isLoading) {
    return (
      <div className="space-y-3 sm:space-y-4">
        <Breadcrumb
          items={[
            { label: 'Admin', href: '/admin' },
            { label: 'User Panellar' },
          ]}
        />
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-2xl sm:h-11 sm:w-11" />
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3 w-56 max-w-[60vw]" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[84px] rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-11 w-full rounded-xl" />
        <div className="overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]">
          <ListSkeleton count={6} />
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Jami',
      value: userPanels.length,
      icon: Users,
      tone: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
    },
    {
      label: 'Faol',
      value: userPanels.filter((p) => p.isActive).length,
      icon: CheckCircle2,
      tone: 'bg-[var(--success-soft)] text-[var(--success)]',
    },
    {
      label: 'Jarayonda',
      value: userPanels.filter((p) => p.visaStatus === 'processing').length,
      icon: Clock,
      tone: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    },
    {
      label: 'Yakunlangan',
      value: userPanels.filter(
        (p) =>
          p.visaStatus === 'completed' || p.visaStatus === 'approved',
      ).length,
      icon: CheckCircle2,
      tone: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
    },
  ];

  const closeViewModal = () => {
    setShowViewModal(false);
    setPanelDetails(null);
    setResetCredentials(null);
    setConfirmResetPassword(false);
  };

  // RENDER
  return (
    <div className="space-y-3 sm:space-y-4">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'User Panellar' }]}
      />

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-muted)] text-[var(--accent-primary)] sm:h-11 sm:w-11">
            <Users className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[26px]">
              User Panellar
            </h1>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)] sm:text-xs">
              Foydalanuvchi panellarini boshqarish ·{' '}
              <span className="font-semibold tabular-nums text-[var(--accent-primary)]">
                {userPanels.length}
              </span>{' '}
              ta panel
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="md"
          onClick={() => fetchUserPanels()}
          aria-label="Yangilash"
          leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.8} />}
          className="w-full sm:w-auto"
        >
          Yangilash
        </Button>
      </div>

      {/* Stats */}
      <div
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"
        role="list"
        aria-label="Statistika"
      >
        {statCards.map((stat) => (
          <div
            key={stat.label}
            role="listitem"
            className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3.5 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-[11px] font-medium text-[var(--text-muted)] sm:text-xs">
                {stat.label}
              </p>
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                  stat.tone,
                )}
              >
                <stat.icon className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
            </div>
            <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[var(--text-primary)] sm:text-[26px]">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Search */}
      <SearchInput
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Ism, login, email yoki telefon bo'yicha qidirish..."
        aria-label="User panellarni qidirish"
        clearable
      />

      {/* Panels list */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]">
        {filteredPanels.length === 0 ? (
          <EmptyState
            icon={
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--text-muted)]">
                <Users className="h-7 w-7" strokeWidth={1.6} />
              </div>
            }
            title="User panellar topilmadi"
            message="Qidiruv parametrlarini o'zgartiring"
            action={
              searchQuery
                ? {
                    label: 'Qidiruvni tozalash',
                    onClick: () => setSearchQuery(''),
                    variant: 'secondary',
                  }
                : undefined
            }
            className="py-12"
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left" role="table">
                <thead>
                  <tr className="border-b border-[var(--border-secondary)] bg-[var(--bg-surface)]">
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Foydalanuvchi
                    </th>
                    <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Login
                    </th>
                    <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Telefon
                    </th>
                    <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Viza statusi
                    </th>
                    <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Sana
                    </th>
                    <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Amallar
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-secondary)]">
                  {filteredPanels.map((panel) => {
                    const vs =
                      visaStatusConfig[panel.visaStatus] ||
                      visaStatusConfig.processing;
                    const VsIcon = vs.icon;
                    return (
                      <tr
                        key={panel.id}
                        className="transition-colors hover:bg-[var(--bg-hover)]"
                      >
                        <td className="px-4 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src="/default-avatar.svg"
                              alt="avatar"
                              className="h-9 w-9 shrink-0 rounded-full bg-[var(--bg-surface)]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                                {panel.fullName || '-'}
                              </p>
                              <p className="truncate text-xs text-[var(--text-muted)]">
                                {panel.email || '-'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="whitespace-nowrap font-mono text-xs text-[var(--text-secondary)]">
                            {panel.login || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="whitespace-nowrap text-[13px] tabular-nums text-[var(--text-secondary)]">
                            {panel.phone || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge
                            variant={vs.variant}
                            size="sm"
                            className="whitespace-nowrap"
                          >
                            <VsIcon className="h-3 w-3" strokeWidth={1.9} />
                            {vs.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="whitespace-nowrap text-xs tabular-nums text-[var(--text-muted)]">
                            {panel.createdAt
                              ? new Date(panel.createdAt).toLocaleDateString(
                                  'uz-UZ',
                                )
                              : '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <IconButton
                              variant="ghost"
                              size="sm"
                              onClick={() => openView(panel)}
                              aria-label={`${panel.fullName} ko'rish`}
                              title="Ko'rish"
                            >
                              <Eye className="h-4 w-4" strokeWidth={1.8} />
                            </IconButton>
                            <IconButton
                              variant="ghost"
                              size="sm"
                              onClick={() => openMessage(panel)}
                              aria-label={`${panel.fullName} ga xabar yuborish`}
                              title="Xabar yuborish"
                            >
                              <Send className="h-4 w-4" strokeWidth={1.8} />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-[var(--border-secondary)] md:hidden">
              {filteredPanels.map((panel) => {
                const vs =
                  visaStatusConfig[panel.visaStatus] ||
                  visaStatusConfig.processing;
                const VsIcon = vs.icon;
                return (
                  <div key={panel.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <img
                        src="/default-avatar.svg"
                        alt="avatar"
                        className="h-10 w-10 shrink-0 rounded-full bg-[var(--bg-surface)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {panel.fullName || '-'}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                              {panel.email || '-'}
                            </p>
                          </div>
                          <Badge
                            variant={vs.variant}
                            size="sm"
                            className="shrink-0 whitespace-nowrap"
                          >
                            <VsIcon className="h-3 w-3" strokeWidth={1.9} />
                            {vs.label}
                          </Badge>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                          <span className="inline-flex min-w-0 items-center gap-1">
                            <User className="h-3 w-3 shrink-0" strokeWidth={1.9} />
                            <span className="max-w-[140px] truncate font-mono">
                              {panel.login || '-'}
                            </span>
                          </span>
                          <span className="inline-flex min-w-0 items-center gap-1">
                            <Phone className="h-3 w-3 shrink-0" strokeWidth={1.9} />
                            <span className="truncate tabular-nums">
                              {panel.phone || '-'}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 shrink-0" strokeWidth={1.9} />
                            <span className="tabular-nums">
                              {panel.createdAt
                                ? new Date(panel.createdAt).toLocaleDateString(
                                    'uz-UZ',
                                  )
                                : '-'}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openView(panel)}
                        aria-label={`${panel.fullName} ko'rish`}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.8} />
                        Ko&apos;rish
                      </button>
                      <button
                        type="button"
                        onClick={() => openMessage(panel)}
                        aria-label={`${panel.fullName} ga xabar yuborish`}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-muted)]"
                      >
                        <Send className="h-4 w-4" strokeWidth={1.8} />
                        Xabar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* View modal */}
      <Modal
        isOpen={showViewModal}
        onClose={closeViewModal}
        title="User Panel tafsilotlari"
        size="md"
      >
        {viewingPanel && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/default-avatar.svg"
                alt="avatar"
                className="h-14 w-14 shrink-0 rounded-full bg-[var(--bg-surface)]"
              />
              <div className="min-w-0">
                <h3 className="truncate text-[17px] font-semibold text-[var(--text-primary)]">
                  {viewingPanel.fullName}
                </h3>
                <div className="mt-1.5">
                  {(() => {
                    const vs =
                      visaStatusConfig[viewingPanel.visaStatus] ||
                      visaStatusConfig.processing;
                    const VsIcon = vs.icon;
                    return (
                      <Badge variant={vs.variant} size="sm">
                        <VsIcon className="h-3 w-3" strokeWidth={1.9} />
                        {vs.label}
                      </Badge>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] divide-y divide-[var(--border-secondary)]">
              <div className="flex items-center gap-3 px-4 py-3">
                <User
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  strokeWidth={1.8}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-[var(--text-muted)]">Login</p>
                  <p className="truncate font-mono text-[13px] font-medium text-[var(--text-primary)]">
                    {viewingPanel.login || '-'}
                  </p>
                </div>
                {viewingPanel.login && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(viewingPanel.login, 'login')}
                    aria-label="Login nusxalash"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    {copiedField === 'login' ? (
                      <Check
                        className="h-4 w-4 text-[var(--success)]"
                        strokeWidth={1.9}
                      />
                    ) : (
                      <Copy className="h-4 w-4" strokeWidth={1.8} />
                    )}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3 px-4 py-3">
                <Phone
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  strokeWidth={1.8}
                />
                <div className="min-w-0">
                  <p className="text-[11px] text-[var(--text-muted)]">Telefon</p>
                  <p className="truncate text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                    {viewingPanel.phone || '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-4 py-3">
                <Mail
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  strokeWidth={1.8}
                />
                <div className="min-w-0">
                  <p className="text-[11px] text-[var(--text-muted)]">Email</p>
                  <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                    {viewingPanel.email || '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-4 py-3">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  strokeWidth={1.8}
                />
                <div className="min-w-0">
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Yaratilgan sana
                  </p>
                  <p className="truncate text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                    {viewingPanel.createdAt
                      ? new Date(viewingPanel.createdAt).toLocaleDateString(
                          'uz-UZ',
                        )
                      : '-'}
                  </p>
                </div>
              </div>
            </div>

            {resetCredentials && (
              <div className="space-y-2 rounded-2xl border border-[var(--border-card)] bg-[var(--success-soft)] p-3">
                <p className="text-xs font-semibold text-[var(--success)]">
                  Yangi parol (faqat shu yerda ko&apos;rinadi — hozir saqlab
                  oling)
                </p>
                {[
                  { label: 'Login', value: resetCredentials.login },
                  { label: 'Parol', value: resetCredentials.password },
                ].map((cred) => (
                  <div
                    key={cred.label}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {cred.label}
                      </p>
                      <p className="break-all font-mono text-[13px] text-[var(--text-primary)]">
                        {cred.value}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(cred.value || '', cred.label)
                      }
                      aria-label={`${cred.label} nusxalash`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                    >
                      {copiedField === cred.label ? (
                        <Check
                          className="h-4 w-4 text-[var(--success)]"
                          strokeWidth={1.9}
                        />
                      ) : (
                        <Copy className="h-4 w-4" strokeWidth={1.8} />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {(() => {
              const leadData =
                ((panelDetails as Record<string, unknown>)?.lead as Record<
                  string,
                  unknown
                >) || (viewingPanel.lead as Record<string, unknown>);
              if (!leadData) return null;
              return (
                <div className="border-t border-[var(--border-secondary)] pt-4">
                  <h4 className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                    <FileText
                      className="h-4 w-4 text-[var(--text-muted)]"
                      strokeWidth={1.8}
                    />
                    Lead ma&apos;lumotlari
                  </h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="min-w-0 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Ism</p>
                      <p className="mt-0.5 break-words text-[13px] font-medium text-[var(--text-primary)]">
                        {String(leadData.firstName || '')}{' '}
                        {String(leadData.lastName || '')}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Status
                      </p>
                      <p className="mt-0.5 break-words text-[13px] font-medium text-[var(--text-primary)]">
                        {String(leadData.status || '-')}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
            {(() => {
              const docs = (panelDetails as Record<string, unknown>)
                ?.documents as Array<Record<string, unknown>> | undefined;
              if (!docs || docs.length === 0) return null;
              return (
                <div className="border-t border-[var(--border-secondary)] pt-4">
                  <h4 className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                    <FileText
                      className="h-4 w-4 text-[var(--text-muted)]"
                      strokeWidth={1.8}
                    />
                    Hujjatlar ({docs.length})
                  </h4>
                  <div className="overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] divide-y divide-[var(--border-secondary)]">
                    {docs.map((doc: Record<string, unknown>) => (
                      <div
                        key={String(doc.id)}
                        className="flex items-center gap-2.5 px-3 py-2.5 text-[13px]"
                      >
                        <FileText
                          className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                          strokeWidth={1.8}
                        />
                        <span className="min-w-0 truncate text-[var(--text-secondary)]">
                          {String(
                            doc.originalName || doc.fileName || 'Hujjat',
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {isLoadingDetails && (
              <div className="flex items-center justify-center gap-2 py-3">
                <Loader2
                  className="h-4 w-4 animate-spin text-[var(--accent-primary)]"
                  strokeWidth={1.9}
                />
                <span className="text-xs text-[var(--text-muted)]">
                  Tafsilotlar yuklanmoqda...
                </span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-secondary)] pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => handleResetPassword(viewingPanel)}
                disabled={isResettingPassword}
                leftIcon={<KeyRound className="h-4 w-4" strokeWidth={1.8} />}
                className="w-full whitespace-normal text-[var(--warning)] sm:w-auto"
              >
                {isResettingPassword
                  ? 'Yangilanmoqda...'
                  : confirmResetPassword
                    ? 'Tasdiqlash: eski parol ishlamaydi'
                    : 'Parolni yangilash'}
              </Button>
              {confirmResetPassword && (
                <Button
                  variant="secondary"
                  onClick={() => setConfirmResetPassword(false)}
                  className="w-full text-[var(--text-secondary)] sm:w-auto"
                >
                  Bekor qilish
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={closeViewModal}
                className="w-full text-[var(--text-secondary)] sm:w-auto"
              >
                Yopish
              </Button>
              <Button
                onClick={() => {
                  setShowViewModal(false);
                  setResetCredentials(null);
                  setConfirmResetPassword(false);
                  openMessage(viewingPanel);
                }}
                leftIcon={<Send className="h-4 w-4" strokeWidth={1.8} />}
                className="w-full sm:w-auto"
              >
                Xabar yuborish
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Message modal */}
      <Modal
        isOpen={showMessageModal}
        onClose={() => setShowMessageModal(false)}
        title="Xabar yuborish"
        size="md"
      >
        {messagingPanel && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3">
              <img
                src="/default-avatar.svg"
                alt="avatar"
                className="h-10 w-10 shrink-0 rounded-full bg-[var(--bg-card)]"
              />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                  {messagingPanel.fullName}
                </p>
                <p className="mt-0.5 truncate text-xs tabular-nums text-[var(--text-muted)]">
                  {messagingPanel.phone}
                </p>
              </div>
            </div>

            <Input
              id="msg-title"
              label="Sarlavha *"
              type="text"
              value={messageForm.title}
              onChange={(e) => {
                setMessageForm({ ...messageForm, title: e.target.value });
                if (messageErrors.title)
                  setMessageErrors({ ...messageErrors, title: '' });
              }}
              placeholder="Xabar sarlavhasi"
              aria-required="true"
              error={messageErrors.title || undefined}
            />

            <div>
              <label
                htmlFor="msg-body"
                className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Xabar *
              </label>
              <textarea
                id="msg-body"
                value={messageForm.message}
                onChange={(e) => {
                  setMessageForm({ ...messageForm, message: e.target.value });
                  if (messageErrors.message)
                    setMessageErrors({ ...messageErrors, message: '' });
                }}
                rows={4}
                aria-required="true"
                aria-invalid={!!messageErrors.message}
                className={cn(
                  'input min-h-[112px] resize-none py-3',
                  messageErrors.message && 'input-error',
                )}
                placeholder="Xabar matnini yozing..."
              />
              {messageErrors.message && (
                <p className="mt-1.5 text-xs text-[var(--error)]">
                  {messageErrors.message}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-secondary)] pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setShowMessageModal(false)}
                className="w-full text-[var(--text-secondary)] sm:w-auto"
              >
                Bekor qilish
              </Button>
              <Button
                onClick={handleSendMessage}
                isLoading={isSending}
                leftIcon={<Send className="h-4 w-4" strokeWidth={1.8} />}
                className="w-full sm:w-auto"
              >
                Yuborish
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
