'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { ropApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { TableSkeleton } from '@/components/ui/Skeleton';
import {
  Users,
  Search,
  RefreshCw,
  Eye,
  LogIn,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
  Phone,
  Mail,
  User,
  Globe,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';

/* ─────────── Types ─────────── */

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
    country?: { id: string; name: string };
  };
}

interface Country {
  id: string;
  name: string;
}

/* ─────────── Visa configs ─────────── */

const visaStatusConfig: Record<
  string,
  { label: string; color: string; bg: string; icon: React.ElementType }
> = {
  pending: {
    label: 'Kutilmoqda',
    color: 'text-[var(--text-secondary)]',
    bg: 'bg-[var(--bg-surface)]',
    icon: Clock,
  },
  processing: {
    label: 'Jarayonda',
    color: 'text-[var(--warning)]',
    bg: 'bg-[var(--warning-soft)]',
    icon: Clock,
  },
  approved: {
    label: 'Tasdiqlangan',
    color: 'text-[var(--econ-positive)]',
    bg: 'bg-[var(--success-soft)]',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rad etilgan',
    color: 'text-[var(--econ-negative)]',
    bg: 'bg-[var(--error-soft)]',
    icon: XCircle,
  },
  completed: {
    label: 'Yakunlangan',
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
    icon: CheckCircle2,
  },
};

const defaultVisaConfig = visaStatusConfig.pending;

/* ─────────── Page ─────────── */

