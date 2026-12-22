'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button, Modal } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { TableSkeleton } from '@/components/ui/Skeleton';
import {
  Users,
  Search,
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
  { label: string; color: string; icon: React.ElementType }
> = {
  processing: {
    label: 'Jarayonda',
    color: 'text-amber-400 bg-amber-500/10',
    icon: Clock,
  },
  approved: {
    label: 'Tasdiqlangan',
    color: 'text-emerald-400 bg-emerald-500/10',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rad etilgan',
    color: 'text-rose-400 bg-rose-500/10',
    icon: XCircle,
  },
  completed: {
    label: 'Yakunlangan',
    color: 'text-blue-400 bg-blue-500/10',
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
      <div className="space-y-5">
        <Breadcrumb
          items={[
            { label: 'Admin', href: '/admin' },
            { label: 'User Panellar' },
          ]}
        />
        <TableSkeleton rows={6} columns={6} />
      </div>
    );
  }

  // RENDER
  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'User Panellar' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-blue-500/[0.04] to-sky-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-sky-500/[0.03] to-blue-500/[0.01]" />

        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center shadow-lg shadow-blue-500/20 ring-2 ring-blue-500/10">
                <Users className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  User Panellar
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Foydalanuvchi panellarini boshqarish ·{' '}
                  <span className="text-[var(--accent)] font-semibold">
                    {userPanels.length}
                  </span>{' '}
                  ta panel
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => fetchUserPanels()}
              className="text-[var(--text-secondary)] h-8 text-xs border-[var(--border-primary)]"
              aria-label="Yangilash"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Yangilash
            </Button>
          </div>
        </div>
      </div>
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-3"
        role="list"
        aria-label="Statistika"
      >
        {[
          {
            label: 'Jami',
            value: userPanels.length,
            color: 'text-indigo-400',
          },
          {
            label: 'Faol',
            value: userPanels.filter((p) => p.isActive).length,
            color: 'text-emerald-400',
          },
          {
            label: 'Jarayonda',
            value: userPanels.filter((p) => p.visaStatus === 'processing')
              .length,
            color: 'text-amber-400',
          },
          {
            label: 'Yakunlangan',
            value: userPanels.filter(
              (p) =>
                p.visaStatus === 'completed' || p.visaStatus === 'approved',
            ).length,
            color: 'text-blue-400',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            role="listitem"
            className="crm-card rounded-xl p-4"
          >
            <p className="text-[var(--text-muted)] text-sm">{stat.label}</p>
            <p className={`text-2xl font-semibold ${stat.color} mt-1`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>
      <div className="crm-card rounded-xl p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Ism, login, email yoki telefon bo'yicha qidirish..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="User panellarni qidirish"
            className="w-full pl-10 pr-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>
      </div>
      <div className="crm-card rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" role="table">
            <thead>
              <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-surface)]">
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-4 py-3 uppercase">
                  Foydalanuvchi
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-4 py-3 uppercase">
                  Login
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-4 py-3 uppercase">
                  Telefon
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-4 py-3 uppercase">
                  Viza statusi
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-4 py-3 uppercase">
                  Sana
                </th>
                <th className="text-right text-xs font-medium text-[var(--text-muted)] px-4 py-3 uppercase">
                  Amallar
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {filteredPanels.map((panel) => {
                const vs =
                  visaStatusConfig[panel.visaStatus] ||
                  visaStatusConfig.processing;
                const VsIcon = vs.icon;
                return (
                  <tr
                    key={panel.id}
                    className="hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src="/default-avatar.svg"
                          alt="avatar"
                          className="w-9 h-9 rounded-lg"
                        />
                        <div>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {panel.fullName || '-'}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {panel.email || '-'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm font-mono text-[var(--text-secondary)]">
                        {panel.login || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-[var(--text-secondary)]">
                        {panel.phone || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${vs.color}`}
                      >
                        <VsIcon className="h-3 w-3" />
                        {vs.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-xs text-[var(--text-muted)]">
                        {panel.createdAt
                          ? new Date(panel.createdAt).toLocaleDateString(
                              'uz-UZ',
                            )
                          : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openView(panel)}
                          className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-indigo-500/10 hover:text-indigo-400 flex items-center justify-center transition-colors"
                          aria-label={`${panel.fullName} ko'rish`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openMessage(panel)}
                          className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-amber-500/10 hover:text-amber-400 flex items-center justify-center transition-colors"
                          aria-label={`${panel.fullName} ga xabar yuborish`}
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredPanels.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <div className="w-14 h-14 rounded-xl bg-[var(--bg-surface)] mx-auto mb-3 flex items-center justify-center">
                      <Users className="h-7 w-7 text-[var(--text-dim)]" />
                    </div>
                    <h3 className="font-medium text-[var(--text-primary)] mb-1">
                      User panellar topilmadi
                    </h3>
                    <p className="text-sm text-[var(--text-muted)]">
                      Qidiruv parametrlarini o&apos;zgartiring
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Modal
        isOpen={showViewModal}
        onClose={() => {
          setShowViewModal(false);
          setPanelDetails(null);
          setResetCredentials(null);
          setConfirmResetPassword(false);
        }}
        title="User Panel tafsilotlari"
      >
        {viewingPanel && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <img
                src="/default-avatar.svg"
                alt="avatar"
                className="w-14 h-14 rounded-xl"
              />
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {viewingPanel.fullName}
                </h3>
                {(() => {
                  const vs =
                    visaStatusConfig[viewingPanel.visaStatus] ||
                    visaStatusConfig.processing;
                  const VsIcon = vs.icon;
                  return (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${vs.color}`}
                    >
                      <VsIcon className="h-3 w-3" /> {vs.label}
                    </span>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <User className="h-4 w-4 text-[var(--text-dim)] flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[var(--text-muted)]">Login</p>
                  <p className="text-sm font-mono font-medium text-[var(--text-primary)]">
                    {viewingPanel.login || '-'}
                  </p>
                </div>
                {viewingPanel.login && (
                  <button
                    onClick={() => copyToClipboard(viewingPanel.login, 'login')}
                    aria-label="Login nusxalash"
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    {copiedField === 'login' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                    )}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Phone className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Telefon</p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {viewingPanel.phone || '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Mail className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Email</p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {viewingPanel.email || '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Calendar className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Yaratilgan sana
                  </p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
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
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-2">
                <p className="text-xs font-medium text-emerald-400">
                  Yangi parol (faqat shu yerda ko&apos;rinadi — hozir saqlab oling)
                </p>
                {[
                  { label: 'Login', value: resetCredentials.login },
                  { label: 'Parol', value: resetCredentials.password },
                ].map((cred) => (
                  <div
                    key={cred.label}
                    className="flex items-center justify-between gap-2 rounded-md bg-[var(--bg-surface)] px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] text-[var(--text-dim)]">{cred.label}</p>
                      <p className="font-mono text-sm text-[var(--text-primary)] break-all">
                        {cred.value}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(cred.value || '', cred.label)}
                      aria-label={`${cred.label} nusxalash`}
                      className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      {copiedField === cred.label ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[var(--text-dim)]" />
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
                <div className="border-t border-[var(--border-primary)] pt-4">
                  <h4 className="text-sm font-medium text-[var(--text-primary)] mb-3 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--text-dim)]" /> Lead
                    ma&apos;lumotlari
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 bg-[var(--bg-surface)] rounded-lg">
                      <p className="text-xs text-[var(--text-muted)]">Ism</p>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {String(leadData.firstName || '')}{' '}
                        {String(leadData.lastName || '')}
                      </p>
                    </div>
                    <div className="p-2.5 bg-[var(--bg-surface)] rounded-lg">
                      <p className="text-xs text-[var(--text-muted)]">Status</p>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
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
                <div className="border-t border-[var(--border-primary)] pt-4">
                  <h4 className="text-sm font-medium text-[var(--text-primary)] mb-3 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--text-dim)]" />{' '}
                    Hujjatlar ({docs.length})
                  </h4>
                  <div className="space-y-2">
                    {docs.map((doc: Record<string, unknown>) => (
                      <div
                        key={String(doc.id)}
                        className="flex items-center gap-2 p-2 bg-[var(--bg-surface)] rounded-lg text-sm"
                      >
                        <FileText className="h-4 w-4 text-[var(--text-dim)]" />
                        <span className="text-[var(--text-secondary)]">
                          {String(doc.originalName || doc.fileName || 'Hujjat')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {isLoadingDetails && (
              <div className="flex items-center justify-center py-4">
                <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <span className="ml-2 text-sm text-[var(--text-muted)]">
                  Tafsilotlar yuklanmoqda...
                </span>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-primary)]">
              <Button
                variant="outline"
                onClick={() => handleResetPassword(viewingPanel)}
                disabled={isResettingPassword}
                className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
              >
                <KeyRound className="h-4 w-4 mr-2" />
                {isResettingPassword
                  ? 'Yangilanmoqda...'
                  : confirmResetPassword
                    ? 'Tasdiqlash: eski parol ishlamaydi'
                    : 'Parolni yangilash'}
              </Button>
              {confirmResetPassword && (
                <Button
                  variant="outline"
                  onClick={() => setConfirmResetPassword(false)}
                  className="text-[var(--text-secondary)]"
                >
                  Bekor qilish
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setShowViewModal(false);
                  setPanelDetails(null);
                  setResetCredentials(null);
                  setConfirmResetPassword(false);
                }}
                className="text-[var(--text-secondary)]"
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
                className="bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Send className="h-4 w-4 mr-2" /> Xabar yuborish
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={showMessageModal}
        onClose={() => setShowMessageModal(false)}
        title="Xabar yuborish"
      >
        {messagingPanel && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-indigo-500/10 rounded-lg border border-indigo-500/20">
              <img
                src="/default-avatar.svg"
                alt="avatar"
                className="w-10 h-10 rounded-lg"
              />
              <div>
                <p className="font-medium text-[var(--text-primary)]">
                  {messagingPanel.fullName}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {messagingPanel.phone}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="msg-title"
                className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Sarlavha *
              </label>
              <input
                id="msg-title"
                type="text"
                value={messageForm.title}
                onChange={(e) => {
                  setMessageForm({ ...messageForm, title: e.target.value });
                  if (messageErrors.title)
                    setMessageErrors({ ...messageErrors, title: '' });
                }}
                aria-required="true"
                aria-invalid={!!messageErrors.title}
                className={`w-full px-3 py-2 rounded-lg border ${messageErrors.title ? 'border-rose-500' : 'border-[var(--border-primary)]'} bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40`}
                placeholder="Xabar sarlavhasi"
              />
              {messageErrors.title && (
                <p className="text-rose-400 text-xs mt-1">
                  {messageErrors.title}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="msg-body"
                className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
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
                className={`w-full px-3 py-2 rounded-lg border ${messageErrors.message ? 'border-rose-500' : 'border-[var(--border-primary)]'} bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none`}
                placeholder="Xabar matnini yozing..."
              />
              {messageErrors.message && (
                <p className="text-rose-400 text-xs mt-1">
                  {messageErrors.message}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-primary)]">
              <Button
                variant="outline"
                onClick={() => setShowMessageModal(false)}
                className="text-[var(--text-secondary)]"
              >
                Bekor qilish
              </Button>
              <Button
                onClick={handleSendMessage}
                disabled={isSending}
                className="bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                {isSending ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Yuborish
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
