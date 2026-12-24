'use client';
import { localMonthStart, localMonthEnd } from '@/lib/date';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore, useThemeStore } from '@/store';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui';
import { authApi, getFileUrl, ropApi, operatorApi } from '@/lib/api';
import TelegramLinkCard from '@/components/settings/TelegramLinkCard';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  Globe,
  Sun,
  Moon,
  Shield,
  Key,
  Smartphone,
  Clock,
  LogOut,
  Check,
  Save,
  Settings,
  Palette,
  Camera,
  ChevronRight,
  Bell,
  Monitor,
  AlertTriangle,
  DollarSign,
  TrendingUp,
  Award,
  Wallet,
  X,
  ExternalLink,
  Loader2,
  Calendar,
  Send,
} from 'lucide-react';

type TabKey = 'profile' | 'appearance' | 'security' | 'sessions' | 'salary' | 'telegram';

const TABS: { key: TabKey; label: string; icon: any; description: string }[] = [
  {
    key: 'profile',
    label: 'Profil',
    icon: User,
    description: "Shaxsiy ma'lumotlar",
  },
  {
    key: 'appearance',
    label: "Ko'rinish",
    icon: Palette,
    description: 'Mavzu va til',
  },
  {
    key: 'security',
    label: 'Xavfsizlik',
    icon: Shield,
    description: 'Parol va 2FA',
  },
  {
    key: 'sessions',
    label: 'Sessiyalar',
    icon: Monitor,
    description: 'Faol qurilmalar',
  },
  {
    key: 'telegram',
    label: 'Telegram',
    icon: Send,
    description: 'Mini App ulanishi',
  },
  {
    key: 'salary',
    label: 'Oylik maosh',
    icon: Wallet,
    description: 'Maosh va KPI',
  },
];