export default function RopUserPanelsPage() {
  const { success, error: toastError } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [userPanels, setUserPanels] = useState<UserPanel[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [countries, setCountries] = useState<Country[]>([]);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  /* ─── View modal ─── */
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewingPanel, setViewingPanel] = useState<UserPanel | null>(null);

  const LIMIT = 20;

  /* ─── Debounce search ─── */
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  /* ─── Fetch countries ─── */
  useEffect(() => {
    ropApi
      .getCountries()
      .then((res) => {
        const raw = res.data;
        const list = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.data)
            ? raw.data
            : [];
        setCountries(list);
      })
      .catch(() => {});
  }, []);

  /* ─── Fetch panels ─── */
  const fetchPanels = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: LIMIT };
      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedCountry) params.country = selectedCountry;
      const res = await ropApi.getUserPanels(params);
      const raw = res.data;
      // Handle different response shapes: { data: [...], total } or [...] or { data: { data: [...], total } }
      const resultData = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
          ? raw.data
          : [];
      const resultTotal = raw?.total ?? resultData.length;
      const panels: UserPanel[] = resultData.map(
        (p: Record<string, unknown>) => ({
          id: p.id || '',
          login: (p.login as string) || '',
          fullName:
            (p.fullName as string) ||
            (p.lead
              ? `${(p.lead as Record<string, unknown>).firstName || ''} ${(p.lead as Record<string, unknown>).lastName || ''}`.trim()
              : ''),
          phone:
            (p.phone as string) ||
            ((p.lead as Record<string, unknown>)?.phone as string) ||
            '',
          email:
            (p.email as string) ||
            ((p.lead as Record<string, unknown>)?.email as string) ||
            '',
          visaStatus: (p.visaStatus as string) || 'pending',
          isActive: (p.isActive as boolean) ?? true,
          createdAt: (p.createdAt as string) || '',
          lead: p.lead as UserPanel['lead'],
        }),
      );
      setUserPanels(panels);
      setTotal(resultTotal);
    } catch {
      toastError('User panellarni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, selectedCountry, toastError]);

  useEffect(() => {
    fetchPanels();
  }, [fetchPanels]);

  /* ─── Impersonate ─── */
  const handleImpersonate = async (panel: UserPanel) => {
    setImpersonatingId(panel.id);
    try {
      const res = await ropApi.impersonateUserPanel(panel.id);
      const data = res.data;
      // Open new tab with user panel, set tokens in new tab via URL hash
      const url = `/user-login?impersonate=1&token=${encodeURIComponent(data.accessToken)}&refreshToken=${encodeURIComponent(data.refreshToken)}&name=${encodeURIComponent(data.user?.fullName || panel.fullName)}`;
      window.open(url, '_blank');
      success(`${panel.fullName} paneliga kirish oynasi ochildi`);
    } catch {
      toastError('User panelga kirishda xatolik');
    } finally {
      setImpersonatingId(null);
    }
  };

  /* ─── Copy util ─── */
  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  /* ─── Format date ─── */
  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('uz-UZ', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  /* ─── Pagination ─── */
  const totalPages = Math.ceil(total / LIMIT);

  /* ─── Stats ─── */
  const stats = useMemo(() => {
    return {
      total,
      active: userPanels.filter((p) => p.isActive).length,
      processing: userPanels.filter((p) => p.visaStatus === 'processing')
        .length,
    };
  }, [userPanels, total]);

  /* ─── Breadcrumb ─── */
  const breadcrumbItems = [
    { label: 'Bosh sahifa', href: '/rop' },
    { label: 'Lid Panellar' },
  ];

  return (
    <div className="space-y-4">
      <Breadcrumb items={breadcrumbItems} />

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--accent)]" />
            Lid Panellar
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Admin tomonidan yaratilgan barcha foydalanuvchi panellari
          </p>
        </div>
        <button
          onClick={fetchPanels}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
          />
          Yangilash
        </button>
      </div>

      {/* ── Stats Cards ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: 'Jami panellar',
            value: stats.total,
            color: 'text-[var(--accent)]',
            bg: 'bg-[var(--accent)]/10',
            icon: Users,
          },
          {
            label: 'Faol',
            value: stats.active,
            color: 'text-[var(--econ-positive)]',
            bg: 'bg-[var(--success-soft)]',
            icon: CheckCircle2,
          },
          {
            label: 'Jarayonda',
            value: stats.processing,
            color: 'text-[var(--warning)]',
            bg: 'bg-[var(--warning-soft)]',
            icon: Clock,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)]/50 p-3"
          >
            <div className="flex items-center gap-2 mb-1">
              <div
                className={`w-7 h-7 rounded-lg ${stat.bg} flex items-center justify-center`}
              >
                <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
              </div>
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] font-medium">
                {stat.label}
              </span>
            </div>
            <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* ── Search & Filter ── */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ism, familiya, telefon bo'yicha qidirish..."
            className="w-full pl-9 pr-8 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/50"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-[var(--bg-hover)]"
            >
              <X className="h-3.5 w-3.5 text-[var(--text-dim)]" />
            </button>
          )}
        </div>
        <div className="relative">
          <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)]" />
          <select
            value={selectedCountry}
            onChange={(e) => {
              setSelectedCountry(e.target.value);
              setPage(1);
            }}
            className="pl-9 pr-8 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/50 appearance-none min-w-[160px]"
          >
            <option value="">Barcha davlatlar</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Filter className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[var(--text-dim)] pointer-events-none" />
        </div>
      </div>

      {/* ── Table ── */}
      <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)]/50 overflow-hidden">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={8} columns={5} />
          </div>
        ) : userPanels.length === 0 ? (
          <div className="text-center py-16">
            <Users className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-3 opacity-30" />
            <p className="text-sm text-[var(--text-muted)] mb-1">
              {debouncedSearch || selectedCountry
                ? 'Hech narsa topilmadi'
                : 'User panellar mavjud emas'}
            </p>
            <p className="text-xs text-[var(--text-dim)]">
              {debouncedSearch || selectedCountry
                ? "Qidiruv yoki filtrni o'zgartiring"
                : 'Admin tomonidan hali yaratilmagan'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[var(--border-primary)]/50">
                    <th className="px-4 py-2.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-dim)]">
                      Foydalanuvchi
                    </th>
                    <th className="px-4 py-2.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-dim)]">
                      Telefon
                    </th>
                    <th className="px-4 py-2.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-dim)]">
                      Davlat
                    </th>
                    <th className="px-4 py-2.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-dim)]">
                      Viza holati
                    </th>
                    <th className="px-4 py-2.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-dim)]">
                      Sana
                    </th>
                    <th className="px-4 py-2.5 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-dim)] text-right">
                      Amallar
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-primary)]/30">
                  {userPanels.map((panel) => {
                    const vc =
                      visaStatusConfig[panel.visaStatus] || defaultVisaConfig;
                    const VIcon = vc.icon;
                    return (
                      <tr
                        key={panel.id}
                        className="hover:bg-[var(--bg-hover)]/50 transition-colors group"
                      >
                        {/* User info */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[var(--accent)]/10 flex items-center justify-center flex-shrink-0">
                              <User className="h-4 w-4 text-[var(--accent)]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {panel.fullName}
                              </p>
                              <p className="text-[10px] text-[var(--text-dim)] truncate">
                                {panel.login}
                              </p>
                            </div>
                          </div>
                        </td>
                        {/* Phone */}
                        <td className="px-4 py-3">
                          <span className="text-xs text-[var(--text-secondary)] font-mono">
                            {panel.phone}
                          </span>
                        </td>
                        {/* Country */}
                        <td className="px-4 py-3">
                          <span className="text-xs text-[var(--text-secondary)]">
                            {panel.lead?.country?.name || '—'}
                          </span>
                        </td>
                        {/* Visa status */}
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${vc.bg} ${vc.color}`}
                          >
                            <VIcon className="h-2.5 w-2.5" />
                            {vc.label}
                          </span>
                        </td>
                        {/* Date */}
                        <td className="px-4 py-3">
                          <span className="text-xs text-[var(--text-dim)]">
                            {formatDate(panel.createdAt)}
                          </span>
                        </td>
                        {/* Actions */}
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => {
                                setViewingPanel(panel);
                                setShowViewModal(true);
                              }}
                              className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors opacity-0 group-hover:opacity-100"
                              title="Ko'rish"
                            >
                              <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            </button>
                            <button
                              onClick={() => handleImpersonate(panel)}
                              disabled={impersonatingId === panel.id}
                              className="p-1.5 rounded-lg hover:bg-[var(--accent-muted)] transition-colors group/imp relative"
                              title="Panelga kirish"
                            >
                              {impersonatingId === panel.id ? (
                                <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-primary)] animate-spin" />
                              ) : (
                                <LogIn className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-[var(--border-primary)]/30">
              {userPanels.map((panel) => {
                const vc =
                  visaStatusConfig[panel.visaStatus] || defaultVisaConfig;
                const VIcon = vc.icon;
                return (
                  <div key={panel.id} className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[var(--accent)]/10 flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4 text-[var(--accent)]" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {panel.fullName}
                          </p>
                          <p className="text-[10px] text-[var(--text-dim)]">
                            {panel.login}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setViewingPanel(panel);
                            setShowViewModal(true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        </button>
                        <button
                          onClick={() => handleImpersonate(panel)}
                          disabled={impersonatingId === panel.id}
                          className="p-1.5 rounded-lg hover:bg-[var(--accent-muted)]"
                        >
                          {impersonatingId === panel.id ? (
                            <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-primary)] animate-spin" />
                          ) : (
                            <LogIn className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[var(--text-dim)]">
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {panel.phone}
                      </span>
                      {panel.lead?.country?.name && (
                        <span className="flex items-center gap-1">
                          <Globe className="h-3 w-3" />{' '}
                          {panel.lead.country.name}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${vc.bg} ${vc.color}`}
                      >
                        <VIcon className="h-2.5 w-2.5" />
                        {vc.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-[var(--text-dim)]">
            {total} ta paneldan {(page - 1) * LIMIT + 1}–
            {Math.min(page * LIMIT, total)} ko&apos;rsatilmoqda
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            </button>
            <span className="text-xs text-[var(--text-secondary)] px-2 font-medium">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
            >
              <ChevronRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            </button>
          </div>
        </div>
      )}

      {/* ── View Modal ── */}
      {showViewModal && viewingPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowViewModal(false)}
          />
          <div className="relative w-full max-w-md bg-[var(--bg-card)] border border-[var(--border-primary)]/50 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-4 border-b border-[var(--border-primary)]/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--accent)]/10 flex items-center justify-center">
                    <User className="h-5 w-5 text-[var(--accent)]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {viewingPanel.fullName}
                    </h3>
                    <p className="text-[11px] text-[var(--text-dim)]">
                      {viewingPanel.login}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowViewModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)]"
                >
                  <X className="h-4 w-4 text-[var(--text-muted)]" />
                </button>
              </div>
            </div>
            {/* Body */}
            <div className="p-4 space-y-3">
              {[
                {
                  icon: User,
                  label: 'Login',
                  value: viewingPanel.login,
                  copyable: true,
                },
                {
                  icon: Phone,
                  label: 'Telefon',
                  value: viewingPanel.phone,
                  copyable: true,
                },
                {
                  icon: Mail,
                  label: 'Email',
                  value: viewingPanel.email || '—',
                  copyable: !!viewingPanel.email,
                },
                {
                  icon: Globe,
                  label: 'Davlat',
                  value: viewingPanel.lead?.country?.name || '—',
                  copyable: false,
                },
                {
                  icon: Calendar,
                  label: 'Yaratilgan',
                  value: formatDate(viewingPanel.createdAt),
                  copyable: false,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]/30"
                >
                  <item.icon className="h-3.5 w-3.5 text-[var(--text-dim)] flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                      {item.label}
                    </p>
                    <p className="text-sm text-[var(--text-primary)] font-medium truncate">
                      {item.value}
                    </p>
                  </div>
                  {item.copyable && item.value !== '—' && (
                    <button
                      onClick={() =>
                        copyToClipboard(item.value, `modal-${item.label}`)
                      }
                      className="p-1 rounded hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      {copiedField === `modal-${item.label}` ? (
                        <Check className="h-3 w-3 text-[var(--econ-positive)]" />
                      ) : (
                        <Copy className="h-3 w-3 text-[var(--text-dim)]" />
                      )}
                    </button>
                  )}
                </div>
              ))}

              {/* Visa status */}
              {(() => {
                const vc =
                  visaStatusConfig[viewingPanel.visaStatus] ||
                  defaultVisaConfig;
                const VIcon = vc.icon;
                return (
                  <div
                    className={`flex items-center gap-2 p-2.5 rounded-lg ${vc.bg} border border-[var(--border-primary)]/20`}
                  >
                    <VIcon className={`h-4 w-4 ${vc.color}`} />
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                        Viza holati
                      </p>
                      <p className={`text-sm font-semibold ${vc.color}`}>
                        {vc.label}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Lead status */}
              {viewingPanel.lead && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]/30">
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                  <div>
                    <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                      Lead holati
                    </p>
                    <p className="text-sm text-[var(--text-primary)] font-medium">
                      {viewingPanel.lead.status?.replace(/_/g, ' ') || '—'}
                    </p>
                  </div>
                </div>
              )}
            </div>
            {/* Footer */}
            <div className="p-4 border-t border-[var(--border-primary)]/30">
              <button
                onClick={() => {
                  handleImpersonate(viewingPanel);
                  setShowViewModal(false);
                }}
                disabled={impersonatingId === viewingPanel.id}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] border border-[var(--accent-primary)]/40 transition-colors"
              >
                {impersonatingId === viewingPanel.id ? (
                  <RefreshCw className="h-4 w-4 text-[var(--accent-primary)] animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4 text-[var(--accent-primary)]" />
                )}
                <span className="text-sm font-semibold text-[var(--accent-primary)]">
                  Panelga kirish
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
