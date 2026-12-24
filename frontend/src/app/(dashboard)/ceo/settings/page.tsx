'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuthStore, useThemeStore } from '@/store';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui';
import { getFileUrl, authApi } from '@/lib/api';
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
  Send,
} from 'lucide-react';

type TabKey = 'profile' | 'appearance' | 'security' | 'sessions' | 'telegram';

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
];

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

export default function CeoSettingsPage() {
  const { user, setUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<TabKey>('profile');

  // Profile form
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password change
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

  // Notifications preferences
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Sessions
  const [sessions, setSessions] = useState<any[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const fetchSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const res = await authApi.getSessions();
      const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      setSessions(data);
    } catch (err) {
      console.error('Sessions fetch error:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'sessions') {
      fetchSessions();
    }
  }, [activeTab, fetchSessions]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      await authApi.updateProfile({ fullName, email, phone });
      if (user) {
        setUser({ ...user, fullName, email, phone });
      }
      toast('success', 'Muvaffaqiyatli', 'Profil yangilandi');
    } catch (error: any) {
      toast(
        'error',
        'Xatolik',
        error?.response?.data?.message || error.message || 'Profilni yangilashda xatolik',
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
        error?.response?.data?.message || error.message || "Parolni o'zgartirishda xatolik",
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

  const initials = (user?.fullName || 'CEO')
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
          {/* Sidebar Navigation */}
          <div className="space-y-2">
            {/* Profile Card */}
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-5 mb-4">
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-3">
                  {user?.avatar ? (
                    <img
                      src={getFileUrl(user.avatar)}
                      alt={user?.fullName || 'Avatar'}
                      className="w-20 h-20 rounded-full object-cover border-2 border-[var(--accent-primary)]/40 shadow-lg"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg border-2 border-[var(--accent-primary)]/40">
                      <User className="w-9 h-9 text-white" />
                    </div>
                  )}
                  <button className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[var(--accent-muted)] text-white flex items-center justify-center shadow-lg hover:bg-[var(--accent-muted)] transition-colors">
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="font-bold text-[var(--text-primary)]">
                  {user?.fullName || 'CEO'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {user?.email || ''}
                </p>
                <span className="mt-2 px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40">
                  Bosh Direktor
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
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Shaxsiy ma'lumotlar
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Ism, email va telefon raqamingizni yangilang
                  </p>
                </div>
                <div className="p-6 space-y-5">
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                        To'liq ism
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
                        Elektron pochta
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
                          label: 'E-pochta bildirishnomalari',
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

            {/* Appearance Tab */}
            {activeTab === 'appearance' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Ko'rinish sozlamalari
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Mavzu, til va avtomatik chiqish vaqtini sozlang
                  </p>
                </div>
                <div className="p-6 space-y-6">
                  {/* Theme Selection */}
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
                          Yorug'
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
                          Qorong'u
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
                      <option value="uz">O'zbek</option>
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

            {/* Security Tab */}
            {activeTab === 'security' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Xavfsizlik
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Login va qo'shimcha xavfsizlik qatlami
                  </p>
                </div>
                <div className="p-6 space-y-6">
                  {/* Password Change */}
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                      <Key className="w-4 h-4 text-[var(--accent-primary)]" />
                      Parolni o'zgartirish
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
                        {/* Password Strength Indicator */}
                        {newPassword && (
                          <div className="mt-2">
                            <div className="flex gap-1 mb-1">
                              {[1, 2, 3].map((level) => (
                                <div
                                  key={level}
                                  className={`h-1 flex-1 rounded-full transition-colors ${
                                    level <= passwordStrength.level
                                      ? passwordStrength.color
                                      : 'bg-[var(--border-primary)]'
                                  }`}
                                />
                              ))}
                            </div>
                            <p
                              className={`text-xs font-medium ${
                                passwordStrength.level === 1
                                  ? 'text-[var(--econ-negative)]'
                                  : passwordStrength.level === 2
                                    ? 'text-[var(--warning)]'
                                    : 'text-[var(--econ-positive)]'
                              }`}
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

            {/* Sessions Tab */}
            {activeTab === 'telegram' && <TelegramLinkCard />}

            {activeTab === 'sessions' && (
              <div>
                <div className="p-6 border-b border-[var(--border-primary)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Faol sessiyalar
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Boshqa qurilmalardagi sessiyalarni ko'ring va boshqaring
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
          </div>
        </div>
      </div>
    </div>
  );
}