const roleLabels: Record<string, string> = {
  ceo: 'Bosh Direktor',
  rop: "Bo'lim boshlig'i",
  admin: 'Administrator',
  operator: 'Operator',
};

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diff = now - date;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Hozir';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} kun oldin`;
  return new Date(dateStr).toLocaleDateString('uz-UZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function OperatorSettingsPage() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<TabKey>('profile');

  // Profile form
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Avatar
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Salary info
  const [salaryData, setSalaryData] = useState({ salary: 0, bonusPerLead: 0 });
  const fixedSalary = salaryData.salary;
  const bonusPerLead = salaryData.bonusPerLead;
  const [successLeads, setSuccessLeads] = useState(0);

  // Monthly KPI stats (current + previous months)
  const [previousMonths, setPreviousMonths] = useState<
    { month: string; label: string; count: number; dateFrom: string; dateTo: string; bonusPerLead: number; total: number; salary: number }[]
  >([]);

  // Success leads list modal
  const [showSuccessLeads, setShowSuccessLeads] = useState(false);
  const [successLeadsList, setSuccessLeadsList] = useState<any[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [leadsModalTitle, setLeadsModalTitle] = useState('');

  // Fetch fresh user profile from server (to get CEO-updated salary/bonus)
  useEffect(() => {
    const fetchFreshProfile = async () => {
      try {
        const res = await authApi.getProfile();
        const profile = res.data;
        if (profile) {
          // Update store with fresh data (use latest store state to avoid stale closure)
          const currentUser = useAuthStore.getState().user;
          setUser({ ...currentUser, ...profile });
          setSalaryData({
            salary: profile.salary ? Number(profile.salary) : 0,
            bonusPerLead: profile.kpiSettings?.bonusPerLead
              ? Number(profile.kpiSettings.bonusPerLead)
              : 0,
          });
        }
      } catch {
        // Use cached data if fetch fails
        const cachedUser = useAuthStore.getState().user;
        setSalaryData({
          salary: cachedUser?.salary ? Number(cachedUser.salary) : 0,
          bonusPerLead: cachedUser?.kpiSettings?.bonusPerLead
            ? Number(cachedUser.kpiSettings.bonusPerLead)
            : 0,
        });
      }
    };
    fetchFreshProfile();
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      if (user?.role !== 'operator') return;
      try {
        const res = await operatorApi.getSalaryHistory();
        const months: any[] = res.data || [];

        if (months.length > 0) {
          const current = months.find((m: any) => m.isCurrent);
          if (current) {
            setSuccessLeads(current.successCount || 0);
          }

          const prev = months
            .filter((m: any) => !m.isCurrent && m.successCount > 0)
            .map((m: any) => ({
              month: m.month,
              label: m.label,
              count: m.successCount,
              dateFrom: m.dateFrom,
              dateTo: m.dateTo,
              bonusPerLead: m.bonusPerLead,
              total: m.total,
              salary: m.salary,
            }));
          setPreviousMonths(prev);
        }
      } catch (err) {
        console.error('[salary-history] error:', err);
      }
    };
    fetchStats();
  }, [user?.role]);

  const totalSalary = fixedSalary + bonusPerLead * successLeads;

  const handleShowSuccessLeads = async (dateFrom?: string, dateTo?: string, title?: string) => {
    setLeadsModalTitle(title || 'Muvaffaqiyatli lidlar');
    setShowSuccessLeads(true);
    setIsLoadingLeads(true);
    try {
      // lead_history asosida to'g'ri ro'yxatni olish (salary-history bilan bir xil mantiq)
      const now = new Date();
      const df = dateFrom || localMonthStart(now.getFullYear(), now.getMonth());
      const dt = dateTo || localMonthEnd(now.getFullYear(), now.getMonth());

      const res = await operatorApi.getSuccessLeads({ dateFrom: df, dateTo: dt });
      setSuccessLeadsList(res.data || []);
    } catch {
      setSuccessLeadsList([]);
    } finally {
      setIsLoadingLeads(false);
    }
  };

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await authApi.uploadAvatar(formData);
      const newAvatar = res.data?.avatar;
      if (user && newAvatar) {
        setUser({ ...user, avatar: newAvatar });
      }
      toast('success', 'Muvaffaqiyatli', 'Profil rasmi yangilandi');
    } catch (err: any) {
      toast(
        'error',
        'Xatolik',
        err?.response?.data?.message || 'Rasm yuklashda xatolik',
      );
      setAvatarPreview(null);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const avatarUrl =
    avatarPreview || (user?.avatar ? getFileUrl(user.avatar) : null);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // 2FA
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);

  // Auto logout
  const [autoLogoutMinutes, setAutoLogoutMinutes] = useState(30);

  // Notifications
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Sessions
  const [sessions, setSessions] = useState<any[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const fetchSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const res = await authApi.getSessions();
      const data = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setSessions(data);
    } catch (err) {
      console.error('Sessions fetch error:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'sessions') {
      fetchSessions();
    }
  }, [activeTab]);

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      const res = await authApi.updateProfile({ fullName, email, phone });
      const updated = res.data;
      if (user) {
        setUser({
          ...user,
          fullName: updated.fullName || fullName,
          email: updated.email || email,
          phone: updated.phone || phone,
        });
      }
      toast('success', 'Muvaffaqiyatli', 'Profil yangilandi');
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message || 'Profilni yangilashda xatolik',
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast('error', 'Xatolik', 'Parollar mos kelmadi');
      return;
    }
    if (newPassword.length < 8) {
      toast(
        'error',
        'Xatolik',
        "Parol kamida 8 ta belgidan iborat bo'lishi kerak",
      );
      return;
    }
    setIsChangingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      toast('success', 'Muvaffaqiyatli', "Parol o'zgartirildi");
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message || "Parolni o'zgartirishda xatolik",
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogoutSession = async (sessionId: string) => {
    try {
      await authApi.revokeSession(sessionId);
      toast('success', 'Muvaffaqiyatli', 'Sessiya tugatildi');
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch {
      toast('error', 'Xatolik', 'Sessiyani tugatishda xatolik');
    }
  };

  const handleLogoutAllSessions = async () => {
    try {
      await authApi.revokeAllSessions();
      toast('success', 'Muvaffaqiyatli', 'Barcha sessiyalar tugatildi');
      fetchSessions();
    } catch {
      toast('error', 'Xatolik', 'Sessiyalarni tugatishda xatolik');
    }
  };

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const passwordStrength = (() => {
    if (!newPassword) return { level: 0, label: '', color: '' };
    let score = 0;
    if (newPassword.length >= 8) score++;
    if (newPassword.length >= 12) score++;
    if (/[A-Z]/.test(newPassword)) score++;
    if (/[0-9]/.test(newPassword)) score++;
    if (/[^A-Za-z0-9]/.test(newPassword)) score++;
    if (score <= 1) return { level: 1, label: 'Zaif', color: 'bg-[var(--error-soft)]' };
    if (score <= 3)
      return { level: 2, label: "O'rtacha", color: 'bg-[var(--warning-soft)]' };
    return { level: 3, label: 'Kuchli', color: 'bg-[var(--success-soft)]' };
  })();

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-6 mb-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-[var(--accent-primary)] to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="relative flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center ring-1 ring-[var(--accent-primary)]/40">
              <Settings className="w-7 h-7 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                Sozlamalar
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                Profil va tizim sozlamalarini boshqaring
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          {/* Sidebar */}
          <div className="space-y-2">
            {/* Profile Card */}
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-5 mb-4">
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-3 group">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={user?.fullName || 'Avatar'}
                      className="w-20 h-20 rounded-full object-cover border-2 border-[var(--accent-primary)]/40 shadow-lg"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg border-2 border-[var(--accent-primary)]/40">
                      <User className="w-9 h-9 text-white" />
                    </div>
                  )}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[var(--accent-muted)] text-white flex items-center justify-center shadow-lg hover:bg-[var(--accent-muted)] transition-colors"
                  >
                    {isUploadingAvatar ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </div>
                <h3 className="font-bold text-[var(--text-primary)]">
                  {user?.fullName || 'Profil'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {user?.email || ''}
                </p>
                <span className="mt-2 px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40">
                  {roleLabels[user?.role || ''] ||
                    user?.role?.toUpperCase() ||
                    ''}
                </span>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-2">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl mb-1 last:mb-0 transition text-left ${
                      isActive
                        ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${isActive ? 'bg-[var(--accent-muted)]' : 'bg-[var(--bg-primary)]'}`}
                    >
                      <Icon
                        className={`w-4 h-4 ${isActive ? 'text-[var(--accent-primary)]' : ''}`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium ${isActive ? 'text-[var(--accent-primary)]' : ''}`}
                      >
                        {tab.label}
                      </p>
                      <p className="text-[10px] text-[var(--text-dim)] truncate">
                        {tab.description}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 flex-shrink-0 transition-transform ${isActive ? 'text-[var(--accent-primary)]' : 'opacity-0'}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content Area */}
          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] overflow-hidden">
            {/* ───────── PROFILE TAB ───────── */}
            {activeTab === 'profile' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Shaxsiy ma&#39;lumotlar
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Ism, email va telefon raqamingizni yangilang
                  </p>
                </div>
                <div className="p-6 space-y-5">
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                        To&#39;liq ism
                      </label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[var(--text-dim)]" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full pl-11 pr-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                          placeholder="Ismingizni kiriting"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[var(--text-dim)]" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-11 pr-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                          placeholder="email@example.com"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                        Telefon
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[var(--text-dim)]" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full pl-11 pr-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                          placeholder="+998 90 123 45 67"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Notification Preferences */}
                  <div className="pt-4 border-t border-[var(--border-primary)]">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
                      Bildirishnoma sozlamalari
                    </h3>
                    <div className="space-y-3">
                      {[
                        {
                          label: 'Email bildirishnomalar',
                          desc: 'Yangi xabarlar email orqali',
                          state: emailNotifications,
                          setter: setEmailNotifications,
                        },
                        {
                          label: 'Push bildirishnomalar',
                          desc: 'Brauzerda bildirishnomalar',
                          state: pushNotifications,
                          setter: setPushNotifications,
                        },
                        {
                          label: 'Ovozli signal',
                          desc: 'Yangi bildirishnoma kelganda ovoz',
                          state: soundEnabled,
                          setter: setSoundEnabled,
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-primary)]"
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {item.label}
                            </p>
                            <p className="text-xs text-[var(--text-dim)]">
                              {item.desc}
                            </p>
                          </div>
                          <button
                            onClick={() => item.setter(!item.state)}
                            className={`relative w-11 h-6 rounded-full transition-colors ${item.state ? 'bg-[var(--accent-muted)]' : 'bg-[var(--bg-elevated)]'}`}
                          >
                            <div
                              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${item.state ? 'left-[22px]' : 'left-0.5'}`}
                            />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <Button
                      onClick={() => {
                        setFullName(user?.fullName || '');
                        setEmail(user?.email || '');
                        setPhone(user?.phone || '');
                      }}
                      variant="outline"
                    >
                      Bekor qilish
                    </Button>
                    <Button
                      onClick={handleSaveProfile}
                      disabled={isSavingProfile}
                      className="bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] text-white shadow-lg "
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {isSavingProfile ? 'Saqlanmoqda...' : 'Saqlash'}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ───────── APPEARANCE TAB ───────── */}
            {activeTab === 'appearance' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Ko&#39;rinish sozlamalari
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Mavzu, til va avtomatik chiqish vaqtini sozlang
                  </p>
                </div>
                <div className="p-6 space-y-6">
                  {/* Theme */}
                  <div>
                    <label className="block text-sm font-semibold text-[var(--text-primary)] mb-3">
                      Mavzu
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setTheme('light')}
                        className={`relative p-5 rounded-2xl border-2 transition group ${
                          theme === 'light'
                            ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] shadow-lg '
                            : 'border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 hover:bg-[var(--bg-primary)]'
                        }`}
                      >
                        {theme === 'light' && (
                          <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[var(--accent-muted)] flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 text-white" />
                          </div>
                        )}
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--warning)] to-[var(--warning)] flex items-center justify-center mb-3 shadow-lg  group-hover:scale-105 transition-transform">
                          <Sun className="w-6 h-6 text-white" />
                        </div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          Yorug&#39;
                        </p>
                        <p className="text-xs text-[var(--text-dim)] mt-0.5">
                          Kunduzgi rejim
                        </p>
                      </button>
                      <button
                        onClick={() => setTheme('dark')}
                        className={`relative p-5 rounded-2xl border-2 transition group ${
                          theme === 'dark'
                            ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] shadow-lg '
                            : 'border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 hover:bg-[var(--bg-primary)]'
                        }`}
                      >
                        {theme === 'dark' && (
                          <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[var(--accent-muted)] flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 text-white" />
                          </div>
                        )}
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center mb-3 shadow-lg  group-hover:scale-105 transition-transform">
                          <Moon className="w-6 h-6 text-white" />
                        </div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          Qorong&#39;u
                        </p>
                        <p className="text-xs text-[var(--text-dim)] mt-0.5">
                          Tungi rejim
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Language */}
                  <div>
                    <label className="block text-sm font-semibold text-[var(--text-primary)] mb-3">
                      Til
                    </label>
                    <select className="w-full px-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition">
                      <option value="uz">O&#39;zbek</option>
                      <option value="ru">Русский</option>
                      <option value="en">English</option>
                    </select>
                  </div>

                  {/* Auto Logout */}
                  <div>
                    <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1">
                      Avtomatik chiqish vaqti
                    </label>
                    <p className="text-xs text-[var(--text-dim)] mb-3">
                      Faoliyatsiz qolgandan keyin avtomatik chiqish
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {[
                        { value: 0, label: 'Hech qachon' },
                        { value: 15, label: '15 daq' },
                        { value: 30, label: '30 daq' },
                        { value: 60, label: '1 soat' },
                        { value: 120, label: '2 soat' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => setAutoLogoutMinutes(opt.value)}
                          className={`py-2.5 rounded-xl text-xs font-medium transition ${
                            autoLogoutMinutes === opt.value
                              ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white shadow-lg '
                              : 'bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ───────── SECURITY TAB ───────── */}
            {activeTab === 'security' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Xavfsizlik
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Login va qo&#39;shimcha xavfsizlik qatlami
                  </p>
                </div>
                <div className="p-6 space-y-6">
                  {/* Password Change */}
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                      <Key className="w-4 h-4 text-[var(--accent-primary)]" />
                      Parolni o&#39;zgartirish
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                          Joriy parol
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[var(--text-dim)]" />
                          <input
                            type={showCurrentPassword ? 'text' : 'password'}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            className="w-full pl-11 pr-11 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                            placeholder="Joriy parolingiz"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowCurrentPassword(!showCurrentPassword)
                            }
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            {showCurrentPassword ? (
                              <EyeOff className="w-[18px] h-[18px]" />
                            ) : (
                              <Eye className="w-[18px] h-[18px]" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                          Yangi parol
                        </label>
                        <div className="relative">
                          <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[var(--text-dim)]" />
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full pl-11 pr-11 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                            placeholder="Yangi parol (kamida 8 ta belgi)"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            {showNewPassword ? (
                              <EyeOff className="w-[18px] h-[18px]" />
                            ) : (
                              <Eye className="w-[18px] h-[18px]" />
                            )}
                          </button>
                        </div>
                        {newPassword && (
                          <div className="mt-2">
                            <div className="flex gap-1 mb-1">
                              {[1, 2, 3].map((level) => (
                                <div
                                  key={level}
                                  className={`h-1 flex-1 rounded-full transition-colors ${level <= passwordStrength.level ? passwordStrength.color : 'bg-[var(--border-primary)]'}`}
                                />
                              ))}
                            </div>
                            <p
                              className={`text-xs font-medium ${passwordStrength.level === 1 ? 'text-[var(--econ-negative)]' : passwordStrength.level === 2 ? 'text-[var(--warning)]' : 'text-[var(--econ-positive)]'}`}
                            >
                              {passwordStrength.label}
                            </p>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                          Parolni tasdiqlang
                        </label>
                        <div className="relative">
                          <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[var(--text-dim)]" />
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className={`w-full pl-11 pr-11 py-3 bg-[var(--bg-primary)] border rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition ${
                              confirmPassword && confirmPassword !== newPassword
                                ? 'border-[var(--error)]/40 focus:border-[var(--error)]/40'
                                : confirmPassword &&
                                    confirmPassword === newPassword
                                  ? 'border-[var(--success)]/40 focus:border-[var(--success)]/40'
                                  : 'border-[var(--border-primary)] focus:border-[var(--accent-primary)]/40'
                            }`}
                            placeholder="Yangi parolni takrorlang"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowConfirmPassword(!showConfirmPassword)
                            }
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="w-[18px] h-[18px]" />
                            ) : (
                              <Eye className="w-[18px] h-[18px]" />
                            )}
                          </button>
                        </div>
                        {confirmPassword && confirmPassword !== newPassword && (
                          <p className="text-xs text-[var(--econ-negative)] mt-1 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Parollar mos kelmadi
                          </p>
                        )}
                      </div>
                      <Button
                        onClick={handleChangePassword}
                        disabled={
                          isChangingPassword ||
                          !currentPassword ||
                          !newPassword ||
                          !confirmPassword ||
                          newPassword !== confirmPassword
                        }
                        className="bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] text-white shadow-lg "
                      >
                        <Lock className="w-4 h-4 mr-2" />
                        {isChangingPassword
                          ? "O'zgartirilmoqda..."
                          : "Parolni o'zgartirish"}
                      </Button>
                    </div>
                  </div>

                  {/* 2FA */}
                  <div className="pt-6 border-t border-[var(--border-primary)]">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[var(--accent-primary)]" />
                      Ikki bosqichli autentifikatsiya
                    </h3>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${twoFactorEnabled ? 'bg-[var(--success-soft)] ring-1 ring-[var(--success)]/40' : 'bg-[var(--bg-surface)] ring-1 ring-slate-500/20'}`}
                        >
                          <Shield
                            className={`w-5 h-5 ${twoFactorEnabled ? 'text-[var(--econ-positive)]' : 'text-[var(--text-secondary)]'}`}
                          />
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-[var(--text-primary)]">
                            {twoFactorEnabled ? 'Yoqilgan' : "O'chirilgan"}
                          </p>
                          <p className="text-xs text-[var(--text-dim)]">
                            SMS orqali tasdiqlash
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                          twoFactorEnabled
                            ? 'bg-[var(--error-soft)] text-[var(--econ-negative)] hover:bg-[var(--error-soft)] ring-1 ring-[var(--error)]/40'
                            : 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white shadow-lg  hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)]'
                        }`}
                      >
                        {twoFactorEnabled ? "O'chirish" : 'Yoqish'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ───────── SESSIONS TAB ───────── */}
            {activeTab === 'telegram' && <TelegramLinkCard />}

            {activeTab === 'sessions' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Faol sessiyalar
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Boshqa qurilmalardagi sessiyalarni ko&#39;ring va boshqaring
                  </p>
                </div>
                <div className="p-6 space-y-4">
                  {isLoadingSessions ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="w-8 h-8 border-3 border-[var(--accent-primary)]/40 border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="text-center py-12">
                      <Monitor className="w-12 h-12 text-[var(--text-dim)] mx-auto mb-3" />
                      <p className="text-sm text-[var(--text-secondary)]">
                        Faol sessiyalar topilmadi
                      </p>
                    </div>
                  ) : (
                    <>
                      {sessions.map((session, idx) => (
                        <div
                          key={session.id}
                          className={`p-4 rounded-xl border transition ${
                            idx === 0
                              ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] ring-1 ring-[var(--accent-primary)]/40'
                              : 'border-[var(--border-primary)] hover:border-[var(--border-hover)] hover:shadow-md'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex gap-3">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center ${idx === 0 ? 'bg-[var(--accent-muted)] ring-1 ring-[var(--accent-primary)]/40' : 'bg-[var(--bg-primary)] ring-1 ring-[var(--border-primary)]'}`}
                              >
                                {session.device === 'Telefon' ? (
                                  <Smartphone
                                    className={`w-5 h-5 ${idx === 0 ? 'text-[var(--accent-primary)]' : 'text-[var(--text-dim)]'}`}
                                  />
                                ) : (
                                  <Monitor
                                    className={`w-5 h-5 ${idx === 0 ? 'text-[var(--accent-primary)]' : 'text-[var(--text-dim)]'}`}
                                  />
                                )}
                              </div>
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <p className="font-semibold text-sm text-[var(--text-primary)]">
                                    {session.os || session.device}
                                  </p>
                                  {idx === 0 && (
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-[var(--accent-primary)] rounded-full ring-1 ring-[var(--accent-primary)]/40">
                                      Joriy
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--text-secondary)] mb-1">
                                  {session.browser}
                                </p>
                                <div className="flex items-center gap-3 text-[10px] text-[var(--text-dim)]">
                                  <span className="flex items-center gap-1">
                                    <Globe className="w-3 h-3" />
                                    {session.ip}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {formatRelativeTime(session.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            {idx !== 0 && (
                              <button
                                onClick={() => handleLogoutSession(session.id)}
                                className="p-2 rounded-xl text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors ring-1 ring-transparent hover:ring-[var(--error)]/40"
                                title="Sessiyani tugatish"
                              >
                                <LogOut className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  {sessions.length > 1 && (
                    <div className="pt-4 border-t border-[var(--border-primary)]">
                      <button
                        onClick={handleLogoutAllSessions}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[var(--econ-negative)] bg-[var(--error-soft)] hover:bg-[var(--error-soft)] transition-colors ring-1 ring-[var(--error)]/40"
                      >
                        <LogOut className="w-4 h-4" />
                        Barcha sessiyalarni tugatish
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ───────── SALARY TAB ───────── */}
            {activeTab === 'salary' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-[var(--accent-primary)]" />
                    Oylik maosh
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Sizning maosh va KPI bonus ma&#39;lumotlaringiz
                  </p>
                </div>
                <div className="p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 rounded-lg bg-[var(--accent-muted)]">
                          <DollarSign className="w-5 h-5 text-[var(--accent-primary)]" />
                        </div>
                        <span className="text-sm font-medium text-[var(--text-secondary)]">
                          Fiksa maosh
                        </span>
                      </div>
                      <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                        {fixedSalary.toLocaleString('uz-UZ')}
                        <span className="text-sm text-[var(--text-dim)] font-normal ml-1">
                          so&#39;m
                        </span>
                      </p>
                    </div>
                    <div className="p-5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)]">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 rounded-lg bg-[var(--warning-soft)]">
                          <TrendingUp className="w-5 h-5 text-[var(--warning)]" />
                        </div>
                        <div>
                          <span className="text-sm font-medium text-[var(--text-secondary)]">
                            KPI bonus
                          </span>
                          <span className="text-[10px] text-[var(--text-dim)] ml-1.5">
                            ({['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'][new Date().getMonth()]})
                          </span>
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                        {bonusPerLead.toLocaleString('uz-UZ')}
                        <span className="text-sm text-[var(--text-dim)] font-normal ml-1">
                          so&#39;m / lid
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-dim)] mt-2">
                        <button
                          type="button"
                          onClick={() => handleShowSuccessLeads()}
                          className="inline-flex items-center gap-1 hover:underline cursor-pointer transition-colors hover:text-[var(--econ-positive)]"
                        >
                          Muvaffaqiyatli lidlar:{' '}
                          <span className="font-bold text-[var(--econ-positive)]">
                            {successLeads}
                          </span>
                          <ExternalLink className="w-3 h-3 text-[var(--econ-positive)]" />
                        </button>
                        {bonusPerLead > 0 && successLeads > 0 && (
                          <>
                            {' '}
                            ={' '}
                            <span className="font-bold text-[var(--warning)]">
                              {(bonusPerLead * successLeads).toLocaleString(
                                'uz-UZ',
                              )}{' '}
                              so&#39;m
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="p-5 rounded-xl bg-gradient-to-br from-[var(--success)] to-[var(--success)] border border-[var(--success)]/40">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 rounded-lg bg-[var(--success-soft)]">
                          <Award className="w-5 h-5 text-[var(--econ-positive)]" />
                        </div>
                        <span className="text-sm font-medium text-[var(--text-secondary)]">
                          Jami oylik
                        </span>
                        <span className="text-[10px] text-[var(--text-dim)] ml-1.5">
                          ({['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'][new Date().getMonth()]})
                        </span>
                      </div>
                      <p className="text-2xl font-bold text-[var(--econ-positive)] tabular-nums">
                        {totalSalary.toLocaleString('uz-UZ')}
                        <span className="text-sm text-[var(--econ-positive)] font-normal ml-1">
                          so&#39;m
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-dim)] mt-2">
                        {fixedSalary.toLocaleString('uz-UZ')} + {successLeads} ×{' '}
                        {bonusPerLead.toLocaleString('uz-UZ')}
                      </p>
                    </div>
                  </div>

                  {/* Previous months KPI */}
                  {previousMonths.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-semibold text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[var(--text-dim)]" />
                        Oldingi oylar
                      </h3>
                      <div className="space-y-2">
                        {previousMonths.map((m) => (
                          <div
                            key={m.month}
                            className="flex items-center justify-between p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)]"
                          >
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-[var(--warning-soft)]">
                                <TrendingUp className="w-4 h-4 text-[var(--warning)]" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-[var(--text-primary)]">
                                  {m.label}
                                </p>
                                <p className="text-xs text-[var(--text-dim)]">
                                  <button
                                    type="button"
                                    onClick={() => handleShowSuccessLeads(m.dateFrom, m.dateTo, m.label)}
                                    className="inline-flex items-center gap-1 hover:underline cursor-pointer transition-colors hover:text-[var(--econ-positive)]"
                                  >
                                    Muvaffaqiyatli lidlar:{' '}
                                    <span className="font-bold text-[var(--econ-positive)]">{m.count}</span>
                                    <ExternalLink className="w-3 h-3 text-[var(--econ-positive)]" />
                                  </button>
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-bold text-[var(--econ-positive)] tabular-nums">
                                {m.total.toLocaleString('uz-UZ')}
                                <span className="text-[10px] text-[var(--econ-positive)] font-normal ml-1">so&#39;m</span>
                              </p>
                              <p className="text-[10px] text-[var(--text-dim)]">
                                {m.salary.toLocaleString('uz-UZ')} + {m.count} × {m.bonusPerLead.toLocaleString('uz-UZ')}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {fixedSalary === 0 && bonusPerLead === 0 && (
                    <div className="text-center py-12">
                      <Wallet className="w-12 h-12 text-[var(--text-dim)] mx-auto mb-3" />
                      <p className="text-sm text-[var(--text-secondary)]">
                        Maosh ma&#39;lumotlari hali belgilanmagan
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Success Leads Modal */}
      {showSuccessLeads && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-[var(--bg-primary)] rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col border border-[var(--border-color)]">
            <div className="flex items-center justify-between p-5 border-b border-[var(--border-color)]">
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {leadsModalTitle} ({successLeadsList.length})
              </h3>
              <button
                onClick={() => setShowSuccessLeads(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-secondary)] transition-colors"
              >
                <X className="w-5 h-5 text-[var(--text-dim)]" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-3">
              {isLoadingLeads ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-[var(--econ-positive)] animate-spin" />
                </div>
              ) : successLeadsList.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-sm text-[var(--text-dim)]">Lidlar topilmadi</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {successLeadsList.map((lead: any, index: number) => (
                    <button
                      key={lead.id}
                      onClick={() => {
                        setShowSuccessLeads(false);
                        router.push(`/operator/leads/${lead.id}`);
                      }}
                      className="w-full text-left p-4 rounded-xl border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] transition group cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[var(--text-dim)]">#{index + 1}</span>
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {lead.firstName} {lead.lastName}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            {lead.phone && (
                              <p className="text-xs text-[var(--text-dim)]">{lead.phone}</p>
                            )}
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--success-soft)] text-[var(--econ-positive)]">
                              {lead.status === 'success_by_operator' ? 'Operator muvaffaqiyat'
                                : lead.status === 'assigned_to_admin' ? 'Adminga tayinlangan'
                                : lead.status === 'in_progress' ? 'Jarayonda'
                                : lead.status === 'waiting_documents' ? 'Hujjat kutilmoqda'
                                : lead.status === 'contract_given' ? 'Shartnoma berilgan'
                                : lead.status === 'deposit_paid' ? "To'lov qilingan"
                                : lead.status === 'submitted_migration' ? 'Migratsiya topshirilgan'
                                : lead.status === 'permit_received' ? 'Ruxsatnoma olingan'
                                : lead.status === 'visa_submitted' ? 'Viza topshirilgan'
                                : lead.status === 'visa_ready' ? 'Viza tayyor'
                                : lead.status === 'departed' ? "Jo'nab ketdi"
                                : lead.status === 'successfully' ? 'Muvaffaqiyatli'
                                : lead.status}
                            </span>
                          </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-[var(--text-dim)] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
