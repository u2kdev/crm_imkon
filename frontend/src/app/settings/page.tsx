'use client';

import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/layout';
import { Card, Button, Input, LoadingSpinner } from '@/components/ui';
import { useThemeStore, useAuthStore } from '@/store';
import { useRequireAuth } from '@/lib/useRequireAuth';
import { authApi, getFileUrl } from '@/lib/api';
import { compressImage } from '@/lib/image-utils';
import {
  Sun,
  Moon,
  Bell,
  Shield,
  Globe,
  Palette,
  Save,
  Monitor,
  RefreshCw,
  CheckCircle,
  User,
  Camera,
  Key,
  Mail,
  Phone,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/contexts/LangContext';

const profileSchema = z.object({
  fullName: z.string().min(2, "Ism kamida 2 ta belgidan iborat bo'lishi kerak"),
  email: z.string().email("Email noto'g'ri formatda"),
  phone: z.string().min(9, "Telefon raqam noto'g'ri"),
});

const passwordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(6, "Joriy parol kamida 6 ta belgi bo'lishi kerak"),
    newPassword: z
      .string()
      .min(6, "Yangi parol kamida 6 ta belgidan iborat bo'lishi kerak"),
    confirmPassword: z.string().min(6, 'Parolni tasdiqlang'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Parollar mos kelmaydi',
    path: ['confirmPassword'],
  });

type ProfileFormData = z.infer<typeof profileSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;

interface NotificationSettings {
  email: boolean;
  push: boolean;
  sms: boolean;
  newLead: boolean;
  statusChange: boolean;
  systemUpdates: boolean;
}

const ToggleSwitch = ({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <label className="relative inline-flex items-center cursor-pointer">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="sr-only peer"
    />
    <div className="w-11 h-6 bg-[var(--bg-surface)] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[var(--accent)]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[var(--border-primary)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all border-[var(--border-primary)] peer-checked:bg-[var(--accent)]" />
  </label>
);

const TAB_IDS = ['profile', 'appearance', 'notifications', 'security'] as const;

type TabId = (typeof TAB_IDS)[number];

export default function SettingsPage() {
  const { isLoading: authLoading, isAuthenticated } = useRequireAuth();
  const { user, setUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const { success: toastSuccess, error: toastError } = useToast();
  const lang = 'uz';
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<TabId>('profile');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [notifications, setNotifications] = useState<NotificationSettings>({
    email: true,
    push: true,
    sms: false,
    newLead: true,
    statusChange: true,
    systemUpdates: false,
  });
  const [autoLogout, setAutoLogout] = useState('30');

  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm<ProfileFormData>({ resolver: zodResolver(profileSchema) });

  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    reset: resetPassword,
    formState: { errors: passwordErrors },
  } = useForm<PasswordFormData>({ resolver: zodResolver(passwordSchema) });

  // Load settings
  useEffect(() => {
    const savedSettings = localStorage.getItem('app_settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        if (parsed.notifications) setNotifications(parsed.notifications);
        if (parsed.autoLogout) setAutoLogout(parsed.autoLogout);
      } catch (e) {
        console.error('Settings parse error:', e);
      }
    }
  }, []);

  // Cross-tab settings sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'app_settings' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed.notifications) setNotifications(parsed.notifications);
          if (parsed.autoLogout) setAutoLogout(parsed.autoLogout);
        } catch {}
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Load profile
  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      try {
        const response = await authApi.getProfile();
        const profileData = response.data;
        if (profileData && setUser) setUser(profileData);
        resetProfile({
          fullName: profileData.fullName || '',
          email: profileData.email || '',
          phone: profileData.phone || '',
        });
      } catch (err) {
        console.error('Profile load error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toastError('Faqat rasm fayllarini yuklash mumkin');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toastError('Fayl hajmi 5MB dan oshmasligi kerak');
      return;
    }
    setIsUploadingAvatar(true);
    try {
      const compressed = await compressImage(file);
      const formData = new FormData();
      formData.append('avatar', compressed);
      const response = await authApi.uploadAvatar(formData);
      if (response.data && setUser && user) {
        setUser({
          ...user,
          avatar: response.data.avatar || response.data.url,
        } as any);
      }
      toastSuccess("Rasm muvaffaqiyatli o'zgartirildi");
    } catch (err: any) {
      toastError(err.response?.data?.message || 'Rasm yuklashda xatolik');
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onSubmitProfile = async (data: ProfileFormData) => {
    setIsSavingProfile(true);
    try {
      const response = await authApi.updateProfile(data);
      toastSuccess('Profil yangilandi');
      setIsEditingProfile(false);
      if (setUser) setUser(response.data);
    } catch (err: any) {
      toastError(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const onSubmitPassword = async (data: PasswordFormData) => {
    setIsSavingPassword(true);
    try {
      await authApi.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toastSuccess("Parol o'zgartirildi");
      setIsChangingPassword(false);
      resetPassword();
    } catch (err: any) {
      toastError(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      localStorage.setItem(
        'app_settings',
        JSON.stringify({ notifications, language: lang, autoLogout }),
      );
      toastSuccess(t('common_success'));
    } catch {
      toastError(t('common_error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetSettings = () => {
    setNotifications({
      email: true,
      push: true,
      sms: false,
      newLead: true,
      statusChange: true,
      systemUpdates: false,
    });
    setAutoLogout('30');
    setTheme('light');
    localStorage.removeItem('app_settings');
    toastSuccess(t('common_success'));
  };

  const TABS = [
    { id: 'profile' as const, label: t('settings_profile_tab'), icon: User },
    {
      id: 'appearance' as const,
      label: t('settings_appearance_tab'),
      icon: Palette,
    },
    {
      id: 'notifications' as const,
      label: t('settings_notifications_tab'),
      icon: Bell,
    },
    {
      id: 'security' as const,
      label: t('settings_security_tab'),
      icon: Shield,
    },
  ];

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            {t('settings_title')}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {t('settings_profile_title')}
          </p>
        </div>
        <div className="flex gap-1 p-1 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-primary)]">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 flex-1 px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                activeTab === tab.id
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
        {activeTab === 'profile' && (
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-center gap-5">
                <div className="relative group">
                  <div className="w-20 h-20 rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--border-primary)] flex items-center justify-center overflow-hidden">
                    {user?.avatar ? (
                      <img
                        src={getFileUrl(user.avatar)}
                        alt={user.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-8 h-8 text-[var(--text-dim)]" />
                    )}
                  </div>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    className="absolute inset-0 bg-black/40 rounded-2xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                  >
                    {isUploadingAvatar ? (
                      <RefreshCw className="w-5 h-5 text-white animate-spin" />
                    ) : (
                      <Camera className="w-5 h-5 text-white" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {user?.fullName || 'Foydalanuvchi'}
                  </h3>
                  <p className="text-sm text-[var(--text-muted)]">
                    {user?.email}
                  </p>
                  <p className="text-xs text-[var(--text-dim)] mt-1 capitalize">
                    {user?.role}
                  </p>
                </div>
              </div>
            </Card>
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
                    <User className="w-4 h-4 text-[var(--accent)]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {t('settings_profile_title')}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t('settings_fullname')}, {t('settings_email')},{' '}
                      {t('settings_phone')}
                    </p>
                  </div>
                </div>
                {!isEditingProfile && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingProfile(true)}
                  >
                    {t('settings_edit')}
                  </Button>
                )}
              </div>

              {isEditingProfile ? (
                <form
                  onSubmit={handleSubmitProfile(onSubmitProfile)}
                  className="space-y-3"
                >
                  <Input
                    label={t('settings_fullname')}
                    error={profileErrors.fullName?.message}
                    {...registerProfile('fullName')}
                  />
                  <Input
                    label={t('settings_email')}
                    type="email"
                    error={profileErrors.email?.message}
                    {...registerProfile('email')}
                  />
                  <Input
                    label={t('settings_phone')}
                    error={profileErrors.phone?.message}
                    {...registerProfile('phone')}
                  />
                  <div className="flex gap-2 pt-2">
                    <Button
                      type="submit"
                      disabled={isSavingProfile}
                      className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
                    >
                      {isSavingProfile ? (
                        <>
                          <LoadingSpinner size="sm" />
                          <span className="ml-2">{t('settings_saving')}</span>
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4 mr-2" />
                          {t('settings_save')}
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsEditingProfile(false);
                        resetProfile({
                          fullName: user?.fullName || '',
                          email: user?.email || '',
                          phone: user?.phone || '',
                        });
                      }}
                    >
                      {t('settings_cancel')}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                    <Mail className="w-4 h-4 text-[var(--text-dim)]" />
                    <div>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        Email
                      </p>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {user?.email || '-'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                    <Phone className="w-4 h-4 text-[var(--text-dim)]" />
                    <div>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        Telefon
                      </p>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {user?.phone || '-'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </Card>
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                    <Key className="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {t('settings_password_title')}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t('settings_current_password')}
                    </p>
                  </div>
                </div>
                {!isChangingPassword && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsChangingPassword(true)}
                  >
                    {t('settings_change_password')}
                  </Button>
                )}
              </div>

              {isChangingPassword && (
                <form
                  onSubmit={handleSubmitPassword(onSubmitPassword)}
                  className="space-y-3 max-w-md"
                >
                  <Input
                    label={t('settings_current_password')}
                    type="password"
                    error={passwordErrors.currentPassword?.message}
                    {...registerPassword('currentPassword')}
                  />
                  <Input
                    label={t('settings_new_password')}
                    type="password"
                    error={passwordErrors.newPassword?.message}
                    {...registerPassword('newPassword')}
                  />
                  <Input
                    label={t('settings_confirm_password')}
                    type="password"
                    error={passwordErrors.confirmPassword?.message}
                    {...registerPassword('confirmPassword')}
                  />
                  <div className="flex gap-2 pt-2">
                    <Button
                      type="submit"
                      disabled={isSavingPassword}
                      className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
                    >
                      {isSavingPassword ? (
                        <>
                          <LoadingSpinner size="sm" />
                          <span className="ml-2">{t('settings_saving')}</span>
                        </>
                      ) : (
                        t('settings_save')
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsChangingPassword(false);
                        resetPassword();
                      }}
                    >
                      {t('settings_cancel')}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </div>
        )}
        {activeTab === 'appearance' && (
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
                <Palette className="w-4 h-4 text-[var(--accent)]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {t('settings_theme')}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {t('settings_appearance_tab')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  key: 'light' as const,
                  label: t('settings_theme_light'),
                  icon: Sun,
                  iconColor: 'text-yellow-500',
                },
                {
                  key: 'dark' as const,
                  label: t('settings_theme_dark'),
                  icon: Moon,
                  iconColor: 'text-blue-400',
                },
              ].map((themeOpt) => (
                <button
                  key={themeOpt.key}
                  onClick={() => setTheme(themeOpt.key)}
                  className={`p-4 rounded-xl border-2 transition-all text-center ${
                    theme === themeOpt.key
                      ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                      : 'border-[var(--border-primary)] hover:border-[var(--accent)]/50'
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] flex items-center justify-center mx-auto mb-2">
                    <themeOpt.icon
                      className={`h-5 w-5 ${themeOpt.iconColor}`}
                    />
                  </div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {themeOpt.label}
                  </p>
                  {theme === themeOpt.key && (
                    <CheckCircle className="h-4 w-4 text-[var(--accent)] mx-auto mt-2" />
                  )}
                </button>
              ))}
              <button
                onClick={() =>
                  setTheme(
                    window.matchMedia('(prefers-color-scheme: dark)').matches
                      ? 'dark'
                      : 'light',
                  )
                }
                className="p-4 rounded-xl border-2 border-[var(--border-primary)] hover:border-[var(--accent)]/50 transition-all text-center"
              >
                <div className="w-10 h-10 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] flex items-center justify-center mx-auto mb-2">
                  <Monitor className="h-5 w-5 text-[var(--text-dim)]" />
                </div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {t('common_active')}
                </p>
              </button>
            </div>
            <div className="mt-6 pt-5 border-t border-[var(--border-primary)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                  <Globe className="w-4 h-4 text-emerald-500" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Til
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    O&apos;zbek tili
                  </p>
                </div>
              </div>
            </div>
          </Card>
        )}
        {activeTab === 'notifications' && (
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Bell className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {t('settings_notifications_tab')}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {t('settings_notif_messages')}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                {
                  key: 'email' as const,
                  label: t('settings_notif_messages'),
                  desc: 'Email',
                },
                {
                  key: 'push' as const,
                  label: t('notif_page_title'),
                  desc: t('settings_notif_sound_desc'),
                },
                {
                  key: 'sms' as const,
                  label: 'SMS',
                  desc: 'SMS',
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.desc}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={notifications[item.key]}
                    onChange={(checked) =>
                      setNotifications({
                        ...notifications,
                        [item.key]: checked,
                      })
                    }
                  />
                </div>
              ))}

              <hr className="border-[var(--border-primary)]" />

              {[
                {
                  key: 'newLead' as const,
                  label: t('settings_notif_leads'),
                  desc: t('settings_notif_leads'),
                },
                {
                  key: 'statusChange' as const,
                  label: t('common_status'),
                  desc: t('common_status'),
                },
                {
                  key: 'systemUpdates' as const,
                  label: t('settings_notif_sound'),
                  desc: t('settings_notif_sound_desc'),
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.desc}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={notifications[item.key]}
                    onChange={(checked) =>
                      setNotifications({
                        ...notifications,
                        [item.key]: checked,
                      })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end mt-4">
              <Button
                onClick={handleSaveSettings}
                disabled={isSaving}
                className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
              >
                {isSaving ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span className="ml-2">{t('settings_saving')}</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {t('settings_save')}
                  </>
                )}
              </Button>
            </div>
          </Card>
        )}
        {activeTab === 'security' && (
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-lg bg-rose-500/10 flex items-center justify-center">
                <Shield className="w-4 h-4 text-rose-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {t('settings_security_tab')}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {t('settings_sessions_desc')}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                  {t('settings_auto_logout')}
                </label>
                <select
                  value={autoLogout}
                  onChange={(e) => setAutoLogout(e.target.value)}
                  className="w-full max-w-xs px-3 py-2 text-sm border border-[var(--border-primary)] rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                >
                  <option value="15">{t('settings_auto_logout_15')}</option>
                  <option value="30">{t('settings_auto_logout_30')}</option>
                  <option value="60">{t('settings_auto_logout_60')}</option>
                  <option value="120">{t('settings_auto_logout_120')}</option>
                  <option value="0">{t('settings_no_auto_logout')}</option>
                </select>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {t('settings_auto_logout_desc')}
                </p>
              </div>

              <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    2FA
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('settings_security_tab')}
                  </p>
                </div>
                <Button variant="outline" size="sm">
                  {t('common_active')}
                </Button>
              </div>

              <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {t('settings_sessions')}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('settings_sessions_desc')}
                  </p>
                </div>
                <Button variant="outline" size="sm">
                  {t('header_view_all')}
                </Button>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-[var(--border-primary)]">
              <Button variant="outline" onClick={handleResetSettings}>
                <RefreshCw className="h-4 w-4 mr-2" />
                {t('settings_cancel')}
              </Button>
              <Button
                onClick={handleSaveSettings}
                disabled={isSaving}
                className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
              >
                {isSaving ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span className="ml-2">{t('settings_saving')}</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {t('settings_save')}
                  </>
                )}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
